export async function api(path, method = 'GET', value, account) {
  const headers = {};
  if (value !== undefined) headers['Content-Type'] = 'application/json';
  if (account) headers['X-Notebook-Account'] = account;
  let response;
  try {
    response = await fetch('/api/' + path,{method,headers,credentials:'same-origin',cache:'no-store',
      signal:path==='me' || path.startsWith('notes')?AbortSignal.timeout(12000):undefined,
      body:value === undefined ? undefined : JSON.stringify(value)});
  } catch { throw new Error('Connection lost. Reconnect and try again.'); }
  const result = await response.json();
  if (!response.ok) {
    const err = new Error(result.error || 'Request failed.');
    err.status = response.status;
    throw err;
  }
  return result;
}
