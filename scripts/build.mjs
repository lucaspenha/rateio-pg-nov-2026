import { mkdir, copyFile, cp } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

await mkdir('dist', { recursive: true });
for (const file of ['index.html', 'rateio.js']) {
  await copyFile(file, `dist/${file}`);
}
await cp('assets', 'dist/assets', { recursive: true });
const result = spawnSync(process.execPath, [
  'node_modules/tailwindcss/lib/cli.js', '-i', 'styles.css', '-o', 'dist/styles.css', '--minify'
], { stdio: 'inherit' });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
