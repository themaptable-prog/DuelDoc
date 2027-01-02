import {editorApi} from './editor-api.mjs';
import {products,productTick} from './products.mjs';
import {sharing} from './sharing.mjs';
import {importCode,seal,open} from './public/keys.js';
import {sendApproval,MailFailure} from './gmail.mjs';
const release = '2027.01.02.1';
const cookieName = '__Host-dueldoc';
const encoder = new TextEncoder();
const emailPattern = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]+$/;
const opaque = /^[A-Za-z0-9_-]{43}$/;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const json = (value, status = 200, headers = {}) => Response.json(value, {status, headers});
const fail = (status, message) => { throw new HttpError(status, message); };
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function base64(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
const random = () => base64(crypto.getRandomValues(new Uint8Array(32)));
const digest = async value => base64(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
function cookie(value, age) {
  return cookieName + '=' + value + '; Max-Age=' + age + '; Path=/; Secure; HttpOnly; SameSite=Lax';
}
const sessionLife = 30 * 86400;
async function readJSON(req, limit) {
  if (!req.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) fail(415, 'Send JSON.');
  if (Number(req.headers.get('Content-Length')) > limit) fail(413,'Too large.');
  const reader = req.body?.getReader();
  if (!reader) fail(400,'Missing body.');
  const decoder = new TextDecoder();
  let size = 0, text = '';
  for (;;) {
    const {value, done} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { await reader.cancel(); fail(413,'Too large.'); }
    text += decoder.decode(value, {stream:true});
  }
  try {
    const input = JSON.parse(text + decoder.decode());
    if (input && typeof input === 'object' && !Array.isArray(input)) return input;
  } catch {}
  fail(400,'Invalid JSON.');
}
// Opaque AES-GCM envelopes contain a 96-bit IV and ciphertext with a 128-bit tag.
function envelope(value, maxChars) {
  return typeof value === 'string' && value.length <= maxChars &&
    /^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22,}$/.test(value);
}
function stmt(db, sql, ...args) { return db.prepare(sql).bind(...args); }
function validateReceiver(input) {
  if (!input || typeof input.pub !== 'string' || !/^[A-Za-z0-9_-]{563}$/.test(input.pub) ||
      typeof input.id !== 'string' || !uuid.test(input.id)) fail(400,'Invalid device request.');
}
function transferStatement(db, device, account, pair, now) {
  return stmt(db,`INSERT INTO device_transfers(device_hash,account,id,pub,expires) VALUES (?,?,?,?,?)
    ON CONFLICT(device_hash) DO UPDATE SET account=excluded.account,id=excluded.id,pub=excluded.pub,box=NULL,expires=excluded.expires`,
    device,account,pair.id,pair.pub,now+600);
}
async function transferApi(path, method, req, db, device, account, now) {
  if (path==='self' && method==='GET') {
    const row=await stmt(db,'SELECT id,box,expires FROM device_transfers WHERE device_hash=? AND account=? AND expires>?',device,account,now).first();
    return json(row || {});
  }
  if (path==='list' && method==='GET') {
    const rows=await stmt(db,`SELECT t.id,t.pub,t.expires FROM device_transfers t JOIN sessions s ON s.device_hash=t.device_hash AND s.account=t.account
      WHERE t.account=? AND t.device_hash<>? AND t.expires>? AND s.expires>? AND t.box IS NULL ORDER BY t.expires DESC LIMIT 8`,account,device,now,now).all();
    return json(rows.results);
  }
  if(method!=='POST') fail(405,'Unsupported method.');
  const input=await readJSON(req,2200);
  if(path==='request') {
    validateReceiver(input);
    await transferStatement(db,device,account,input,now).run();
    return json({id:input.id,expires:now+600});
  }
  if(!uuid.test(input.id || '')) fail(400,'Invalid device request.');
  if(path==='cancel') {
    await stmt(db,'DELETE FROM device_transfers WHERE device_hash=? AND account=? AND id=?',device,account,input.id).run();
    return json({});
  }
  if(path==='deliver') {
    if(typeof input.box!=='string' || !/^[A-Za-z0-9_-]{512}$/.test(input.box)) fail(400,'Invalid device envelope.');
    const result=await stmt(db,`UPDATE device_transfers SET box=? WHERE account=? AND device_hash<>? AND id=? AND pub=? AND expires>? AND (box IS NULL OR box=?)
      AND EXISTS(SELECT 1 FROM sessions s WHERE s.device_hash=device_transfers.device_hash AND s.account=device_transfers.account AND s.expires>?)`,
      input.box,account,device,input.id,input.pub,now,input.box,now).run();
    if(!result.meta.changes) fail(409,'This request expired, changed, or was already approved. Refresh the device list.');
    return json({});
  }
  fail(404,'Page not found.');
}
// The KEK lives only in a separate Worker secret. No account identifier, cookie
// or email token is key material. Bind each envelope to the immutable vault proof.
async function wrappingKey(env){
  if(!/^[0-9a-f]{64}$/i.test(env.NOTEBOOK_WRAP_KEY || ''))
    fail(503,'Email unlock needs the original Worker wrapping secret. Use recovery options.');
  return importCode(env.NOTEBOOK_WRAP_KEY);
}
async function verifyKey(account,proof,code){
  try {
    if(typeof code==='string' && await open(await importCode(code),[account,'vault'],proof)==='DuelDoc notebook v1')return;
  } catch {}
  fail(400,'This key does not match the existing notebook.');
}
async function wrap(env,account,proof,code){
  await verifyKey(account,proof,code);
  return seal(await wrappingKey(env),[account,'email-unlock',proof],code);
}
async function emailApi(path,req,env,device,account,now){
  if(req.method!=='POST')fail(405,'Use the notebook sign-in form.');
  const db=env.DB;
  const input=await readJSON(req,800);
  const progress=await stmt(db,'SELECT owner_hash,stage,expires FROM login_progress WHERE device_hash=?',device).first();
  if(path==='lock'){
    await db.batch([stmt(db,'DELETE FROM email_access WHERE device_hash=?',device),
      stmt(db,'DELETE FROM login_progress WHERE device_hash=?',device)]);
    return json({});
  }
  if(progress && path!=='enable' && progress.stage!=='ready' &&
      (!uuid.test(input.client||'') || await digest(input.client)!==progress.owner_hash))
    fail(403,'Finish in the original requesting tab, or start a new sign-in here.');
  if(path==='finish'){
    await db.batch([stmt(db,'DELETE FROM email_access WHERE device_hash=? AND account=?',device,account),
      stmt(db,"UPDATE login_progress SET stage='ready' WHERE device_hash=? AND expires>?",device,now)]);
    return json({});
  }
  const current=await stmt(db,`SELECT v.proof,k.wrapped FROM vaults v
    LEFT JOIN email_keys k ON k.account=v.account WHERE v.account=?`,account).first();
  if(path==='enable'){
    if(!current)fail(404,'Open your existing notebook first.');
    // Explicit opt-in by a holder of the current key. Never overwrite a stored key.
    const wrapped=await wrap(env,account,current.proof,input.code);
    const saved=await stmt(db,'INSERT OR IGNORE INTO email_keys(account,wrapped) VALUES (?,?)',account,wrapped).run();
    if(!saved.meta.changes)fail(409,'Email unlock is already set up. Reopen your account.');
    return json({enabled:true});
  }
  const grant=await stmt(db,`SELECT 1 AS ok FROM email_access WHERE device_hash=? AND account=?
    AND approved=1 AND expires>?`,device,account,now).first();
  if(!grant)fail(403,'Request a fresh email link to unlock this browser.');
  if(path==='create'){
    if(current)fail(409,'A notebook already exists. Reopen it instead.');
    if(!envelope(input.proof,300))fail(400,'Invalid notebook proof.');
    const wrapped=await wrap(env,account,input.proof,input.code);
    // Both writes succeed or neither. Never create a proof without a usable envelope.
    await db.batch([
      stmt(db,'INSERT INTO vaults(account,proof) VALUES (?,?)',account,input.proof),
      stmt(db,'INSERT INTO email_keys(account,wrapped) VALUES (?,?)',account,wrapped)]);
    return json({enabled:true},201);
  }
  if(path!=='unlock')fail(404,'Page not found.');
  if(!current?.wrapped)fail(409,'Enable email unlock from your original notebook first.');
  const key=await wrappingKey(env);
  let code;
  try{
    code=await open(key,[account,'email-unlock',current.proof],current.wrapped);
    await verifyKey(account,current.proof,code);
  }catch{fail(503,'Unable to verify the saved key. Use recovery options. Your original notebook is unchanged.');}
  // A tab-bound client can retry a dropped response until acknowledgement.
  // Old clients keep their original single-use behaviour.
  const used=progress ? await stmt(db,`UPDATE login_progress SET attempts=attempts+1,
      stage='opening',retry_until=COALESCE(retry_until,?)
      WHERE device_hash=? AND owner_hash=? AND expires>? AND (retry_until IS NULL OR retry_until>?) AND attempts<4
      AND stage IN ('approved','opening') AND EXISTS
        (SELECT 1 FROM email_access WHERE device_hash=? AND account=? AND approved=1 AND expires>?)`,
      now+120,device,progress.owner_hash,now,now,device,account,now).run() : await stmt(db,'DELETE FROM email_access WHERE device_hash=? AND account=? AND approved=1 AND expires>?',device,account,now).run();
  if(!used.meta.changes)fail(403,'This browser already used that approval. Request another email.');
  return json({code});
}
async function start(req, env, now, origin, mailer, previous) {
  const {email: input, receiver, emailUnlock, client, replace} = await readJSON(req, 2200);
  if(receiver) validateReceiver(receiver);
  if(client!==undefined && (!uuid.test(client)||emailUnlock!==true))fail(400,'Invalid sign-in request.');
  if(previous && client && replace!==true){
    const live=await stmt(env.DB,'SELECT device_hash FROM requests WHERE device_hash=? AND expires>?',previous,now).first();
    if(live)fail(409,'An email is already on its way. Return to the requesting tab or cancel that request first.');
  }
  const email = typeof input === 'string' ? input.trim().toLowerCase() : '';
  if (email.length > 254 || /[\x00-\x1f\x7f]/.test(email) || !emailPattern.test(email)) fail(400,'Enter a valid email address.');
  if (!env.IDENTITY_SECRET || !env.GMAIL_SENDER_OAUTH) fail(503,'The account service needs email setup.');
  const key = await crypto.subtle.importKey('raw', encoder.encode(env.IDENTITY_SECRET), {name:'HMAC',hash:'SHA-256'},false,['sign']);
  const tag = async value => base64(await crypto.subtle.sign('HMAC', key, encoder.encode(value)));
  const account = await tag('email:' + email);
  const ip = await tag('ip:' + (req.headers.get('CF-Connecting-IP') || 'local'));
  // Reserve rate-limit slots atomically. All counters expire, including failed deliveries.
  for (const [name, seconds, max] of [['ip:'+ip,3600,12],['email:'+account,900,3],['mail',86400,95]]) {
    const end = (Math.floor(now/seconds)+1)*seconds;
    const r = await stmt(env.DB,`INSERT INTO limits VALUES (?,1,?)
      ON CONFLICT(bucket) DO UPDATE SET count=count+1 WHERE count < ?`,name+':'+end,end,max).run();
    if (!r.meta.changes) fail(429,'Too many sign-in requests. Try again later.');
  }
  const device = random(), approval = random();
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6,'0');
  const deviceHash = await digest(device);
  const inserts=[stmt(env.DB,'INSERT INTO requests VALUES (?,?,?,?,?)',deviceHash,await digest(approval),account,code,now+600)];
  if(emailUnlock===true) inserts.push(stmt(env.DB,
    'INSERT INTO email_access(device_hash,account,expires) VALUES (?,?,?)',deviceHash,account,now+600));
  const ticket=crypto.randomUUID();
  if(client)inserts.push(stmt(env.DB,`INSERT INTO login_progress
    (device_hash,approval_hash,owner_hash,ticket,stage,expires) VALUES (?,?,?,?,'pending',?)`,
    deviceHash,await digest(approval),await digest(client),ticket,now+600));
  if(receiver) inserts.push(transferStatement(env.DB,deviceHash,account,receiver,now));
  await env.DB.batch(inserts);
  const link = origin + '/approve#' + approval;
  try {
    await sendApproval(env.GMAIL_SENDER_OAUTH,email,link,mailer);
  } catch (error) {
    await env.DB.batch(['requests','device_transfers','email_access','login_progress'].map(t=>stmt(env.DB,'DELETE FROM '+t+' WHERE device_hash=?',deviceHash)));
    fail(503, error instanceof MailFailure ? error.message : 'Gmail could not send the message. Reference: MAIL-INTERNAL');
  }
  // Retire the previous browser request only after the replacement mail was sent.
  if(previous)await env.DB.batch([
    stmt(env.DB,"UPDATE login_progress SET stage='replaced' WHERE device_hash=? AND stage!='ready'",previous),
    ...['requests','email_access','device_transfers'].map(t=>stmt(env.DB,'DELETE FROM '+t+' WHERE device_hash=?',previous))]);
  return json({state:'pending',code,expires:now+600,...(client?{ticket}:{})},202,{'Set-Cookie':cookie(device,sessionLife)});
}
async function api(req, env, url, mailer) {
  const path = url.pathname, method = req.method, db = env.DB;
  const now = Math.floor(Date.now()/1000);
  if(method==='GET' && path==='/api/version') return json({release,emailUnlockConfigured:/^[0-9a-f]{64}$/i.test(env.NOTEBOOK_WRAP_KEY || '')});
  if (method !== 'GET' && req.headers.get('Origin') !== url.origin) fail(403,'Open the notebook to continue.');
  const token = (req.headers.get('Cookie') || '').split(/;\s*/).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  const device = opaque.test(token || '') ? await digest(token) : null;
  if(method==='POST' && path==='/api/start')return start(req,env,now,url.origin,mailer,device);
  if(method==='POST' && path==='/api/progress'){
    const {token}=await readJSON(req,1024);
    if(!opaque.test(token||''))fail(400,'Invalid link.');
    const state=await stmt(db,`SELECT CASE WHEN p.stage='approved' AND v.account IS NOT NULL AND k.account IS NULL THEN 'legacy' ELSE p.stage END AS stage
      FROM login_progress p LEFT JOIN sessions s ON s.device_hash=p.device_hash
      LEFT JOIN vaults v ON v.account=s.account LEFT JOIN email_keys k ON k.account=s.account
      WHERE p.approval_hash=? AND p.expires>?`,await digest(token),now).first();
    return json({stage:state?.stage || 'expired'});
  }
  if (method === 'POST' && (path === '/api/approval' || path === '/api/approve')) {
    const {token} = await readJSON(req,1024);
    if (!opaque.test(token || '')) fail(400,'Invalid link.');
    const hash = await digest(token);
    if (path === '/api/approval') {
      const row = await stmt(db,'SELECT code,device_hash,account FROM requests WHERE approval_hash=? AND expires>?',hash,now).first();
      if (!row) fail(410,'This link was replaced, used or expired. Check the newest email and match its code.');
      const trusted=device && await stmt(db,'SELECT 1 AS ok FROM sessions WHERE device_hash=? AND account=? AND expires>?',device,row.account,now).first();
      const pair=trusted && await stmt(db,'SELECT id,pub FROM device_transfers WHERE device_hash=? AND account=? AND expires>?',row.device_hash,row.account,now).first();
      return json({code:row.code,requester:device===row.device_hash,...(pair?{pair,account:row.account}:{})});
    }
    const [result] = await db.batch([
      stmt(db,'INSERT INTO sessions SELECT device_hash,account,? FROM requests WHERE approval_hash=? AND expires>?',now+sessionLife,hash,now),
      stmt(db,`UPDATE email_access SET approved=1,expires=?
        WHERE device_hash=(SELECT device_hash FROM requests WHERE approval_hash=? AND expires>?) AND expires>?`,
        now+600,hash,now,now),
      stmt(db,`UPDATE login_progress SET stage='approved',expires=?
        WHERE approval_hash=? AND stage='pending' AND EXISTS(SELECT 1 FROM requests WHERE approval_hash=? AND expires>?)`,
        now+600,hash,hash,now),
      stmt(db,'DELETE FROM requests WHERE approval_hash=?',hash)]);
    if (!result.meta.changes) fail(410,'This sign-in link has expired or was already used.');
    return json({approved:true});
  }
  if (method === 'POST' && path === '/api/logout') {
    if (device) await db.batch(['sessions','requests','device_transfers','email_access','login_progress'].map(table=>stmt(db,'DELETE FROM '+table+' WHERE device_hash=?',device)));
    return json({},200,{'Set-Cookie':cookie('',0)});
  }
  if (method === 'GET' && path === '/api/me') {
    // Read the session and pending request in one snapshot. Approval moves a row
    // between these tables and must never look like a temporary sign-out.
    const row=device && await stmt(db,`SELECT s.account,v.proof,r.code,r.expires,t.id AS transfer,
      k.account AS enrolled,g.approved AS fresh,p.ticket,p.stage,p.attempts,p.retry_until,p.expires AS progressExpiry
      FROM (SELECT ? AS device_hash) d
      LEFT JOIN login_progress p ON p.device_hash=d.device_hash
      LEFT JOIN sessions s ON s.device_hash=d.device_hash AND s.expires>?
      LEFT JOIN vaults v ON v.account=s.account
      LEFT JOIN email_keys k ON k.account=s.account
      LEFT JOIN email_access g ON g.device_hash=d.device_hash AND g.account=s.account AND g.approved=1 AND g.expires>?
      LEFT JOIN requests r ON r.device_hash=d.device_hash AND r.expires>?
      LEFT JOIN device_transfers t ON t.device_hash=d.device_hash AND t.expires>?
        AND t.account=COALESCE(s.account,r.account)`,device,now,now,now,now).first();
    const transfer={...(row?.transfer?{transfer:row.transfer}:{}),...(row?.ticket?{ticket:row.ticket}:{})};
    const allowed=!!row?.fresh && (!row.ticket || (row.progressExpiry>now && row.attempts<4 && (!row.retry_until||row.retry_until>now) && ['approved','opening'].includes(row.stage)));
    if(row?.account) return json({state:'signed-in',account:row.account,editorOrigin:env.EDITOR_ORIGIN,proof:row.proof,emailUnlock:!!row.enrolled,freshEmail:allowed,...(row.stage==='ready'?{ready:true}:{}),...transfer});
    if(row?.code) return json({state:'pending',code:row.code,expires:row.expires,...transfer});
    return json({state:'signed-out'});
  }
  const session = device && await stmt(db,'SELECT account FROM sessions WHERE device_hash=? AND expires>?',device,now).first();
  if (!session) fail(401,'Sign in again to access your notebook.');
  const account = session.account;
  if (req.headers.get('X-Notebook-Account') !== account) fail(401,'This browser changed accounts. Reopen the notebook.');
  if(path==='/api/editor'&&method==='POST')return json(await editorApi(await readJSON(req,4096),{db,account,device,now,stmt,fail,uuid}));
  if(path==='/api/products'&&method==='POST')return json(await products(await readJSON(req,64000),{env,account,now,fail,uuid,digest}));
  const share=(action,input)=>sharing(action,input,{db,me:account,now,device,fail,stmt,digest,random,wrappingKey,env,uuid,envelope,sessionLife});
  if(method==='POST' && path.startsWith('/api/share/')){
    const action=path.slice(11);
    if(!/^[a-z]{3,12}$/.test(action)||action==='list')fail(404,'Unknown sharing action.');
    const payload=await readJSON(req,action==='save'?500000:3000);
    return json(await share(action,payload));
  }
  if (path.startsWith('/api/email/')) return emailApi(path.slice(11),req,env,device,account,now);
  if (path.startsWith('/api/pair/')) return transferApi(path.slice(10),method,req,db,device,account,now);
  if (path === '/api/vault' && method === 'POST') {
    const {proof} = await readJSON(req,500);
    if (!envelope(proof,300)) fail(400,'Invalid notebook.');
    const r = await stmt(db,'INSERT OR IGNORE INTO vaults VALUES (?,?)',account,proof).run();
    if (!r.meta.changes) fail(409,'A notebook already exists. Unlock it using its original key.');
    return json({},201);
  }
  if (path === '/api/notes' && method === 'GET') {
    const rows = await stmt(db,'SELECT id,rev,title,updated FROM notes WHERE account=? ORDER BY updated DESC,id',account).all();
    if(url.searchParams.get('shared')==='1'){
      const shared=await share('list',{});
      const active=new Set(shared.map(n=>n.id));
      return json([...rows.results.filter(n=>!active.has(n.id)),...shared.map(n=>({...n,shared:true}))]);
    }
    return json(rows.results);
  }
  const id = path.slice('/api/notes/'.length);
  if (!path.startsWith('/api/notes/') || !uuid.test(id)) fail(404,'Page not found.');
  if (method === 'GET') {
    const row = await stmt(db,'SELECT id,rev,title,body,links FROM notes WHERE account=? AND id=?',account,id).first();
    if (!row) fail(404,'This note has been deleted.');
    return json(row);
  }
  const {base,title,body,links} = await readJSON(req,500000);
  if(links!=null && !envelope(links,140000))fail(400,'Reply links are too large or invalid.');
  if (!Number.isSafeInteger(base) || base<0 || base>=2147483647) fail(400,'Invalid revision.');
  let result;
  if (method === 'PUT') {
    if (!envelope(title,1024) || !envelope(body,350000)) fail(400,'Invalid encrypted note or note too large.');
    if (base===0) {
      result = await stmt(db,`INSERT OR IGNORE INTO notes(account,id,rev,title,body,updated,links) SELECT ?,?,1,?,?,?,?
        WHERE EXISTS (SELECT 1 FROM vaults WHERE account=?) AND
        (SELECT count(*) FROM notes WHERE account=?) < 256 AND NOT EXISTS(SELECT 1 FROM share_rooms WHERE id=?)`,account,id,title,body,now,links??null,account,account,id).run();
    } else {
      result = await stmt(db,'UPDATE notes SET rev=rev+1,title=?,body=?,updated=?,links=? WHERE account=? AND id=? AND rev=? AND (links IS NULL OR ?=1)',title,body,now,links??null,account,id,base,links===undefined?0:1).run();
    }
  } else if (method === 'DELETE') {
    result = await stmt(db,'DELETE FROM notes WHERE account=? AND id=? AND rev=?',account,id,base).run();
  } else fail(405,'Unsupported method.');
  if (!result.meta.changes) {
    const current = await stmt(db,'SELECT rev,title,body,links FROM notes WHERE account=? AND id=?',account,id).first();
    // An identical encrypted write can be acknowledged again after a lost response.
    if (method === 'PUT' && current?.rev===base+1 && current.title===title && current.body===body && current.links===(links??null))
      return json({rev:current.rev});
    if (method === 'DELETE' && !current) return json({rev:base+1});
    if (!base && !current) fail(409,'Could not add this note. Refresh the list and check the 256-note limit.');
    fail(409,'This note changed on another device. Save your edits as a copy or reopen the latest version.');
  }
  return json({rev:base+1});
}

export async function handle(req, env, mailer = fetch) {
  const url = new URL(req.url);
  let response;
  try {
    response = url.pathname.startsWith('/api/') ? await api(req,env,url,mailer) : await env.ASSETS.fetch(req);
  } catch (err) {
    response = err instanceof HttpError ? json({error:err.message},err.status) : json({error:'The notebook service is unavailable. Try again.'},503);
  }
  const out = new Response(response.body,response);
  out.headers.set('Cache-Control','no-store');
  out.headers.set('Referrer-Policy','no-referrer');
  out.headers.set('X-Content-Type-Options','nosniff');
  const accountPage=['/account','/account.html'].includes(url.pathname);
  const editorPage=['/','/index','/index.html'].includes(url.pathname);
  const framing=accountPage?"'self'":"'none'";
  out.headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'"+
    (editorPage?" 'unsafe-inline'":"")+"; img-src 'self' data:; connect-src 'self'; frame-src 'self'; object-src 'none'; frame-ancestors "+framing+"; base-uri 'none'; form-action 'self'");
  out.headers.set('X-Frame-Options',accountPage?'SAMEORIGIN':'DENY');
  return out;
}
export default {
  fetch: (req,env) => handle(req,env),
  async scheduled(_,env) {
    const now = Math.floor(Date.now()/1000);
    if(_?.cron==='* * * * *')return productTick(env,now);
    await env.DB.batch(['editor_activity','product_jobs','sessions','requests','limits','share_offers','share_reports','device_transfers','email_access','login_progress'].map(t=>stmt(env.DB,'DELETE FROM '+t+' WHERE expires<=?',now)));
  }
};
