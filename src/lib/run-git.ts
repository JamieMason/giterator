import type { ChildProcessWithoutNullStreams } from 'node:child_process';
import type { Spawn } from '../types.js';

/** Yield the output of a git command, throwing if it does not succeed */
export async function* runGit(
  directory: string,
  args: string[],
  spawn: Spawn,
): AsyncGenerator<string, void, undefined> {
  const git = spawn('git', args, { cwd: directory });
  const success = waitForSuccess(git, directory, args);
  // `success` is awaited after the output is read, and never if the caller
  // stops early, so mark its rejection as handled from the start
  success.catch(() => {});
  try {
    yield* git.stdout.setEncoding('utf8');
    await success;
  } finally {
    git.kill();
  }
}

function waitForSuccess(
  git: ChildProcessWithoutNullStreams,
  directory: string,
  [subcommand]: string[],
): Promise<void> {
  return new Promise((resolve, reject) => {
    let stderr = '';
    git.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      stderr += chunk;
    });
    git.on('error', (cause) => {
      reject(new Error(`could not run git in "${directory}"`, { cause }));
    });
    git.on('close', (exitCode, signal) => {
      if (exitCode === 0) return resolve();
      const reason = stderr.trim() || `exited with ${signal ?? exitCode}`;
      reject(
        new Error(`git ${subcommand} failed in "${directory}": ${reason}`),
      );
    });
  });
}
