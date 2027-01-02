import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './fixture.mjs';
import {handle} from '../worker.mjs';
const origin='https://example.test',id=()=>crypto.randomUUID();
async function setup(){
  const {env,sqlite}=fixture();
  const run=(sql,...args)=>sqlite.prepare(sql).run(...args);
  const owner=id(),member=id(),other=id(),note=id(),room=id();
  for(const account of [owner,member,other]){
    run("INSERT INTO vaults VALUES (?,'vault')",account);
    run("INSERT INTO email_keys VALUES (?,'wrapped')",account);
    run("INSERT INTO share_profiles(account,handle) VALUES (?,?)",account,id());
  }
  run("INSERT INTO notes(account,id,rev,title,body,updated) VALUES (?,?,2,'t','b',1)",owner,note);
  run("INSERT INTO share_rooms(id,owner,rev,epoch,serial,title,body,updated) VALUES (?,?,2,1,1,'t','b',1)",room,owner);
  for(const account of [owner,member])run(`INSERT INTO share_members(room,account,badge,role,box,since)
    VALUES (?,?,?,?,'box',1)`,room,account,id(),account===owner?'owner':'view');
  async function client(account){
    const token=Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url'),tab=id();
    const device=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))).toString('base64url');
    run('INSERT INTO sessions VALUES (?,?,?)',device,account,Math.floor(Date.now()/1000)+300);
    return async(input={},status=200,as=account,from=origin)=>{
      const response=await handle(new Request(origin+'/api/editor',{method:'POST',headers:{
        Origin:from,'X-Notebook-Account':as,'Content-Type':'application/json',Cookie:'__Host-dueldoc='+token
      },body:JSON.stringify({op:'pulse',tab,...input})}),env);
      assert.equal(response.status,status);
      assert.equal(response.headers.get('Cache-Control'),'no-store');
      return response.json();
    };
  }
  const pulse=(which=note)=>({active:{id:which,shared:which===room,rev:2,caret:9,editing:true}});
  return {run,owner,member,note,room,pulse,a:await client(owner),b:await client(owner),c:await client(member),d:await client(other)};
}
test('editor preferences follow the account, patch fields independently and enforce session and origin',async()=>{
  const {a,b,c,member,owner}=await setup();
  assert.deepEqual((await b({op:'profile'})).prefs,{sync:true,tabs:false,presence:true,cursors:true});
  await a({op:'prefs',patch:{sync:false}});
  await b({op:'prefs',patch:{tabs:true}});
  assert.deepEqual((await a({op:'profile'})).prefs,{sync:false,tabs:true,presence:true,cursors:true});
  assert.equal((await c()).prefs.sync,true);
  await a({op:'prefs',patch:{sync:'false'}},400);
  await a({op:'prefs',patch:{name:'private'}},400);
  await a({},401,member);
  await a({},403,owner,'https://wrong.test');
});
test('private activity is isolated, short-lived, revision aware and scoped to the exact browser tab',async()=>{
  const {a,b,c,run,pulse,note}=await setup();
  await a(pulse());
  assert.equal((await a()).peers.length,0);
  assert.equal((await a({tab:id()})).peers.length,1);
  const result=(await b()).peers;
  assert.equal(result.length,1);
  assert.deepEqual(result[0],{id:note,shared:0,self:1,rev:2,caret:9,editing:1,ttl:result[0].ttl});
  assert.ok(result[0].ttl<=40&&result[0].ttl>0);
  assert.deepEqual((await c(pulse())).peers,[]);
  run('UPDATE notes SET rev=3');
  assert.equal((await b()).peers[0].caret,null);
  await a({op:'leave'});
  assert.deepEqual((await b()).peers,[]);
  await a(pulse());run('UPDATE editor_activity SET expires=0');
  assert.deepEqual((await b()).peers,[]);
  await a(pulse());run('DELETE FROM sessions WHERE device_hash IN (SELECT device_hash FROM editor_activity)');
  assert.deepEqual((await b()).peers,[]);
});
test('shared signals require both current memberships and viewers cannot claim editing',async()=>{
  const {a,c,d,run,pulse,room,member}=await setup();
  await a(pulse(room));
  const seen=(await c(pulse(room))).peers;
  assert.equal(seen.length,1);assert.equal(seen[0].self,0);
  assert.equal((await a()).peers[0].editing,0);
  assert.deepEqual((await d(pulse(room))).peers,[]);
  run('DELETE FROM share_members WHERE account=?',member);
  assert.deepEqual((await c()).peers,[]);
  assert.deepEqual((await a()).peers,[]);
});
test('cursor opt-out strips offsets immediately and disabling activity clears every device',async()=>{
  const {a,b,c,pulse,room}=await setup();
  await a(pulse(room));
  await b({op:'prefs',patch:{cursors:false}});
  assert.equal((await c()).peers[0].caret,null);
  await a(pulse(room));
  assert.equal((await c()).peers[0].caret,null);
  await b({op:'prefs',patch:{presence:false}});
  await a(pulse(room));
  assert.deepEqual((await c()).peers,[]);
  await c({active:{...pulse(room).active,caret:-1}},400);
  await c({tab:'invalid'},400);
});
