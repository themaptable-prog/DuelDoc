import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import '../../note-index.js';

const script=await readFile(new URL('../../notebook-launch.js',import.meta.url),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const origin='https://notebook.example.test';

// Run the actual launcher with a tiny in-memory editor and deterministic popup timers.
async function harness({blocked=false,offline=false,hosted=false,storage=new Map(),openLocal=false}={}){
  const opened=[],doc={library:"a"},events={}, timers=new Map(), nodes=new Map(), windows=[];
  const element=()=>({
    hidden:false,children:[],value:'',dataset:{},classList:{add(){},remove(){}},
    append(...items){this.children.push(...items);},
    replaceChildren(){this.children=[];},
    contains(){return false;},addEventListener(){},setAttribute(k,v){this[k]=v;},
    removeAttribute(k){delete this[k];},showModal(){this.open=true;},close(){this.open=false;},querySelector(){return {};},
  });
  const el=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
  const tabs=['all','cloud','device','review'].map(filter=>({...element(),dataset:{filter}}));
  el('notebookDialog').querySelectorAll=()=>tabs;
  const device={title:'Downloaded',id:'a',account:'one',remoteId:'linked',rev:2,dirty:true,body:'draft'};
  const cloud=[{id:'linked',title:'Downloaded',rev:2},{id:'other',title:'Online',rev:1}];
  const makeWindow=()=>{
    const win={closed:false,document:{body:{}},location:{replace(url){win.url=url;}},
      messages:[],postMessage(msg){win.messages.push(msg);win.last=msg;},close(){win.closed=true;}};
    windows.push(win);return win;
  };
  const frame=el('accountFrame');frame.hidden=true;
  if(hosted)frame.contentWindow=makeWindow();
  const window={noteIndex:globalThis.noteIndex,
    deviceNotes:{list:async()=>[device],change:async(id,fn)=>id===device.id?device:fn(null)},
    editorLibrary:{snapshot:()=>({doc}),open:async note=>{opened.push(note.id);return true;},focus(){},flush:async()=>{},refresh(){}},
    open:()=>blocked?null:makeWindow(),addEventListener:(name,fn)=>events[name]=fn
  };
  function timer(fn,ms){timers.set(fn,ms);return fn;}
  const env={window,document:{getElementById:el,createElement:element,querySelector:()=>hosted,addEventListener(){}},
    URL,crypto,Intl,AbortSignal,navigator:{onLine:true,locks:{request:(_,fn)=>fn()}},
    localStorage:{getItem:key=>storage.get(key),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},location:{protocol:'https:',origin,pathname:'/DuelDoc/'},
    noteIndex:globalThis.noteIndex,sessionStorage:{getItem(){},setItem(){},removeItem(){}},
    setInterval:timer,setTimeout:timer,clearInterval:fn=>timers.delete(fn),clearTimeout:fn=>timers.delete(fn),
    fetch:async(url,opts)=>{
      if(opts.method==='HEAD' && offline)throw Error('DNS unavailable');
      return {ok:true,json:async()=>({url:origin})};
    }};
  runInNewContext(script,env);
  await el(openLocal?'btnOpen':'btnNotebook').onclick();
  const rows=()=>el('noteList').children.filter(row=>row.className==='library-row').map(row=>row.dataset.key);
  const fire=ms=>{for(const [fn,delay] of timers)if(ms===delay)fn();};
  async function connect(account='one'){
    await el('accountConnect').onclick();
    const win=windows.at(-1);
    const channelId=new URL(win.url || frame.src).hash.slice(1);
    const send=(type,extra={})=>events.message({origin,source:win,data:{type,channelId,...extra}});
    send('ready');send('connected',{account});await tick();
    assert.equal(win.last.operation,'list');
    send('response',{id:win.last.id,data:account==='one'?cloud:[]});
    await tick();
    return {win,send};
  }
  return {el,rows,fire,connect,tabs,device,windows,frame,opened,events};
}

test('closing a popup preserves local edits, releases Cloud filter and expires previews',async()=>{
  const h=await harness();
  const {win}=await h.connect();
  h.tabs[1].onclick();
  win.close();h.fire(700);await tick();
  assert.equal(h.tabs[0]['aria-pressed'],'true');
  assert.equal(h.el('accountConnect').textContent,'Reconnect');
  assert.deepEqual(h.rows(),['a','other']);
  assert.equal(h.device.body,'draft');
  h.fire(300000);
  assert.deepEqual(h.rows(),['a']);
});
test('late responses and previews cannot cross accounts, lock or sign-out',async()=>{
  const h=await harness();
  const first=await h.connect();
  first.send('leaving');await tick();
  const next=await h.connect('two');
  first.send('connected',{account:'one'});
  await tick();
  assert.deepEqual(h.rows(),[]);
  next.send('disconnected',{locked:true});await tick();
  assert.deepEqual(h.rows(),['a']);
  assert.match(h.el('notebookMessage').textContent,/locked/);
  next.send('connected',{account:'one'});await tick();
  next.send('response',{id:next.win.last.id,data:[{id:'online',title:'Online',rev:1}]});await tick();
  assert.deepEqual(h.rows(),['a','online']);
  next.send('disconnected',{signedOut:true});await tick();
  assert.deepEqual(h.rows(),['a']);
  assert.match(h.el('notebookMessage').textContent,/Signed out/);
});
test('a blocked popup or failed lookup leaves a working device index and a retry',async()=>{
  for(const opts of [{blocked:true},{offline:true}]){
    const h=await harness(opts);
    await h.el('accountConnect').onclick();await tick();
    assert.deepEqual(h.rows(),['a']);
    assert.equal(h.el('accountConnect').textContent,'Reconnect');
    assert.equal(h.frame.hidden,true);
    if(!opts.hosted && !opts.blocked)assert.equal(h.windows[0].closed,true);
  }
});
test('hosted login can load its shell even if HEAD is unreachable',async()=>{
  const h=await harness({offline:true,hosted:true});
  await h.el('accountConnect').onclick();
  const channelId=new URL(h.frame.src).hash.slice(1);
  const send=type=>h.events.message({origin,source:h.frame.contentWindow,data:{type,channelId}});
  send('ready');send('leaving');send('awake');
  assert.equal(h.frame.contentWindow.last.channelId,channelId);
  send('ready');assert.equal(h.frame.hidden,false);
  assert.deepEqual(h.rows(),['a']);
});
test('a failed account navigation stays hidden and times out without blanking the list',async()=>{
  const h=await harness({hosted:true});
  await h.el('accountConnect').onclick();
  assert.equal(h.frame.hidden,true);
  h.fire(10000);await tick();
  assert.equal(h.frame.hidden,true);
  assert.equal(h.el('accountConnect').textContent,'Reconnect');
  assert.deepEqual(h.rows(),['a']);
});

test('an expired session discards cloud titles without deleting the device copy',async()=>{
  const h=await harness();
  const {win,send}=await h.connect();
  const sync=h.el('syncNow').onclick();await tick();
  send('response',{id:win.last.id,status:401,error:'Expired'});
  await sync;
  assert.deepEqual(h.rows(),['a']);
  assert.equal(h.el('accountConnect').textContent,'Reconnect');
  assert.match(h.el('notebookMessage').textContent,/Sign in again/);
});

test('Pages opens the notebook locally until the user explicitly connects',async()=>{
  const storage=new Map();
  const first=await harness({storage});
  await first.connect();
  assert.equal([...storage.values()].join(), '1');
  const second=await harness({storage,openLocal:true});
  assert.equal(second.windows.length,0);
  await second.el('btnNotebook').onclick();
  assert.equal(second.windows.length,0);
  await second.el('accountConnect').onclick();
  assert.equal(second.windows.length,1);
  assert.equal(second.frame.hidden,true);
  assert.deepEqual(second.rows(),['a']);
});

test('opening a downloaded copy when disconnected never starts a login',async()=>{
  const h=await harness();
  const {win}=await h.connect();
  win.close();h.fire(700);await tick();
  await h.el('noteList').children[0].children[0].onclick();
  assert.deepEqual(h.opened,['a']);
  assert.equal(h.windows.length,1);
});

test('selecting a preview remembers the exact note only for the same account',async()=>{
  for(const account of ['one','two']){
    const h=await harness();
    const {win}=await h.connect();
    win.close();h.fire(700);await tick();
    await h.el('noteList').children[1].children[0].onclick();
    const next=h.windows.at(-1);
    const channelId=new URL(next.url).hash.slice(1);
    const send=(type,extra)=>h.events.message({origin,source:next,data:{channelId,type,...extra}});
    send('connected',{account});await tick();
    const get=next.messages.find(m=>m.operation==='get');
    if(account==='two'){
      assert.equal(get,undefined);
      assert.deepEqual(h.opened,[]);
    }else{
      assert.equal(get.values.id,'other');
      send('response',{id:get.id,data:{title:'Online',body:'Hello',rev:1}});
      await tick();
      assert.equal(h.opened.length,1);
    }
  }
});

test('branded editor hides account UI and continues syncing in the same tab',async()=>{
  const h=await harness({hosted:true});
  h.device.dirty=false;
  const {win,send}=await h.connect();
  assert.equal(h.el('hostedChoice').hidden,true);
  assert.equal(h.frame.hidden,true);
  await h.el('accountConnect').onclick();
  assert.equal(h.frame.hidden,false);
  await h.el('accountConnect').onclick();
  assert.equal(h.frame.hidden,true);
  h.el('notebookDialog').close();
  const sync=h.el('syncNow').onclick();await tick();
  assert.equal(win.last.operation,'list');
  send('response',{id:win.last.id,data:[]});
  await sync;
  assert.equal(h.windows.length,1);
  assert.match(h.el('connectionState').textContent,/In this tab/);
});

test('Pages explains the sync window before connection, during sync and after closure',async()=>{
  const h=await harness();
  assert.equal(h.el('hostedChoice').hidden,false);
  assert.match(h.el('windowGuide').textContent,/separate account window/);
  const {win}=await h.connect();
  assert.match(h.el('windowGuide').textContent,/minimise/);
  assert.match(h.el('windowGuide').textContent,/Closing it pauses sync/);
  win.close();h.fire(700);await tick();
  assert.match(h.el('windowGuide').textContent,/Sync paused/);
  assert.equal(h.el('accountConnect').textContent,'Reconnect');
});
