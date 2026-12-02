import { mkdir, copyFile, cp, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const host = process.env.VERCEL_ENV === 'production'
  ? process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
  : process.env.VERCEL_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL;
if (process.env.VERCEL && !host) {
  throw new Error('VERCEL_URL ou VERCEL_PROJECT_PRODUCTION_URL é necessário para gerar a imagem de compartilhamento.');
}
if (host && !/^[a-zA-Z0-9.-]+$/.test(host)) {
  throw new Error('O domínio da Vercel para a imagem de compartilhamento é inválido.');
}

await mkdir('dist', { recursive: true });
const html = await readFile('index.html', 'utf8');
const imageTag = '<meta property="og:image" content="/assets/og-preview.png">';
if (!html.includes(imageTag)) throw new Error('Metadado og:image não encontrado em index.html.');
await writeFile('dist/index.html', host
  ? html.replace(imageTag, `<meta property="og:image" content="https://${host}/assets/og-preview.png">`)
  : html);
await copyFile('rateio.js', 'dist/rateio.js');
await cp('assets', 'dist/assets', { recursive: true });
const result = spawnSync(process.execPath, [
  'node_modules/tailwindcss/lib/cli.js', '-i', 'styles.css', '-o', 'dist/styles.css', '--minify'
], { stdio: 'inherit' });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
