# giterator

> `git log` as a JavaScript generator

## Installation

```
npm install giterator
```

Requires Node.js 24 or newer, and `git`. giterator is published as ES modules
only.

## Usage

```js
import { giterator } from 'giterator';

for await (const commit of giterator('/Users/foldleft/Dev/syncpack', {
  skipMerges: true,
  tokenNames: ['authorName', 'subject', 'refNames'],
})) {
  console.log(commit);
}
```

Our example would produce;

```
{
  authorName: 'Jamie Mason',
  subject: 'chore(license): update year',
  refNames: 'HEAD -> master, origin/master, origin/HEAD'
}
{
  authorName: 'Jamie Mason',
  subject: 'chore(release): 9.8.4',
  refNames: 'tag: 9.8.4'
}
{
  authorName: 'Jamie Mason',
  subject: 'docs(site): mark up required/optional config',
  refNames: 'origin/dev, dev'
}
{
  authorName: 'Jamie Mason',
  subject: 'feat(semver): support resolving with lowest version',
  refNames: ''
}
// ...etc
```

## Options

### `directory` string

Path to your locally cloned git repository, to read every commit. Use a
directory inside it to read only the commits which changed that directory.

### `options.tokenNames` string[]

Optional array of strings representing the data required from each git commit
(defaults to all).

- authorDate
- authorDateRelative
- authorEmail
- authorName
- body
- commitHash
- commitNotes
- committerDate
- committerDateRelative
- committerEmail
- committerName
- parentHashes
- reflogIdentityEmail
- reflogIdentityName
- reflogSelector
- reflogSubject
- refNames
- sanitizedSubjectLine
- subject
- treeHash

For more information see the
[Git Pretty Formats Documentation](https://git-scm.com/docs/pretty-formats).

### `options.skipMerges` boolean

Whether to exclude merge commits from being returned (defaults to true).

### `options.spawn` function

Optional replacement for `spawn` from `node:child_process`, for testing or
custom process handling.

## Errors

The loop throws if git can't be run or exits with an error, such as when
`directory` is not in a git repository or the repository has no commits yet.

```js
try {
  for await (const commit of giterator('/not/a/repo')) {
    console.log(commit);
  }
} catch (error) {
  console.error(error.message);
  // git rev-parse failed in "/not/a/repo": fatal: not a git repository ...
}
```

Git stops running if you leave the loop early.

## Badges

- [![NPM version](http://img.shields.io/npm/v/giterator.svg?style=flat-square)](https://www.npmjs.com/package/giterator)
- [![NPM downloads](http://img.shields.io/npm/dm/giterator.svg?style=flat-square)](https://www.npmjs.com/package/giterator)
