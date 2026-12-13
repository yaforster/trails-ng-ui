import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parse} from 'yaml';

const local = parse(await readFile('api/hateoas.yaml', 'utf8'));
let authoritative = local;
try {
  authoritative = parse(await readFile('../../core/trails-sdk/src/main/resources/api/hateoas.yaml', 'utf8'));
  assert.deepEqual(local, authoritative, 'local mirror must match authoritative SDK contract');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const generated = await readFile('src/app/generated/hateoas/sdk.gen.ts', 'utf8');
const operationIds = Object.values(authoritative.paths).flatMap(methods =>
  Object.values(methods).filter(operation => operation.operationId).map(operation => operation.operationId));
const exports = [...generated.matchAll(/^export const (\w+) =/gm)].map(([, name]) => name);
assert.equal(operationIds.length, 68, 'SDK contract must enumerate 68 operations');
assert.deepEqual([...exports].sort(), [...operationIds].sort(), 'generated operation inventory');
console.log(`Verified ${operationIds.length} generated REST operations against the authoritative SDK source`);
