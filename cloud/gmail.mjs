export const SENDER = 'themaptable@gmail.com';
export const SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send';
export const TOKEN_URL = 'https://oauth2.googleapis.com/token';

export async function sendApproval(secret, recipient, link, request = fetch) {
  const grant = JSON.parse(secret);
  if (grant.sender !== SENDER || !grant.client_id || !grant.client_secret || !grant.refresh_token) {
    throw new Error('The sending mailbox needs authorization.');
  }
  const refresh = await request(TOKEN_URL, {
    method:'POST', redirect:'error', signal:AbortSignal.timeout(12000),
    body:new URLSearchParams({
      grant_type:'refresh_token', client_id:grant.client_id,
      client_secret:grant.client_secret, refresh_token:grant.refresh_token
    })
  });
  if (!refresh.ok) throw new Error('Gmail authorization failed.');
  const token = await refresh.json();
  if (!token.access_token) throw new Error('Gmail authorization is incomplete.');
  const message = [
    'From: DuelDoc <' + SENDER + '>', 'To: <' + recipient + '>',
    'Subject: Approve your DuelDoc sign-in', 'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: 8bit', '',
    'Open this link on any device to approve the browser where you requested sign-in.',
    'Compare its six-digit code before approving. This link expires in 10 minutes.',
    'If you did not request this, ignore this email.', '', link, ''
  ].join('\r\n');
  const raw = btoa(String.fromCharCode(...new TextEncoder().encode(message)))
    .replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const delivery = await request('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{
    method:'POST', redirect:'error', signal:AbortSignal.timeout(15000),
    headers:{Authorization:'Bearer '+token.access_token,'Content-Type':'application/json'},
    body:JSON.stringify({raw})
  });
  if (!delivery.ok) throw new Error('Gmail could not send the message.');
}
