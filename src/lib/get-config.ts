import { spawn as nodeSpawn } from 'node:child_process';
import type { Options, TokenName } from '../types.js';
import { tokensByName } from './tokens-by-name.js';

const allTokenNames = Object.keys(tokensByName) as TokenName[];

export function getConfig({
  tokenNames = allTokenNames,
  skipMerges = true,
  spawn = nodeSpawn,
}: Partial<Options>): Options {
  assertValidTokenNames(tokenNames);
  return { tokenNames, skipMerges, spawn };
}

function assertValidTokenNames(tokenNames: TokenName[]): void {
  if (tokenNames.length === 0) {
    throw new TypeError('tokenNames must not be empty');
  }
  const unknownNames = tokenNames.filter(
    (tokenName) => !Object.hasOwn(tokensByName, tokenName),
  );
  if (unknownNames.length > 0) {
    throw new TypeError(`unknown tokenNames: ${unknownNames.join(', ')}`);
  }
}
