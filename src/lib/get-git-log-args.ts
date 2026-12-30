import type { TokenName } from '../types.js';
import { tokensByName } from './tokens-by-name.js';

/**
 * Every value is followed by a NUL, the one character which can't appear in a
 * commit. `-z` adds the NUL after the last value of each commit.
 */
export function getGitLogArgs({
  tokenNames,
  skipMerges,
  isWholeRepo,
}: {
  tokenNames: TokenName[];
  skipMerges: boolean;
  isWholeRepo: boolean;
}): string[] {
  const format = tokenNames.map((name) => tokensByName[name]).join('%x00');
  return [
    'log',
    '-z',
    `--pretty=tformat:${format}`,
    '--author-date-order',
    '--encoding=UTF-8',
    '--no-show-signature',
    ...(skipMerges ? ['--no-merges'] : []),
    // any path, even the root, makes git omit commits which change no files
    ...(isWholeRepo ? [] : ['--', '.']),
  ];
}
