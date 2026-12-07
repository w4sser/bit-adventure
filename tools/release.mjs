// Release build for protocolrebirth.com/play: node tools/release.mjs <out-dir>
// One minified bundle (no sourcemap, no comments), hashed file names, the audio manifest embedded in the code
// and every audio file XOR-scrambled under an opaque name. HD only: no classic/, tests or README.
// This keeps the shipped folder from being a readable codebase or a free sound pack; it cannot stop a determined copier.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { join } from 'node:path';

const out = process.argv[2];
if (!out) { console.error('usage: node tools/release.mjs <out-dir>'); process.exit(1); }
const root = new URL('..', import.meta.url).pathname;
const h = b => createHash('sha256').update(b).digest('hex').slice(0, 10);
rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, 'a'), { recursive: true });

// audio: scramble + rename
const man = JSON.parse(readFileSync(join(root, 'audio/manifest.json'), 'utf8'));
const k = randomBytes(24).toString('base64url');
const pack = f => {
  const b = Buffer.from(readFileSync(join(root, 'audio', f)));
  for (let i = 0; i < b.length; i++) b[i] ^= k.charCodeAt(i % k.length);
  const name = 'a/' + h(b) + '.bin'; writeFileSync(join(out, name), b); return name;
};
const emb = { k, vo: {}, music: {} };
for (const [t, e] of Object.entries(man.vo)) emb.vo[t] = { f: pack(e.f), d: e.d };
for (const [r, f] of Object.entries(man.music)) emb.music[r] = pack(f);

// code
const res = await build({
  entryPoints: [join(root, 'src/main.js')], bundle: true, minify: true, format: 'esm', target: 'es2020',
  legalComments: 'none', sourcemap: false, write: false,
  define: { __RELEASE__: 'true', __TELEMETRY__: '"/api/e"', __AUDIO__: JSON.stringify(emb), __AUDIO_BASE__: '"./"' },
});
const js = res.outputFiles[0].contents; const jsName = h(js) + '.js'; writeFileSync(join(out, jsName), js);
const css = readFileSync(join(root, 'style.css')); const cssName = h(css) + '.css'; writeFileSync(join(out, cssName), css);

// page
let html = readFileSync(join(root, 'index.html'), 'utf8')
  .replace(/<link rel="stylesheet"[^>]*>/, `<link rel="stylesheet" href="${cssName}">`)
  .replace(/<script type="module"[^>]*><\/script>/, `<script type="module" src="${jsName}"></script>`)
  .replace(/<a class="ver"[^>]*>.*?<\/a>/, '')
  .replace('<link rel="icon" href="data:,">', '<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png">')
  .replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex,nofollow">');
writeFileSync(join(out, 'index.html'), html);
writeFileSync(join(out, 'manifest.json'), JSON.stringify({
  name: 'The Quiet', short_name: 'The Quiet', start_url: '/play/', scope: '/play/', display: 'fullscreen', orientation: 'landscape',
  background_color: '#07090f', theme_color: '#07090f', icons: [{ src: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
}));
const files = readdirSync(out).length + readdirSync(join(out, 'a')).length;
console.log(`${out}: ${jsName} (${(js.length / 1024).toFixed(0)} kB), ${Object.keys(emb.vo).length} lines + ${Object.keys(emb.music).length} tracks, ${files} files`);
