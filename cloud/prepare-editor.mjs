// Assemble Worker assets from the same editor and PWA files that GitHub Pages publishes.
import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
const here=new URL('./',import.meta.url), site=new URL('.site/',here);
await mkdir(site,{recursive:true});
await cp(new URL('public/',here),site,{recursive:true});
await cp(new URL('public/index.html',here),new URL('account.html',site));
const root=new URL('../',here);
const files=['history.js','device-notes.js','floating.js','notebook-launch.js','offline.js','sw.js',
  'manifest.webmanifest','icon-192.png','icon-512.png','notebook-url.json'];
for(const name of files) await cp(new URL(name,root),new URL(name,site));
const html=await readFile(new URL('index.html',root),'utf8');
const inline=html.match(/<script>([\s\S]+?)<\/script>/);
if(!inline) throw Error('Missing editor script');
await writeFile(new URL('editor.js',site),inline[1]);
await writeFile(new URL('index.html',site),html.replace(inline[0],'<script src="./editor.js"></script>')
  .replace('<head>','<head><meta name="dueldoc-worker" content="1">'));
// Only the Worker needs an external copy of the inline editor script under its CSP.
const sw=await readFile(new URL('sw.js',site),'utf8');
await writeFile(new URL('sw.js',site),sw.replace("'index.html',","'index.html', 'editor.js',"));
