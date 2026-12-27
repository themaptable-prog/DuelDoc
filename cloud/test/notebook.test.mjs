import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handle} from '../worker.mjs';
import {generateCode,importCode,open,seal} from '../public/keys.js';
import {fixture} from './fixture.mjs';
const origin='https://notebook.example.test';
function setup(){
  const fx=fixture();
  async function call(path,method='GET',body,cookie,account) {
    const headers={Origin:origin,'Content-Type':'application/json'};
    if(cookie) headers.Cookie=cookie;
    if(account) headers['X-Notebook-Account']=account;
    const res=await handle(new Request(origin+'/api/'+path,{method,headers,body:body && JSON.stringify(body)}),fx.env,fx.mailer);
    return {status:res.status,data:await res.json(),cookie:res.headers.get('Set-Cookie')?.split(';')[0]};
  }
  async function signin(email) {
    const start=await call('start','POST',{email});
    assert.equal(start.status,202);
    const token=new URL(fx.mailbox.at(-1).link).hash.slice(1);
    assert.equal((await call('approval','POST',{token})).data.code,start.data.code);
    assert.equal((await call('me','GET',null,start.cookie)).data.state,'pending');
    assert.equal((await call('approve','POST',{token})).status,200);
    assert.equal((await call('me')).data.state,'signed-out');
    const me=await call('me','GET',null,start.cookie);
    assert.equal(me.data.state,'signed-in');
    return {cookie:start.cookie,account:me.data.account};
  }
  return {...fx,call,signin};
}
test('approval on another device signs in the requesting browser; logout and cancellation',async()=>{
  const {call,signin}=setup();
  const a=await signin('owner@example.test'), b=await signin('OWNER@example.test');
  assert.equal(a.account,b.account);
  assert.notEqual(a.cookie,b.cookie);
  await call('logout','POST',{},a.cookie);
  assert.equal((await call('me','GET',null,a.cookie)).data.state,'signed-out');
  assert.equal((await call('me','GET',null,b.cookie)).data.state,'signed-in');
  const pending=await call('start','POST',{email:'other@example.test'});
  await call('logout','POST',{},pending.cookie);
  assert.equal((await call('me','GET',null,pending.cookie)).data.state,'signed-out');
});
test('encrypted CRUD across two sessions, independent account, stale revision and delete',async()=>{
  const {call,signin,sqlite}=setup();
  const a=await signin('one@example.test'), b=await signin('one@example.test'), c=await signin('two@example.test');
  const keyCode=generateCode(), key=await importCode(keyCode);
  const v=(user,path,method='GET',data)=>call(path,method,data,user.cookie,user.account);
  const proof=await seal(key,[a.account,'vault'],'DuelDoc notebook v1');
  assert.equal((await v(a,'vault','POST',{proof})).status,201);
  assert.equal((await v(b,'vault','POST',{proof})).status,409);
  const id=crypto.randomUUID(), title='Example private title', body='First line\nUnicode 🤖';
  const fields=async(base,text)=>({base,title:await seal(key,[a.account,id,base+1,'title'],title),body:await seal(key,[a.account,id,base+1,'body'],text)});
  const first=await fields(0,body);
  assert.equal((await v(a,'notes/'+id,'PUT',first)).status,200);
  const record=(await v(b,'notes/'+id)).data;
  assert.equal(await open(await importCode(keyCode),[a.account,id,1,'body'],record.body),body);
  assert.equal((await v(c,'notes')).data.length,0);
  const stored=JSON.stringify(sqlite.prepare('SELECT * FROM notes').all());
  assert.ok(!stored.includes(title) && !stored.includes(body) && !stored.includes(keyCode));
  const next=await fields(1,'Newer edit');
  assert.equal((await v(a,'notes/'+id,'PUT',next)).status,200);
  assert.equal((await v(a,'notes/'+id,'PUT',next)).status,200);
  assert.equal((await v(b,'notes/'+id,'PUT',await fields(1,'Phone edit'))).status,409);
  assert.equal((await v(a,'notes/'+id,'DELETE',{base:2})).status,200);
  assert.deepEqual((await v(b,'notes')).data,[]);
});
test('pending sign-in expires; a failed mail delivery leaves no usable request',async()=>{
  const {call,sqlite,mailbox,env}=setup();
  const s=await call('start','POST',{email:'test@example.test'});
  sqlite.exec('UPDATE requests SET expires=0');
  const tok=new URL(mailbox[0].link).hash.slice(1);
  assert.equal((await call('approval','POST',{token:tok})).status,410);
  assert.equal((await call('me','GET',null,s.cookie)).data.state,'signed-out');
  const result=await handle(new Request(origin+'/api/start',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({email:'new@example.test'})}),env,async()=>new Response('',{status:503}));
  assert.equal(result.status,503);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM requests WHERE expires>0').get().n,0);
});

test('trusted-device transfer is scoped to a signed-in requester, its account, key and unexpired request',async()=>{
  const {receiver,fingerprint,envelopeFor,receive,rememberCode,recalledCode}=await import('../public/transfer.js');
  const {call,signin,mailbox,sqlite}=setup();
  const trusted=await signin('owner@example.test'), outsider=await signin('other@example.test');
  const fresh=await receiver(), pair=fresh.request;
  const keyCode=generateCode(), local=await rememberCode(trusted.account,keyCode);
  assert.equal(local.local.extractable,false);
  assert.equal(await recalledCode(trusted.account,local),keyCode);
  const start=await call('start','POST',{email:'owner@example.test',receiver:pair});
  assert.equal(start.status,202);
  const token=new URL(mailbox.at(-1).link).hash.slice(1);
  const sessionState=(await call('me','GET',null,start.cookie)).data;
  assert.equal(new URL(mailbox.at(-1).link).pathname,'/approve');
  assert.equal(sessionState.transfer,pair.id);
  assert.equal(sessionState.account,undefined);
  assert.equal(sessionState.proof,undefined);
  assert.equal((await call('me','GET',null,outsider.cookie)).data.transfer,undefined);
  const preview=(await call('approval','POST',{token},trusted.cookie)).data;
  assert.equal(preview.requester,false);
  assert.equal((await call('approval','POST',{token},start.cookie)).data.requester,true);
  assert.equal(await fingerprint(preview.pair),await fingerprint(pair));
  assert.equal((await call('approval','POST',{token},outsider.cookie)).data.pair,undefined);
  const box=await envelopeFor(pair,trusted.account,keyCode);
  const deliver=(who,value=box)=>call('pair/deliver','POST',{...pair,box:value},who.cookie,who.account);
  assert.equal((await deliver(trusted)).status,409);
  await call('approve','POST',{token});
  assert.equal((await call('me','GET',null,start.cookie)).data.transfer,pair.id);
  assert.equal((await deliver(outsider)).status,409);
  assert.equal((await deliver(trusted)).status,200);
  assert.equal((await deliver(trusted)).status,200);
  const take=()=>call('pair/self','GET',null,start.cookie,trusted.account);
  assert.equal(await receive(fresh,trusted.account,(await take()).data.box),keyCode);
  assert.equal((await call('pair/self','GET',null,trusted.cookie,trusted.account)).data.box,undefined);
  assert.ok(!JSON.stringify(sqlite.prepare('SELECT * FROM device_transfers').all()).includes(keyCode));
  sqlite.exec('UPDATE device_transfers SET expires=0');
  assert.equal((await call('me','GET',null,start.cookie)).data.transfer,undefined);
  assert.deepEqual((await take()).data,{});
  const replacement=await receiver();
  assert.equal((await call('pair/request','POST',replacement.request,start.cookie,trusted.account)).status,200);
  assert.equal((await deliver(trusted)).status,409);
  const pending=await call('pair/list','GET',null,trusted.cookie,trusted.account);
  assert.equal(pending.data[0].id,replacement.request.id);
  await call('pair/cancel','POST',{id:replacement.request.id},start.cookie,trusted.account);
  assert.deepEqual((await take()).data,{});
});

async function emailSession(f,email='first@example.test'){
  const login=await f.call('start','POST',{email,emailUnlock:true});
  assert.equal(login.status,202);
  const token=new URL(f.mailbox.at(-1).link).hash.slice(1);
  const pending=(await f.call('me','GET',null,login.cookie)).data;
  assert.equal(pending.state,'pending');
  assert.equal(pending.transfer,undefined);
  assert.equal((await f.call('approval','POST',{token})).data.code,pending.code);
  assert.equal((await f.call('approve','POST',{token})).status,200);
  assert.equal((await f.call('approve','POST',{token})).status,410);
  assert.equal((await f.call('me')).data.state,'signed-out');
  const state=(await f.call('me','GET',null,login.cookie)).data;
  assert.ok(state.freshEmail);
  return {...state,cookie:login.cookie,post:(path,v={})=>f.call('email/'+path,'POST',v,login.cookie,state.account)};
}
test('email alone opens encrypted notes in the requesting session; grant cannot be replayed',async()=>{
  const f=setup(),a=await emailSession(f),code=generateCode(),key=await importCode(code);
  const proof=await seal(key,[a.account,'vault'],'DuelDoc notebook v1');
  assert.equal((await a.post('create',{code,proof})).status,201);
  await a.post('finish');
  const id=crypto.randomUUID();
  const title=await seal(key,[a.account,id,1,'title'],'My notebook');
  const body=await seal(key,[a.account,id,1,'body'],'Original text');
  assert.equal((await f.call('notes/'+id,'PUT',{title,body,base:0},a.cookie,a.account)).status,200);
  await f.call('logout','POST',{},a.cookie);
  const b=await emailSession(f);
  assert.ok(b.emailUnlock);
  const got=await b.post('unlock');
  assert.equal(got.status,200);
  const row=(await f.call('notes/'+id,'GET',null,b.cookie,b.account)).data;
  assert.equal(await open(await importCode(got.data.code),[b.account,id,1,'body'],row.body),'Original text');
  assert.equal((await b.post('unlock')).status,403);
  assert.equal(f.sqlite.prepare('SELECT count(*) n FROM device_transfers').get().n,0);
  for(const table of ['email_keys','email_access','notes','vaults','sessions']){
    const raw=JSON.stringify(f.sqlite.prepare('SELECT * FROM '+table).all());
    assert.ok(!raw.includes(code)&&!raw.includes('Original text')&&!raw.includes(f.env.NOTEBOOK_WRAP_KEY));
  }
  assert.ok(!JSON.stringify(f.mailbox).includes(code));
});
test('legacy upgrade checks the actual key and never replaces a vault or grants access to an older session',async()=>{
  const f=setup(),a=await f.signin('first@example.test'),code=generateCode();
  const proof=await seal(await importCode(code),[a.account,'vault'],'DuelDoc notebook v1');
  const post=(path,v)=>f.call(path,'POST',v,a.cookie,a.account);
  assert.equal((await post('vault',{proof})).status,201);
  const b=await emailSession(f);
  assert.equal((await b.post('unlock')).status,409);
  assert.equal((await b.post('create',{code,proof})).status,409);
  assert.equal((await post('email/enable',{code:generateCode()})).status,400);
  assert.equal((await post('email/enable',{code})).status,200);
  assert.equal((await post('email/enable',{code})).status,409);
  assert.equal((await post('email/unlock',{})).status,403);
  assert.equal((await b.post('unlock')).data.code,code);
  assert.equal(f.sqlite.prepare('SELECT proof FROM vaults').get().proof,proof);
});
test('email unlock rejects cross-account, expired, cancelled and unauthenticated requests',async()=>{
  const f=setup(),a=await emailSession(f),b=await emailSession(f,'second@example.test');
  const code=generateCode(),proof=await seal(await importCode(code),[a.account,'vault'],'DuelDoc notebook v1');
  assert.equal((await a.post('create',{code,proof})).status,201);
  assert.equal((await b.post('unlock')).status,409);
  assert.equal((await f.call('email/unlock','POST',{},b.cookie,a.account)).status,401);
  assert.equal((await f.call('email/unlock','POST',{},null,a.account)).status,401);
  f.sqlite.exec('UPDATE email_access SET expires=0');
  assert.equal((await a.post('unlock')).status,403);
  const c=await emailSession(f);
  await f.call('logout','POST',{},c.cookie);
  assert.equal((await c.post('unlock')).status,401);
});
test('missing or changed Worker secret fails closed without resetting enrolled notebooks',async()=>{
  const f=setup(),a=await emailSession(f),code=generateCode();
  const proof=await seal(await importCode(code),[a.account,'vault'],'DuelDoc notebook v1');
  const original=f.env.NOTEBOOK_WRAP_KEY;
  delete f.env.NOTEBOOK_WRAP_KEY;
  assert.equal((await a.post('create',{code,proof})).status,503);
  assert.equal(f.sqlite.prepare('SELECT count(*) n FROM vaults').get().n,0);
  f.env.NOTEBOOK_WRAP_KEY=original;
  assert.equal((await a.post('create',{code,proof})).status,201);
  const b=await emailSession(f);
  f.env.NOTEBOOK_WRAP_KEY='10'.repeat(32);
  assert.equal((await b.post('unlock')).status,503);
  f.env.NOTEBOOK_WRAP_KEY=original;
  assert.equal((await b.post('unlock')).data.code,code);
});
