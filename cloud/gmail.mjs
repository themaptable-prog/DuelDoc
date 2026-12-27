export const SENDER = 'themaptable@gmail.com';
export const SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send';
export const TOKEN_URL = 'https://oauth2.googleapis.com/token';

// Only fixed diagnostic codes and HTTP statuses may reach the browser.
export class MailFailure extends Error {
  constructor(code) {
    super('Gmail could not send the message. Reference: '+code);
  }
}
function readGrant(secret) {
  let grant;
  try { grant = typeof secret === 'string' ? JSON.parse(secret.trim()) : secret; } catch {}
  if (grant?.sender !== SENDER || !['client_id','client_secret','refresh_token'].every(
    name => typeof grant[name] === 'string' && grant[name].trim()
  )) throw new MailFailure('SENDER-CONFIG');
  return grant;
}
async function googleRequest(stage, request, url, options, timeout) {
  let res;
  try {
    res = await request(url, {...options, redirect:'manual', signal:AbortSignal.timeout(timeout)});
  } catch { throw new MailFailure(stage+'-CONNECTION'); }
  if (res.ok) return res;
  const body = await res.json().catch(()=>null);
  const err = body?.error;
  const reasons = [err,err?.status,...(Array.isArray(err?.errors)?err.errors:[]).map(item=>item?.reason),
    ...(Array.isArray(err?.details)?err.details:[]).map(item=>item?.reason)];
  const known = [
    ['SERVICE_DISABLED','API-DISABLED'], ['accessNotConfigured','API-DISABLED'],
    ['invalid_grant','GRANT-REJECTED'], ['invalid_client','CLIENT-REJECTED'],
    ['unauthorized_client','CLIENT-REJECTED'], ['ACCESS_TOKEN_SCOPE_INSUFFICIENT','SCOPE'],
    ['insufficientPermissions','SCOPE'], ['domainPolicy','POLICY'],
    ['dailyLimitExceeded','QUOTA'], ['userRateLimitExceeded','RATE-LIMIT'],
    ['rateLimitExceeded','RATE-LIMIT'], ['failedPrecondition','PRECONDITION']
  ];
  const match = known.find(([reason])=>reasons.includes(reason));
  throw new MailFailure(stage+'-'+res.status+(match?'-'+match[1]:''));
}

export async function sendApproval(secret, recipient, link, request = fetch) {
  const grant = readGrant(secret);
  const refresh = await googleRequest('TOKEN', request, TOKEN_URL, {
    method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({
      grant_type:'refresh_token', client_id:grant.client_id,
      client_secret:grant.client_secret, refresh_token:grant.refresh_token
    })
  },12000);
  const token = await refresh.json().catch(()=>null);
  if (!token?.access_token) throw new MailFailure('TOKEN-RESPONSE');
  const message = [
    'From: DuelDoc <' + SENDER + '>', 'To: <' + recipient + '>',
    'Subject: Approve your DuelDoc sign-in', 'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: 8bit', '',
    'Open this link on any device to approve the browser where you requested sign-in.',
    'Check the six-digit code. Approval can unlock your synced notes. This link expires in 10 minutes.',
    'If you did not request this, ignore this email.', '', link, ''
  ].join('\r\n');
  const raw = btoa(String.fromCharCode(...new TextEncoder().encode(message)))
    .replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  await googleRequest('SEND', request, 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{
    method:'POST',
    headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},
    body:JSON.stringify({raw})
  },15000);
}
