// Run after deploying the Worker, before syncing the editor to GitHub Pages.
import {writeFile} from 'node:fs/promises';
const url=new URL(process.argv[2]);
if(url.protocol!=='https:' || url.username || url.password || url.search || url.hash || url.pathname!=='/') {
  throw new Error('Supply the HTTPS origin printed by Wrangler, without a path.');
}
await writeFile(new URL('../notebook-url.json',import.meta.url),JSON.stringify({url:url.origin+'/'},null,2)+'\n');
console.log('Notebook linked to '+url.origin+'. Sync the updated notebook-url.json to GitHub Pages.');
