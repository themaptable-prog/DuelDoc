import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {authorize,verifiedGrant} from '../authorize-gmail.mjs';
import {sendApproval,SENDER,SEND_SCOPE,TOKEN_URL} from '../gmail.mjs';
const client={client_id:'desktop-fixture',client_secret:'fixture'};
const tokens={access_token:'test-access',refresh_token:'test-refresh',scope:'openid email '+SEND_SCOPE};
test('sender consent uses the loopback browser callback and verifies the Google mailbox',async()=>{
  let auth,callback;
  const grant=await authorize(client,{
    display:()=>{},
    launch(url){
      auth=new URL(url).searchParams;
      const reply=new URL(auth.get('redirect_uri'));
      assert.equal(reply.hostname,'127.0.0.1');
      assert.equal(auth.get('login_hint'),SENDER);
      assert.equal(auth.get('access_type'),'offline');
      reply.search=new URLSearchParams({state:auth.get('state'),code:'test-code'});
      callback=fetch(reply).then(r=>r.text());
    },
    async request(url,init){
      if(url===TOKEN_URL){
        assert.equal(init.body.get('code'),'test-code');
        assert.equal(init.body.get('redirect_uri'),auth.get('redirect_uri'));
        assert.equal(createHash('sha256').update(init.body.get('code_verifier')).digest('base64url'),auth.get('code_challenge'));
        return Response.json(tokens);
      }
      assert.equal(url,'https://openidconnect.googleapis.com/v1/userinfo');
      assert.equal(init.headers.Authorization,'Bearer test-access');
      return Response.json({email:SENDER,email_verified:true});
    }
  });
  await callback;
  assert.deepEqual(grant,{...client,sender:SENDER,refresh_token:'test-refresh'});
});
test('another mailbox, unverified identity and missing send permission cannot configure the sender',async()=>{
  for(const profile of [{email:'other@example.test',email_verified:true},{email:SENDER,email_verified:false}])
    await assert.rejects(verifiedGrant(client,tokens,async()=>Response.json(profile)),/No Cloudflare secret was changed/);
  await assert.rejects(verifiedGrant(client,{...tokens,scope:'openid email'}),/offline Gmail sending access/);
});
test('Gmail accepts the SMTP-format message carrying the cross-device approval URL in the simulated send',async()=>{
  const requests=[];
  const link='https://notebook.example.test/approve.html#test';
  const secret=JSON.stringify({...client,sender:SENDER,refresh_token:'test-refresh'});
  await sendApproval(secret,'recipient@example.test',link,async(url,options)=>{
    requests.push(url);
    if(url===TOKEN_URL){
      assert.equal(options.body.get('grant_type'),'refresh_token');
      assert.equal(options.body.get('refresh_token'),'test-refresh');
      return Response.json({access_token:'test-access'});
    }
    assert.equal(options.headers.Authorization,'Bearer test-access');
    const msg=Buffer.from(JSON.parse(options.body).raw,'base64url').toString();
    assert.ok(msg.startsWith('From: DuelDoc <'+SENDER+'>\r\nTo: <recipient@example.test>\r\n'));
    assert.ok(msg.endsWith(link+'\r\n'));
    return Response.json({id:'fixture'});
  });
  assert.deepEqual(requests,[TOKEN_URL,'https://gmail.googleapis.com/gmail/v1/users/me/messages/send']);
  await assert.rejects(sendApproval(secret,'recipient@example.test',link,async url=>
    url===TOKEN_URL?Response.json({access_token:'fixture'}):new Response(null,{status:429})),/could not send/);
});

test('delivery reference distinguishes expired authorization and a disabled API, without provider details',async()=>{
  const secret=JSON.stringify({...client,sender:SENDER,refresh_token:'test-refresh'});
  const send=request=>sendApproval(secret,'recipient@example.test','https://example.test/approve',request);
  await assert.rejects(send(async()=>Response.json({error:'invalid_grant',error_description:'private upstream data'},{status:400})),
    {message:'Gmail could not send the message. Reference: TOKEN-400-GRANT-REJECTED'});
  await assert.rejects(send(async url=>url===TOKEN_URL?Response.json({access_token:'fixture'}):
    Response.json({error:{details:[{reason:'SERVICE_DISABLED'}],message:'private upstream data'}},{status:403})),
    {message:'Gmail could not send the message. Reference: SEND-403-API-DISABLED'});
  await assert.rejects(send(async()=>{throw Error('private upstream data');}),
    {message:'Gmail could not send the message. Reference: TOKEN-CONNECTION'});
});
