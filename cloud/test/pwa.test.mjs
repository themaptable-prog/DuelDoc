import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import '../prepare-editor.mjs';

const deployments = [
  {file:'../../manifest.webmanifest',page:'https://themaptable-prog.github.io/DuelDoc/'},
  {file:'../.site/manifest.webmanifest',page:'https://notebook.themaptable.com/'}
];

for (const {file,page} of deployments) {
  test('Chrome install identity, launch and scope for '+page, async () => {
    const manifest=JSON.parse(await readFile(new URL(file,import.meta.url),'utf8'));
    const manifestURL=new URL('manifest.webmanifest',page);
    const launch=new URL(manifest.start_url,manifestURL);
    // Chrome resolves id against the launch origin; scope resolves against the manifest.
    const id=new URL(manifest.id,launch.origin).href;
    assert.equal(id,page);
    assert.equal(launch.href,page);
    assert.equal(new URL(manifest.scope,manifestURL).href,page);
    const [self]=manifest.related_applications;
    assert.equal(self.platform,'webapp');
    assert.equal(self.id,id);
    assert.equal(new URL(self.url,manifestURL).href,manifestURL.href);
  });
}

import {Script} from 'node:vm';
for(const dir of ['../../','../.site/']) {
  test('all editor scripts parse and are available offline in '+dir,async()=>{
    const base=new URL(dir,import.meta.url);
    const source=path=>readFile(new URL(path,base),'utf8');
    const html=await source('index.html');
    const sw=await source('sw.js');
    const shell=sw.match(/const shell = \[([^\]]+)\]/)[1];
    assert.ok(html.includes('v'+sw.match(/const release = '([^']+)'/)[1]));
    new Script(sw,{filename:'sw.js'});
    for(const match of html.matchAll(/<script(?: src="\.\/([^"]+)")?>([\s\S]*?)<\/script>/g)){
      const [,file,inline]=match;
      if(file)assert.ok(shell.includes("'"+file+"'"),file+' missing from offline shell');
      new Script(file?await source(file):inline,{filename:file||'index.html'});
    }
    assert.ok(html.includes('./note-index.js'));
    for(const [,file] of shell.matchAll(/'([^']+)'/g)){
      assert.ok((await readFile(new URL(file,base))).length>0,file);
    }
  });
}
