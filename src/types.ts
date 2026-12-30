import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import type { tokensByName } from './lib/tokens-by-name.js';

/** The name of a piece of data which can be read from each commit */
export type TokenName = keyof typeof tokensByName;

/**
 * Data returned from Git for each Commit, the keys are the `tokenNames` you
 * provided.
 */
export type Commit = Partial<Record<TokenName, string>>;

export type Spawn = (
  command: string,
  args: string[],
  options: { cwd: string },
) => ChildProcessWithoutNullStreams;

export interface Options {
  /**
   * The data to read from each commit. Asking for less is faster.
   *
   * @default every token
   */
  tokenNames: TokenName[];
  /**
   * Whether to exclude merge commits from being returned.
   *
   * @default true
   */
  skipMerges: boolean;
  /**
   * Function used to start the git process, for testing or custom process
   * handling.
   *
   * @default `spawn` from `node:child_process`
   */
  spawn: Spawn;
}
