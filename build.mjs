// npm run build -> OneKey.html: one offline file, Japanese and English inside.
import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'chrome110', loader: { '.png': 'dataurl' } });
const img = n => 'data:image/png;base64,' + fs.readFileSync(`src/${n}.png`).toString('base64');
let h = fs.readFileSync('src/index.html', 'utf8');
for (const [k, v] of Object.entries({ __NORDLYN_W__: img('nordlyn-w'), __VELQORA_W__: img('velqora-w'), __BUNDLE__: r.outputFiles[0].text.replaceAll('</script', '<\\/script') })) h = h.replaceAll(k, () => v);
fs.writeFileSync('OneKey.html', h); console.log('OneKey.html', (h.length / 1024 | 0) + ' KB');
