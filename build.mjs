// Packs the whole game into one index.html that opens with a double-click or from GitHub Pages.
import esbuild from 'esbuild'; import fs from 'fs';
const out = process.argv[2] || 'index.html';
const r = await esbuild.build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'safari15', outfile: 'x.js', legalComments: 'none', metafile: true,
  loader: { '.glb': 'binary', '.bin': 'binary', '.png': 'dataurl', '.webp': 'dataurl', '.mp3': 'dataurl', '.m4a': 'dataurl', '.woff2': 'dataurl', '.css': 'text', '.html': 'text' } });
let js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const icon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%23000000'/%3E%3Ccircle cx='16' cy='16' r='4' fill='%23fffaf0'/%3E%3C/svg%3E";
const page = (s) => `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">
<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes">
<meta name="theme-color" content="#080502"><meta name="description" content="This is a game. You are the player.">
<title>EPOCH 3</title><link rel="icon" href="${icon}">
<style>html,body{margin:0;height:100%;overflow:hidden;background:#030201;overscroll-behavior:none}</style>
</head>
<body>
<!-- EPOCH 3. Built by build.mjs from src/. See CREDITS.md for the open source parts. -->
<noscript>EPOCH needs JavaScript switched on.</noscript>
<script>window.__SIZE__="${s}"</script><script>${js}</script>
</body>
</html>
`;
const mb = (Buffer.byteLength(page('0.0 MB')) / 1e6).toFixed(1) + ' MB'; fs.writeFileSync(out, page(mb));
const top = Object.entries(Object.values(r.metafile.outputs)[0].inputs).map(([k, v]) => [k, v.bytesInOutput]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, b]) => `${k} ${(b / 1e3) | 0}k`);
console.log(out, mb, '|', top.join(', '));
