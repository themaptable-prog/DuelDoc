// Desktop-only setup. The deployed Worker does not import this module.
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createHash,randomBytes} from 'node:crypto';
import {execFile,spawn} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {SENDER,SEND_SCOPE,TOKEN_URL} from './gmail.mjs';

const userInfo = 'https://openidconnect.googleapis.com/v1/userinfo';
export async function verifiedGrant(client, tokens, request = fetch) {
  if (!tokens.access_token || !tokens.refresh_token || !(tokens.scope || '').split(' ').includes(SEND_SCOPE))
    throw new Error('Google did not grant offline Gmail sending access. Run setup again and grant Send email.');
  const result = await request(userInfo, {headers:{Authorization:'Bearer '+tokens.access_token},
    redirect:'error',signal:AbortSignal.timeout(15000)});
  if (!result.ok) throw new Error('Google could not confirm the mailbox. Restart setup.');
  const profile = await result.json();
  if (profile.email_verified !== true || profile.email?.toLowerCase() !== SENDER)
    throw new Error('Select '+SENDER+' during consent. No Cloudflare secret was changed.');
  return {sender:SENDER,client_id:client.client_id,client_secret:client.client_secret,refresh_token:tokens.refresh_token};
}

function openBrowser(url) {
  // Keep the URL out of shell command syntax on Windows.
  const callback = err => {if (err) console.log('Open the link above in a browser on this computer.');};
  if (process.platform === 'win32') {
    execFile('powershell.exe',['-NoProfile','-NonInteractive','-Command','Start-Process $env:DUELDOC_CONSENT_URL'],
      {env:{...process.env,DUELDOC_CONSENT_URL:url}},callback);
  } else execFile(process.platform === 'darwin' ? 'open' : 'xdg-open',[url],callback);
}

export async function authorize(client, {launch=openBrowser, request=fetch, display=console.log}={}) {
  const state=randomBytes(32).toString('base64url');
  const verifier=randomBytes(48).toString('base64url');
  const challenge=createHash('sha256').update(verifier).digest('base64url');
  let onCode,onFailure;
  const result=new Promise((resolve,reject)=>{onCode=resolve;onFailure=reject;});
  const server=createServer((req,res)=>{
    const cb=new URL(req.url,'http://127.0.0.1');
    const reply=(status,msg)=>{res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'});res.end(msg);};
    if(req.method!=='GET' || cb.pathname!=='/'){reply(404,'Page not found.');return;}
    if(cb.searchParams.get('state')!==state){reply(400,'This request did not match the current setup.');return;}
    if(cb.searchParams.has('error') || !cb.searchParams.get('code')){
      reply(400,'Authorization was not completed. Return to the terminal.');
      onFailure(new Error('Google authorization was cancelled or denied.'));return;
    }
    reply(200,'Google replied. Return to the terminal to see whether the mailbox was connected.');
    onCode(cb.searchParams.get('code'));
  });
  await new Promise((resolve,reject)=>{
    server.once('error',reject);server.listen(0,'127.0.0.1',resolve);
  });
  const redirect='http://127.0.0.1:'+server.address().port+'/';
  const timeout=setTimeout(()=>onFailure(new Error('Authorization timed out. Run setup again.')),600000);
  try {
    const url=new URL('https://accounts.google.com/o/oauth2/v2/auth');
    url.search=new URLSearchParams({client_id:client.client_id,redirect_uri:redirect,response_type:'code',
      access_type:'offline',prompt:'select_account consent',scope:'openid email '+SEND_SCOPE,
      login_hint:SENDER,state,code_challenge:challenge,code_challenge_method:'S256'}).toString();
    display('Authorize '+SENDER+' in the browser on this computer.\n'+url.href);
    launch(url.href);
    const code=await result;
    const exchange=await request(TOKEN_URL,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
      body:new URLSearchParams({client_id:client.client_id,client_secret:client.client_secret,code,
        code_verifier:verifier,redirect_uri:redirect,grant_type:'authorization_code'})});
    if(!exchange.ok) throw new Error('Google declined the authorization exchange. Check that the client is a Desktop app and retry.');
    return await verifiedGrant(client,await exchange.json(),request);
  } finally {clearTimeout(timeout);server.close();server.closeAllConnections();}
}

async function upload(grant) {
  // Only these fixed arguments reach the Windows command interpreter. Secrets travel on stdin.
  const args=['--yes','wrangler@4','secret','put','GMAIL_SENDER_OAUTH','--name','dueldoc-notebook'];
  const win=process.platform==='win32';
  const child=spawn(win?'cmd.exe':'npx',win?['/d','/c','npx '+args.join(' ')]:args,{
    cwd:fileURLToPath(new URL('.',import.meta.url)),stdio:['pipe','inherit','inherit']
  });
  await new Promise((resolve,reject)=>{
    child.once('error',reject);
    child.stdin.once('error',reject);
    child.once('close',code=>code===0?resolve():reject(new Error('Wrangler could not store the grant. Check your Cloudflare login and run setup again.')));
    child.stdin.end(JSON.stringify(grant));
  });
}
async function main() {
  const path=process.argv[2];
  if(!path) throw new Error('Supply the path to your downloaded Google Desktop OAuth client JSON.');
  const config=JSON.parse((await readFile(path,'utf8')).replace(/^\uFEFF/,''));
  const client=config.installed;
  if(!client?.client_id || !client.client_secret) throw new Error('Choose a Desktop app client JSON from Google Auth Platform.');
  const grant=await authorize(client);
  await upload(grant);
  console.log('Gmail sender verified and stored for dueldoc-notebook. Now run npx --yes wrangler@4 deploy.');
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href)
  main().catch(e=>{console.error(e instanceof SyntaxError?'Invalid JSON. Download the Desktop app credentials again.':e.message);process.exitCode=1;});
