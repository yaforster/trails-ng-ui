import { readFile } from 'node:fs/promises';
import { deepStrictEqual } from 'node:assert';
import { parse } from 'yaml';

for (const name of ['hateoas', 'asyncapi']) {
  const local = new URL(`../api/${name}.yaml`, import.meta.url);
  const sdk = new URL(`../../../core/trails-sdk/src/main/resources/api/${name}.yaml`, import.meta.url);
  deepStrictEqual(parse(await readFile(local, 'utf8')), parse(await readFile(sdk, 'utf8')));
  console.log(`${name}: matches SDK`);
}
