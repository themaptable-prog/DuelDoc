// Assemble Worker assets from the same editor and PWA files that GitHub Pages publishes.
import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
const here=new URL('./',import.meta.url), site=new URL('.site/',here);
await mkdir(site,{recursive:true});
await cp(new URL('public/',here),site,{recursive:true});
await cp(new URL('public/index.html',here),new URL('account.html',site));
const root=new URL('../',here);
const files=['studio.css','rail.js', 'studio.js','history.js','note-index.js','device-notes.js','floating.js','notebook-launch.js','offline.js','sw.js',
  'blocks.js', 'DualDoc.png', 'favicon.ico', 'apple-touch-icon.png', 'maskable-192.png', 'maskable-512.png', 'icon-16.png', 'icon-32.png', 'icon-48.png', 'icon-192.png','icon-512.png','notebook-url.json'];
for(const name of files) await cp(new URL(name,root),new URL(name,site));
// The dedicated hostname previously installed with the origin root as its identity.
const manifest=JSON.parse(await readFile(new URL('manifest.webmanifest',root),'utf8'));
manifest.id=manifest.start_url=manifest.scope='/';
manifest.related_applications=[{platform:'webapp',url:'./manifest.webmanifest',id:'https://notebook.themaptable.com/'}];
await writeFile(new URL('manifest.webmanifest',site),JSON.stringify(manifest,null,2)+'\n');
const html=await readFile(new URL('index.html',root),'utf8');
const inline=html.match(/<script>([\s\S]+?)<\/script>/);
if(!inline) throw Error('Missing editor script');
await writeFile(new URL('editor.js',site),inline[1]);
await writeFile(new URL('index.html',site),html.replace(inline[0],'<script src="./editor.js"></script>')
  .replace('<head>','<head><meta name="dueldoc-worker" content="1">'));
// Only the Worker needs an external copy of the inline editor script under its CSP.
// Only public scripts go into the offline shell. Session and note API responses stay network-only.
const sw=await readFile(new URL('sw.js',site),'utf8');
await writeFile(new URL('sw.js',site),sw.replace("'index.html',","'index.html', 'editor.js', 'account-theme.js', 'vault-client.js', 'keys.js', 'transfer.js', 'common.js', 'session.js', 'provision.js', 'notebook.js', 'notebook.css', 'approve.js', 'account.html', 'approve.html',"));
