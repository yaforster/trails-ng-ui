import { createClient } from '@hey-api/openapi-ts';
import { execFileSync } from 'node:child_process';
import { readFile, readdir, writeFile } from 'node:fs/promises';

await createClient({ configFile: 'openapi-ts.config.mjs' });
execFileSync(process.execPath, ['node_modules/@asyncapi/modelina-cli/bin/run', 'generate', 'typescript',
  'api/asyncapi.yaml', '--output', 'src/app/generated/asyncapi', '--tsModelType', 'interface',
  '--tsEnumType', 'union', '--tsExportType', 'named'], { stdio: 'inherit' });
// Modelina's separate type exports aren't valid with isolatedModules.
for (const name of await readdir('src/app/generated/asyncapi')) {
  const path = `src/app/generated/asyncapi/${name}`;
  const source = await readFile(path, 'utf8');
  await writeFile(path, source.replaceAll(/^import \{/gm, 'import type {')
    .replace(/^(interface|type) /m, 'export $1 ').replace(/^export \{ \w+ \};\r?\n?/gm, ''));
}
