// Puts the built page and API in `release/`, in the layout Azure Static Web Apps expects.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

rmSync('release', { recursive: true, force: true });
mkdirSync('release/api', { recursive: true });
cpSync('web/dist', 'release/web', { recursive: true });
cpSync('api/host.json', 'release/api/host.json');
cpSync('api/dist/index.mjs', 'release/api/index.mjs');
// The bundle already holds its dependencies, so Azure has nothing to install.
writeFileSync(
  'release/api/package.json',
  JSON.stringify({ name: 'raid-planner-api', type: 'module', main: 'index.mjs' }),
);
