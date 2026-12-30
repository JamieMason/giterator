import { getConfig } from './lib/get-config.js';
import { getGitLogArgs } from './lib/get-git-log-args.js';
import { isRepoRoot } from './lib/is-repo-root.js';
import { parseCommits } from './lib/parse-commits.js';
import { runGit } from './lib/run-git.js';
import type { Commit, Options } from './types.js';

export type * as Giterator from './types.js';

/**
 * Read every commit in a repo, or only those which changed a subdirectory of it,
 * newest first.
 *
 * Git runs for as long as you are iterating, and is stopped if you leave the
 * loop early.
 *
 * @throws if git can't be run, or exits with an error
 */
export async function* giterator(
  directory: string,
  options: Partial<Options> = {},
): AsyncGenerator<Commit, void, undefined> {
  const { tokenNames, skipMerges, spawn } = getConfig(options);
  const isWholeRepo = await isRepoRoot(directory, spawn);
  const args = getGitLogArgs({ tokenNames, skipMerges, isWholeRepo });
  const output = runGit(directory, args, spawn);
  yield* parseCommits(output, tokenNames);
}
