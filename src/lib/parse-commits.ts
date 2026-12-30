import type { Commit, TokenName } from '../types.js';

/** Turn the output of `getGitLogArgs`, split at any point, into commits */
export async function* parseCommits(
  output: AsyncIterable<string>,
  tokenNames: TokenName[],
): AsyncGenerator<Commit, void, undefined> {
  let values: string[] = [];
  for await (const value of readNulTerminatedValues(output)) {
    values.push(value);
    if (values.length === tokenNames.length) {
      yield createCommit(tokenNames, values);
      values = [];
    }
  }
}

async function* readNulTerminatedValues(
  output: AsyncIterable<string>,
): AsyncGenerator<string, void, undefined> {
  let unfinishedValue = '';
  for await (const chunk of output) {
    const values = `${unfinishedValue}${chunk}`.split('\0');
    unfinishedValue = values.pop() ?? '';
    yield* values;
  }
}

function createCommit(tokenNames: TokenName[], values: string[]): Commit {
  return Object.fromEntries(
    tokenNames.map((tokenName, i) => [tokenName, values[i]?.trim()]),
  );
}
