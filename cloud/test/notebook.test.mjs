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
