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
async function start(req, env, now, origin, mailer) {
  const {email: input} = await readJSON(req, 1024);
  const email = typeof input === 'string' ? input.trim().toLowerCase() : '';
  if (email.length > 254 || !emailPattern.test(email)) fail(400,'Enter a valid email address.');
  if (!env.IDENTITY_SECRET || !env.RESEND_API_KEY || !env.MAIL_FROM) fail(503,'The account service needs email setup.');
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
  await stmt(env.DB,'INSERT INTO requests VALUES (?,?,?,?,?)',deviceHash,await digest(approval),account,code,now+600).run();
  const link = origin + '/approve.html#' + approval;
  try {
    const delivery = await mailer('https://api.resend.com/emails',{method:'POST',
      headers:{'Authorization':'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({from:env.MAIL_FROM,to:[email],subject:'Approve your DuelDoc sign-in',
        text:'Open this link on any device to approve the browser where you requested sign-in. Compare its six-digit code before approving. This link expires in 10 minutes. If you did not request this, ignore this email.\n\n'+link})});
    if (!delivery.ok) throw new Error();
  } catch {
    await stmt(env.DB,'DELETE FROM requests WHERE device_hash=?',deviceHash).run();
    fail(503,'The sign-in email could not be sent. Try again later.');
  }
  return json({state:'pending',code,expires:now+600},202,{'Set-Cookie':cookie(device,sessionLife)});
}
async function api(req, env, url, mailer) {
  const path = url.pathname, method = req.method, db = env.DB;
  const now = Math.floor(Date.now()/1000);
  if (method !== 'GET' && req.headers.get('Origin') !== url.origin) fail(403,'Open the notebook to continue.');
  if (method === 'POST' && path === '/api/start') return start(req,env,now,url.origin,mailer);
  if (method === 'POST' && (path === '/api/approval' || path === '/api/approve')) {
    const {token} = await readJSON(req,1024);
    if (!opaque.test(token || '')) fail(400,'Invalid link.');
    const hash = await digest(token);
    if (path === '/api/approval') {
      const row = await stmt(db,'SELECT code FROM requests WHERE approval_hash=? AND expires>?',hash,now).first();
      if (!row) fail(410,'This sign-in link has expired or was already used.');
      return json(row);
    }
    const [result] = await db.batch([
      stmt(db,'INSERT INTO sessions SELECT device_hash,account,? FROM requests WHERE approval_hash=? AND expires>?',now+sessionLife,hash,now),
      stmt(db,'DELETE FROM requests WHERE approval_hash=?',hash)]);
    if (!result.meta.changes) fail(410,'This sign-in link has expired or was already used.');
    return json({approved:true});
  }
  const token = (req.headers.get('Cookie') || '').split(/;\s*/).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  const device = opaque.test(token || '') ? await digest(token) : null;
  if (method === 'POST' && path === '/api/logout') {
    if (device) await db.batch(['sessions','requests'].map(table=>stmt(db,'DELETE FROM '+table+' WHERE device_hash=?',device)));
    return json({},200,{'Set-Cookie':cookie('',0)});
  }
  const session = device && await stmt(db,'SELECT account FROM sessions WHERE device_hash=? AND expires>?',device,now).first();
  if (method === 'GET' && path === '/api/me') {
    if (session) {
      const vault = await stmt(db,'SELECT proof FROM vaults WHERE account=?',session.account).first();
      return json({state:'signed-in',account:session.account,editorOrigin:env.EDITOR_ORIGIN,proof:vault?.proof || null});
    }
    const pending = device && await stmt(db,'SELECT code,expires FROM requests WHERE device_hash=? AND expires>?',device,now).first();
    return json(pending ? {state:'pending',...pending} : {state:'signed-out'});
  }
  if (!session) fail(401,'Sign in again to access your notebook.');
  const account = session.account;
  if (req.headers.get('X-Notebook-Account') !== account) fail(401,'This browser changed accounts. Reopen the notebook.');
  if (path === '/api/vault' && method === 'POST') {
    const {proof} = await readJSON(req,500);
    if (!envelope(proof,300)) fail(400,'Invalid notebook.');
    const r = await stmt(db,'INSERT OR IGNORE INTO vaults VALUES (?,?)',account,proof).run();
    if (!r.meta.changes) fail(409,'A notebook already exists. Unlock it using its original key.');
    return json({},201);
  }
  if (path === '/api/notes' && method === 'GET') {
    const rows = await stmt(db,'SELECT id,rev,title,updated FROM notes WHERE account=? ORDER BY updated DESC,id',account).all();
    return json(rows.results);
  }
  const id = path.slice('/api/notes/'.length);
  if (!path.startsWith('/api/notes/') || !uuid.test(id)) fail(404,'Page not found.');
  if (method === 'GET') {
    const row = await stmt(db,'SELECT id,rev,title,body FROM notes WHERE account=? AND id=?',account,id).first();
    if (!row) fail(404,'This note has been deleted.');
    return json(row);
  }
  const {base,title,body} = await readJSON(req,360000);
  if (!Number.isSafeInteger(base) || base<0 || base>=2147483647) fail(400,'Invalid revision.');
  let result;
  if (method === 'PUT') {
    if (!envelope(title,1024) || !envelope(body,350000)) fail(400,'Invalid encrypted note or note too large.');
    if (base===0) {
      result = await stmt(db,`INSERT OR IGNORE INTO notes SELECT ?,?,1,?,?,?
        WHERE EXISTS (SELECT 1 FROM vaults WHERE account=?) AND
        (SELECT count(*) FROM notes WHERE account=?) < 256`,account,id,title,body,now,account,account).run();
    } else {
      result = await stmt(db,'UPDATE notes SET rev=rev+1,title=?,body=?,updated=? WHERE account=? AND id=? AND rev=?',title,body,now,account,id,base).run();
    }
  } else if (method === 'DELETE') {
    result = await stmt(db,'DELETE FROM notes WHERE account=? AND id=? AND rev=?',account,id,base).run();
  } else fail(405,'Unsupported method.');
  if (!result.meta.changes) {
    const current = await stmt(db,'SELECT rev,title,body FROM notes WHERE account=? AND id=?',account,id).first();
    // An identical encrypted write can be acknowledged again after a lost response.
    if (method === 'PUT' && current?.rev===base+1 && current.title===title && current.body===body)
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
  out.headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  out.headers.set('X-Frame-Options','DENY');
  return out;
}
export default {
  fetch: (req,env) => handle(req,env),
  async scheduled(_,env) {
    const now = Math.floor(Date.now()/1000);
    await env.DB.batch(['sessions','requests','limits'].map(t=>stmt(env.DB,'DELETE FROM '+t+' WHERE expires<=?',now)));
  }
};
