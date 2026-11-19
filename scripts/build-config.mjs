import { writeFile } from 'node:fs/promises';
import { serviceEndpoint } from '../src/app/shared/util/service-endpoint.ts';

const value = process.env.TRAILS_SERVICE_LOCATION;
if (value) {
  serviceEndpoint(value, 'https://validation.invalid', '/api/capabilities');
  await writeFile('dist/trails-frontend-clarity/browser/trails.conf', `TRAILS_SERVICE_LOCATION=${value}\n`);
}
