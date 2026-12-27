export async function api(path, method = 'GET', value, account) {
  const headers = {};
  if (value !== undefined) headers['Content-Type'] = 'application/json';
  if (account) headers['X-Notebook-Account'] = account;
  let response;
  try {
    response = await fetch('/api/' + path,{method,headers,credentials:'same-origin',cache:'no-store',
      signal:AbortSignal.timeout(path==='start'?35000:12000),
      body:value === undefined ? undefined : JSON.stringify(value)});
  } catch { throw new Error('Connection lost. Reconnect and try again.'); }
  let result;
  try {result=await response.json();}
  catch {throw new Error('The notebook did not respond correctly. Check your connection and retry.');}
  if (!response.ok) {
    const err = new Error(result.error || 'Request failed.');
    err.status = response.status;
    throw err;
  }
  return result;
}
