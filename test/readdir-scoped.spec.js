import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  mkdir, mkdtemp, rm, symlink,
} from 'node:fs/promises';

import {
  readdirScoped,
} from '../lib/fs.js';

const here = path.dirname(fileURLToPath(import.meta.url));

describe('readdirScoped()', () => {
  it('should throw on invalid input', async () => {
    // @ts-ignore
    const iterator = readdirScoped();
    await assert.rejects(iterator.next(), {
      name: 'TypeError',
      message: 'Invalid input to readdirScoped()',
    });
  });

  it('should return an async iterator', () => {
    const result = readdirScoped('foo');
    assert.ok(result);
    assert.equal(typeof result, 'object');
    assert.ok(result[Symbol.asyncIterator]);
  });

  it('should skip dangling symlinks and keep other modules in the same scope', async (t) => {
    const dir = await mkdtemp(path.join(tmpdir(), 'list-installed-'));
    t.after(() => rm(dir, { recursive: true, force: true }));

    const scope = path.join(dir, '@scope');
    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await mkdir(path.join(scope, 'valid'), { recursive: true });
    // eslint-disable-next-line security/detect-non-literal-fs-filename
    await symlink(path.join(dir, 'missing'), path.join(scope, 'broken'), 'junction');

    assert.deepStrictEqual(await Array.fromAsync(readdirScoped(dir)), ['@scope/valid']);
  });

  it('should return sensible values', async () => {
    for await (const moduleName of readdirScoped(path.join(here, '../node_modules'))) {
      assert.ok(moduleName);
      assert.equal(typeof moduleName, 'string');
      assert.doesNotMatch(moduleName, /^\./);

      if (moduleName.startsWith('@')) {
        assert.match(moduleName, /^@[\w\-.]+\/[\w\-.]+$/);
      } else {
        assert.ok(!moduleName.includes('@') && !moduleName.includes('/'));
      }
    }
  });
});
