import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import '../prepare-editor.mjs';

const deployments = [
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
for(const dir of ['../.site/']) {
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

test('offline sign-in uses canonical static pages and never intercepts API or repair requests',async()=>{
  const source=await readFile(new URL('../.site/sw.js',import.meta.url),'utf8');
  const events={},scope=deployments[0].page;
  let requests;
  const cache={addAll:async list=>{requests=list;},match:async key=>key};
  new Script(source).runInNewContext({URL,Request,self:{
    registration:{scope},addEventListener:(type,fn)=>events[type]=fn
  },caches:{open:async()=>cache}});
  let installing;
  events.install({waitUntil:task=>installing=task});
  await installing;
  const paths=requests.map(r=>new URL(r.url).pathname);
  for(const file of ['/','/account','/approve','/notebook.js','/session.js','/approve.js','/notebook.css']){
    assert.ok(paths.includes(file),file);
  }
  assert.ok(requests.every(r=>r.credentials==='omit' && r.redirect==='error' && r.cache==='reload'));
  const serve=async path=>{
    let response;
    events.fetch({request:{url:scope+path,method:'GET',mode:'navigate'},respondWith:r=>response=r});
    return response;
  };
  assert.equal(await serve('index.html'),scope);
  assert.equal(await serve('approve.html#token'),scope+'approve');
  assert.equal(await serve('account#channel'),scope+'account');
  for(const path of ['repair','repair.js','api/me','api/pair/self','api/notes','api/approval']){
    assert.equal(await serve(path),undefined);
  }
});

test('RepoDeck destination redirects in place, with no install entry or user data in the URL',async()=>{
  const load=path=>readFile(new URL('../../'+path,import.meta.url),'utf8');
  const html=await load('index.html');
  assert.doesNotMatch(html,/rel=["']manifest|serviceWorker|offline\.js|window\.open|localStorage|indexedDB|<iframe|<textarea/i);
  assert.match(html,/http-equiv="refresh" content="0; url=https:\/\/notebook\.themaptable\.com\/"/);
  assert.match(html,/<a href="https:\/\/notebook\.themaptable\.com\/"/);
  assert.deepEqual(JSON.parse(await load('manifest.webmanifest')),{});
  let destination,prevented=false;
  const events={};
  new Script(html.match(/<script>([\s\S]*?)<\/script>/)[1]).runInNewContext({
    window:{addEventListener:(k,v)=>events[k]=v},
    location:{search:'?next=other',hash:'#private',replace:v=>destination=v}
  });
  assert.equal(destination,deployments[0].page);
  events.beforeinstallprompt({preventDefault(){prevented=true}});
  assert.equal(prevented,true);
  const hosted=await load('cloud/.site/index.html');
  assert.match(hosted,/name="dueldoc-worker"/);
  assert.match(hosted,/rel="manifest"/);
  assert.match(hosted,/id="editor1"/);
  assert.doesNotMatch(hosted,/location\.replace/);
});

test('retirement releases the old Pages worker and cleans only Dual Doc’s own shell',async()=>{
  const source=await readFile(new URL('../../sw.js',import.meta.url),'utf8');
  const root='https://themaptable-prog.github.io/';
  for(const path of ['Queuevid/','','RepoDeck/','DuelDoc/']){
    const events={},removed=[];
    let task,retired=false,skipped=false;
    new Script(source).runInNewContext({URL,self:{
      location:new URL(root+'DuelDoc/sw.js'),
      registration:{scope:root+path,unregister:async()=>{retired=true}},
      addEventListener:(type,fn)=>events[type]=fn,skipWaiting:async()=>{skipped=true}
    },caches:{
      keys:async()=>['dual-doc:/DuelDoc/:old','dual-doc:/DuelDoc2/:x','dual-doc:/:legacy','queuevid:/Queuevid/:old'],
      delete:async name=>removed.push(name)
    }});
    if(path!=='DuelDoc/'){assert.deepEqual(events,{});continue}
    assert.equal(events.fetch,undefined);
    events.install({waitUntil:value=>task=value});await task;
    events.activate({waitUntil:value=>task=value});await task;
    assert.ok(skipped&&retired);
    assert.deepEqual(removed,['dual-doc:/DuelDoc/:old']);
  }
});

test('Dual Doc verifies both the installed app and the waiting worker before offering a restart',async()=>{
  const scope=deployments[0].page;
  const origin=new URL(scope).origin;
  const sibling=origin+'/Queuevid/';
  const manifestURL=scope+'manifest.webmanifest';
  const source=await readFile(new URL('../../offline.js',import.meta.url),'utf8');
  const manifest=JSON.parse(await readFile(new URL(deployments[0].file,import.meta.url),'utf8'));
  const identity={app:'dueldoc',scope,appId:scope,release:'2026.12.28.3'};
  const wait=()=>new Promise(r=>setImmediate(r));
  async function harness({id=scope,url=manifestURL,info=identity,worker=scope,actual=manifest}={}){
    const controls={},sent=[];
    const el=k=>controls[k]??={hidden:k==='applyUpdate',classList:{add(){},remove(){}}};
    const reg={scope,active:{scriptURL:scope+'sw.js'},addEventListener(){},
      waiting:{scriptURL:worker+'sw.js',postMessage(msg,ports){
        sent.push(msg);
        if(msg==='DUELDOC_IDENTITY')ports[0].postMessage(info);
      }}};
    class Channel {
      port1={close(){}};
      port2={postMessage:data=>this.port1.onmessage({data})};
    }
    let registered=0;
    new Script(source).runInNewContext({URL,MessageChannel:Channel,setTimeout,clearTimeout,setInterval(){},Event,
      window:{isSecureContext:true,addEventListener(){},dispatchEvent:()=>true},
      location:new URL(scope),document:{baseURI:scope,getElementById:el,addEventListener(){},
        querySelector:q=>q.startsWith('link')?{href:manifestURL}:{content:"1"}},
      fetch:async()=>({ok:true,json:async()=>actual}),
      navigator:{onLine:true,getInstalledRelatedApps:async()=>[{platform:'webapp',url,id}],
        serviceWorker:{getRegistration:async()=>reg,register:async()=>{registered++;return reg;},addEventListener(){}}}
    });
    await wait();
    return {el,reg,sent,registered};
  }
  for(const config of [{id:null},{id:'https://themaptable-prog.github.io/DuelDoc/'},{id:origin+'/DuelDoc/'},{id:sibling},{url:sibling+'app.webmanifest'}]){
    const h=await harness(config);
    assert.equal(h.el('installApp').disabled,false);
  }
  for(const config of [{worker:sibling},{actual:{...manifest,id:'/DuelDoc/'}}]){
    const h=await harness(config);
    assert.equal(h.registered,0);
    assert.deepEqual(h.sent,[]);
    assert.equal(h.el('applyUpdate').hidden,true);
  }
  const bad=await harness({info:{...identity,appId:sibling}});
  assert.equal(bad.el('applyUpdate').hidden,true);
  const good=await harness();
  assert.equal(good.el('installApp').disabled,true);
  assert.equal(good.el('applyUpdate').hidden,false);
  good.reg.waiting={scriptURL:sibling+'sw.js',postMessage:()=>assert.fail('foreign update')};
  good.el('applyUpdate').onclick();
  assert.equal(good.el('applyUpdate').hidden,true);
  const verified=await harness();
  verified.el('applyUpdate').onclick();
  assert.equal(verified.sent.at(-1).type,'DUELDOC_APPLY');
  assert.equal(verified.sent.at(-1).appId,scope);
});

test('optional Pages recovery is separate, local and read-only',async()=>{
  const load=path=>readFile(new URL('../../'+path,import.meta.url),'utf8');
  const html=await load('recover.html'),js=await load('recover.js');
  assert.doesNotMatch(html,/rel="manifest"|offline\.js/);
  assert.match(html,/default-src 'none'/);
  assert.doesNotMatch(js,/readwrite|\.setItem\(|\.deleteDatabase\(|fetch\(|postMessage\(|\.innerHTML/);
  const check={},nodes={check,status:{},notes:{replaceChildren(){},childElementCount:0}};
  let opened=0;
  const window={};
  window.top=window.self=window;
  new Script(js).runInNewContext({window,document:{getElementById:id=>nodes[id]},
    localStorage:{getItem:()=>null},indexedDB:{open(){opened++;throw Error('blocked')}}});
  assert.equal(opened,0);
  await check.onclick();
  assert.equal(opened,1);
  assert.match(nodes.status.textContent,/could not be read/);
  assert.equal(check.disabled,false);
});
