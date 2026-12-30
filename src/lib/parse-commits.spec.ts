import { describe, expect, it } from 'vitest';
import { parseCommits } from './parse-commits.js';

async function* streamOf(chunks: string[]) {
  yield* chunks;
}

const parse = (chunks: string[]) =>
  Array.fromAsync(parseCommits(streamOf(chunks), ['subject', 'body']));

describe('parseCommits', () => {
  const output = 'one\0body\n\nof one\n\0two\0\0';
  const commits = [
    { subject: 'one', body: 'body\n\nof one' },
    { subject: 'two', body: '' },
  ];

  it.each(Array.from(output, (_, i) => i))(
    'gives the same commits when output is split at character %i',
    async (i) => {
      expect(await parse([output.slice(0, i), output.slice(i)])).toEqual(
        commits,
      );
    },
  );

  it('gives the same commits when every character is its own chunk', async () => {
    expect(await parse([...output])).toEqual(commits);
  });

  it('yields nothing when there is no output', async () => {
    expect(await parse([])).toEqual([]);
  });

  it('yields each commit before reading further output', async () => {
    async function* failAfterFirstCommit() {
      yield 'one\0body\0';
      throw new Error('read too far');
    }

    const { value } = await parseCommits(failAfterFirstCommit(), [
      'subject',
      'body',
    ]).next();

    expect(value).toEqual({ subject: 'one', body: 'body' });
  });
});
