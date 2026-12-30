// The repository root is the RepoDeck redirect. Never use its entry, manifest
// or service worker as inputs for the installable notebook.
import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
const here=new URL('./',import.meta.url), site=new URL('.site/',here);
await mkdir(site,{recursive:true});
await cp(new URL('public/',here),site,{recursive:true});
await cp(new URL('public/index.html',here),new URL('account.html',site));
const root=new URL('../',here);
const files=['ZXING-LICENSE.txt','studio.css','shop-ui.js','recent.js','shop.css','rail.js', 'studio.js','history.js','note-index.js','device-notes.js','floating.js','notebook-launch.js','qr.js','QR-LICENSE.txt','sharing-ui.js','offline.js',
  'blocks.js', 'DualDoc.png', 'favicon.ico', 'apple-touch-icon.png', 'maskable-192.png', 'maskable-512.png', 'icon-16.png', 'icon-32.png', 'icon-48.png', 'icon-192.png','icon-512.png','notebook-url.json'];
for(const name of files) await cp(new URL(name,root),new URL(name,site));
const templates=new URL('editor/',here);
await cp(new URL('manifest.json',templates),new URL('manifest.webmanifest',site));
const html=await readFile(new URL('index.html.in',templates),'utf8');
const inline=html.match(/<script>([\s\S]+?)<\/script>/);
if(!inline) throw Error('Missing editor script');
await writeFile(new URL('editor.js',site),inline[1]);
await writeFile(new URL('index.html',site),html.replace(inline[0],'<script src="./editor.js"></script>')
  .replace('<head>','<head><meta name="dueldoc-worker" content="1">'));
// Only the Worker needs an external copy of the inline editor script under its CSP.
// Only public scripts go into the offline shell. Session and note API responses stay network-only.
const sw=await readFile(new URL('sw.js.in',templates),'utf8');
await writeFile(new URL('sw.js',site),sw.replace("'index.html',","'index.html', 'editor.js', 'account-theme.js', 'vault-client.js', 'keys.js', 'transfer.js', 'common.js', 'session.js', 'provision.js', 'notebook.js', 'notebook.css', 'approve.js', 'account.html', 'approve.html',"));
