// Puts the built page and API in `release/`, in the layout Azure Static Web Apps expects.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, resolve } from 'node:path';

rmSync('release', { recursive: true, force: true });
mkdirSync('release/api', { recursive: true });
cpSync('web/dist', 'release/web', { recursive: true });
// Officers download the addon from the planner, so both always fit together.
execFileSync('zip', ['-rqX', resolve('release/web/LastCallRaids.zip'), 'LastCallRaids'], {
  cwd: 'addon',
});
cpSync('api/host.json', 'release/api/host.json');
cpSync('api/dist/index.mjs', 'release/api/index.mjs');
// Fonts and the drawing program can't be bundled, so they go beside it.
const packages = createRequire(resolve('api/package.json'));
for (const file of JSON.parse(readFileSync('api/picture-files.json', 'utf8'))) {
  cpSync(packages.resolve(file), `release/api/assets/${basename(file)}`);
}
// The bundle already holds its dependencies, so Azure has nothing to install.
writeFileSync(
  'release/api/package.json',
  JSON.stringify({ name: 'raid-planner-api', type: 'module', main: 'index.mjs' }),
);
