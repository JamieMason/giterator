import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createDirectory, createRepo } from '../test/create-repo.js';
import { type Giterator, giterator } from './index.js';

const subjectOnly = {
  tokenNames: ['subject'],
} satisfies Partial<Giterator.Options>;

const getSubjects = async (
  directory: string,
  options?: Partial<Giterator.Options>,
) => {
  const commits = await Array.fromAsync(
    giterator(directory, { ...subjectOnly, ...options }),
  );
  return commits.map((commit) => commit.subject);
};

describe('reading commits', () => {
  it('yields every token by default', async () => {
    const { directory, git, commit } = createRepo();
    commit('first');
    commit('feat: add things\n\nline one\nline two');
    git('tag', '1.0.0');
    git('notes', 'add', '--message', 'a note');

    const [latest] = await Array.fromAsync(giterator(directory));

    expect(latest).toEqual({
      authorDate: expect.stringMatching(/^2024-01-01T00:02:00(Z|\+00:00)$/),
      authorDateRelative: expect.stringMatching(/ago$/),
      authorEmail: 'ada@example.com',
      authorName: 'Ada Lovelace',
      body: 'line one\nline two',
      commitHash: git('rev-parse', 'HEAD'),
      commitNotes: 'a note',
      committerDate: expect.stringMatching(/^2024-01-01T00:02:00(Z|\+00:00)$/),
      committerDateRelative: expect.stringMatching(/ago$/),
      committerEmail: 'ada@example.com',
      committerName: 'Ada Lovelace',
      parentHashes: git('rev-parse', 'HEAD~1'),
      refNames: 'HEAD -> main, tag: 1.0.0',
      reflogIdentityEmail: '',
      reflogIdentityName: '',
      reflogSelector: '',
      reflogSubject: '',
      sanitizedSubjectLine: 'feat-add-things',
      subject: 'feat: add things',
      treeHash: git('rev-parse', 'HEAD^{tree}'),
    });
  });

  it('yields only the requested tokens', async () => {
    const { directory, git, commit } = createRepo();
    commit('only');

    const commits = await Array.fromAsync(
      giterator(directory, { tokenNames: ['subject', 'commitHash'] }),
    );

    expect(commits).toEqual([
      { subject: 'only', commitHash: git('rev-parse', 'HEAD') },
    ]);
  });

  it('yields the newest commit first', async () => {
    const { directory, commit } = createRepo();
    commit('first');
    commit('second');
    commit('third');

    expect(await getSubjects(directory)).toEqual(['third', 'second', 'first']);
  });

  it('yields only commits which changed the given subdirectory', async () => {
    const { directory, commit } = createRepo();
    commit('outside');
    commit('inside', 'packages/a/file.txt');

    expect(await getSubjects(join(directory, 'packages/a'))).toEqual([
      'inside',
    ]);
  });

  it('accepts a relative directory', async () => {
    const { directory, commit } = createRepo();
    commit('inside', 'packages/a/file.txt');
    const relativePath = relative(process.cwd(), join(directory, 'packages/a'));

    expect(await getSubjects(relativePath)).toEqual(['inside']);
  });
});

describe('merge commits', () => {
  const createRepoWithMerge = () => {
    const repo = createRepo();
    repo.commit('base');
    repo.git('switch', '--quiet', '--create', 'feature');
    repo.commit('on feature', 'feature.txt');
    repo.git('switch', '--quiet', 'main');
    repo.commit('on main', 'main.txt');
    repo.git('merge', '--quiet', '--no-ff', '--message', 'merged', 'feature');
    return repo;
  };

  it('skips them by default', async () => {
    const { directory } = createRepoWithMerge();

    expect(await getSubjects(directory)).toEqual([
      'on main',
      'on feature',
      'base',
    ]);
  });

  it('includes them when skipMerges is false', async () => {
    const { directory } = createRepoWithMerge();

    expect(await getSubjects(directory, { skipMerges: false })).toEqual([
      'merged',
      'on main',
      'on feature',
      'base',
    ]);
  });
});

describe('commits which change no files', () => {
  const createRepoWithUnchangedFiles = () => {
    const repo = createRepo();
    repo.commit('base', 'packages/a/file.txt');
    repo.git('switch', '--quiet', '--create', 'feature');
    repo.commit('on feature', 'packages/a/file.txt');
    repo.git('switch', '--quiet', 'main');
    repo.git('merge', '--quiet', '--no-ff', '--message', 'merged', 'feature');
    repo.git('commit', '--quiet', '--allow-empty', '--message', 'empty');
    return repo;
  };

  it('includes every commit in the repo when skipMerges is false', async () => {
    const { directory, git } = createRepoWithUnchangedFiles();

    const subjects = await getSubjects(directory, { skipMerges: false });

    expect(subjects).toEqual(['empty', 'merged', 'on feature', 'base']);
    expect(subjects).toHaveLength(Number(git('rev-list', '--count', 'HEAD')));
  });

  it('includes every commit except merges by default', async () => {
    const { directory } = createRepoWithUnchangedFiles();

    expect(await getSubjects(directory)).toEqual([
      'empty',
      'on feature',
      'base',
    ]);
  });

  it('includes every commit in a linked worktree and a bare clone', async () => {
    const { directory, git } = createRepoWithUnchangedFiles();
    const worktree = join(createDirectory(), 'worktree');
    const bareClone = join(createDirectory(), 'bare.git');
    git('worktree', 'add', '--quiet', '--detach', worktree);
    git('clone', '--quiet', '--bare', directory, bareClone);
    const everySubject = ['empty', 'merged', 'on feature', 'base'];

    expect(await getSubjects(worktree, { skipMerges: false })).toEqual(
      everySubject,
    );
    expect(await getSubjects(bareClone, { skipMerges: false })).toEqual(
      everySubject,
    );
  });

  it('leaves them out when reading a subdirectory', async () => {
    const { directory } = createRepoWithUnchangedFiles();

    expect(
      await getSubjects(join(directory, 'packages/a'), { skipMerges: false }),
    ).toEqual(['on feature', 'base']);
  });
});

describe('unusual commits', () => {
  it('keeps text which looks like markup', async () => {
    const { directory, commit } = createRepo();
    commit('fix: handle </subject> and <commit> tags');

    expect(await getSubjects(directory)).toEqual([
      'fix: handle </subject> and <commit> tags',
    ]);
  });

  it('keeps commits intact when they are larger than one chunk of output', async () => {
    const { directory, commit } = createRepo();
    const bodies = ['a', 'b', 'c'].map((id) => `${id}${'é'.repeat(100_000)}`);
    bodies.forEach((body) => commit(`subject\n\n${body}`));

    const commits = await Array.fromAsync(
      giterator(directory, { tokenNames: ['subject', 'body'] }),
    );

    expect(commits).toEqual(
      bodies.toReversed().map((body) => ({ subject: 'subject', body })),
    );
  });

  it('reads UTF-8 when the repo is configured to log in another encoding', async () => {
    const { directory, git, commit } = createRepo();
    git('config', 'i18n.logOutputEncoding', 'ISO-8859-1');
    commit('café');

    expect(await getSubjects(directory)).toEqual(['café']);
  });

  it('ignores signature output when the repo is configured to show it', async () => {
    const { directory, git, commit } = createRepo();
    commit('signed');
    signHeadWithInvalidSignature(git, directory);
    git('config', 'log.showSignature', 'true');
    const gpg = join(directory, '.git', 'fake-gpg');
    writeFileSync(gpg, '#!/bin/sh\necho "gpg: bad signature" >&2\nexit 1\n', {
      mode: 0o755,
    });
    git('config', 'gpg.program', gpg);

    expect(await getSubjects(directory)).toEqual(['signed']);
  });
});

describe('running git', () => {
  const createSpawnSpy = () => {
    const children: ChildProcess[] = [];
    const spy = vi.fn<Giterator.Options['spawn']>((command, args, options) => {
      const child = spawn(command, args, options);
      children.push(child);
      return child;
    });
    return { children, spy };
  };

  it('starts every process through the given spawn function', async () => {
    const { directory, commit } = createRepo();
    commit('first');
    commit('second');
    const { spy } = createSpawnSpy();

    await getSubjects(directory, { spawn: spy });

    const cwd = { cwd: directory };
    expect(spy.mock.calls).toEqual([
      ['git', expect.arrayContaining(['rev-parse']), cwd],
      ['git', expect.arrayContaining(['log']), cwd],
    ]);
  });

  it('stops git when the caller stops early', async () => {
    const { directory, commit } = createRepo();
    const largerThanStreamBuffers = 'x'.repeat(500_000);
    commit(`first\n\n${largerThanStreamBuffers}`);
    commit('second');
    const { children, spy } = createSpawnSpy();

    for await (const _ of giterator(directory, { spawn: spy })) break;

    const child = children.at(-1);
    if (!child) throw new Error('git was not spawned');
    if (child.exitCode === null && child.signalCode === null) {
      await once(child, 'close');
    }
    expect(child.signalCode).not.toBeNull();
  });
});

describe('failures', () => {
  it("rejects with git's message when the directory is not in a repo", async () => {
    const directory = createDirectory();

    await expect(getSubjects(directory)).rejects.toThrow(
      /git rev-parse failed in ".*giterator-.*": fatal: not a git repository/,
    );
  });

  it('rejects when the repo has no commits', async () => {
    const { directory } = createRepo();

    await expect(getSubjects(directory)).rejects.toThrow(
      /does not have any commits yet/,
    );
  });

  it('rejects when the directory does not exist', async () => {
    const directory = join(createDirectory(), 'missing');

    await expect(getSubjects(directory)).rejects.toMatchObject({
      message: `could not run git in "${directory}"`,
      cause: { code: 'ENOENT' },
    });
  });

  it('rejects a token name which does not exist', async () => {
    const tokenNames = ['subject', 'wat'] as Giterator.TokenName[];

    await expect(getSubjects('.', { tokenNames })).rejects.toThrow(
      new TypeError('unknown tokenNames: wat'),
    );
  });

  it('rejects an empty list of token names', async () => {
    await expect(getSubjects('.', { tokenNames: [] })).rejects.toThrow(
      new TypeError('tokenNames must not be empty'),
    );
  });
});

function signHeadWithInvalidSignature(
  git: (...args: string[]) => string,
  directory: string,
) {
  const signature =
    'gpgsig -----BEGIN PGP SIGNATURE-----\n \n invalid\n -----END PGP SIGNATURE-----';
  const signed = git('cat-file', 'commit', 'HEAD').replace(
    /^committer .*$/m,
    (committer) => `${committer}\n${signature}`,
  );
  const filePath = join(directory, '.git', 'SIGNED_COMMIT');
  writeFileSync(filePath, `${signed}\n`);
  const hash = git('hash-object', '-t', 'commit', '-w', filePath);
  git('reset', '--quiet', '--hard', hash);
}
