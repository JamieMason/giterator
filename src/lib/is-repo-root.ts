import type { Spawn } from '../types.js';
import { runGit } from './run-git.js';

export async function isRepoRoot(
  directory: string,
  spawn: Spawn,
): Promise<boolean> {
  const args = ['rev-parse', '--show-prefix'];
  const output = await Array.fromAsync(runGit(directory, args, spawn));
  const pathFromRoot = output.join('').trim();
  return pathFromRoot === '';
}
