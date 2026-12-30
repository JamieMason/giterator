import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { onTestFinished } from 'vitest';

export interface TestRepo {
  directory: string;
  git: (...args: string[]) => string;
  /** Each commit is dated one minute after the one before it */
  commit: (message: string, filePath?: string) => void;
}

/** Create a temporary git repo which is deleted when the current test ends */
export function createRepo(): TestRepo {
  const directory = createDirectory();
  let commitCount = 0;

  const git = (...args: string[]) => {
    const date = new Date(Date.UTC(2024, 0, 1, 0, commitCount)).toISOString();
    return execFileSync('git', args, {
      cwd: directory,
      encoding: 'utf8',
      env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  };

  const commit = (message: string, filePath = 'file.txt') => {
    commitCount++;
    const absolutePath = join(directory, filePath);
    mkdirSync(dirname(absolutePath), { recursive: true });
    writeFileSync(absolutePath, `${commitCount}`);
    writeFileSync(join(directory, '.git', 'TEST_MESSAGE'), message);
    git('add', '.');
    git('commit', '--quiet', '--file', join('.git', 'TEST_MESSAGE'));
  };

  git('init', '--quiet', '--initial-branch', 'main');
  git('config', 'user.name', 'Ada Lovelace');
  git('config', 'user.email', 'ada@example.com');

  return { directory, git, commit };
}

/** Create a temporary directory which is deleted when the current test ends */
export function createDirectory(): string {
  const directory = mkdtempSync(join(tmpdir(), 'giterator-'));
  onTestFinished(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}
