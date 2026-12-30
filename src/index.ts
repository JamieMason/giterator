import { getConfig } from './lib/get-config.js';
import { getGitLogArgs } from './lib/get-git-log-args.js';
import { parseCommits } from './lib/parse-commits.js';
import { runGit } from './lib/run-git.js';
import type { Commit, Options } from './types.js';

export type * as Giterator from './types.js';

/**
 * Read the commits which affect a directory, newest first.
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
  const args = getGitLogArgs(tokenNames, skipMerges);
  const output = runGit(directory, args, spawn);
  yield* parseCommits(output, tokenNames);
}
