// The browser owns this encryption key. Cloud credentials and notebook keys stay on the account origin.
window.deviceNotes = (() => {
  let connection, key;
  function database() {
    if (!connection) connection = new Promise((resolve, reject) => {
      const request = indexedDB.open('dueldoc-local-library', 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('notes');
        request.result.createObjectStore('keys');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }).catch(error => { connection = null; throw error; });
    return connection;
  }
  async function transaction(store, mode, operation) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const request = operation(tx.objectStore(store));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error || Error('Device storage is unavailable.'));
    });
  }
  async function deviceKey() {
    if (!key) key = (async () => {
      const found = await transaction('keys','readonly',s=>s.get('device'));
      if (found) return found;
      const fresh = await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
      try { await transaction('keys','readwrite',s=>s.add(fresh,'device')); return fresh; }
      catch (error) {
        const existing = await transaction('keys','readonly',s=>s.get('device'));
        if (existing) return existing;
        throw error;
      }
    })().catch(error=>{key=null;throw error;});
    return key;
  }
  const encoder = new TextEncoder();
  const parameters = (id, iv) => ({name:'AES-GCM',iv,additionalData:encoder.encode(id)});
  async function get(id) {
    const row = await transaction('notes','readonly',s=>s.get(id));
    if (!row) return null;
    const bytes = await crypto.subtle.decrypt(parameters(id,row.iv),await deviceKey(),row.ciphertext);
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  async function change(id, fn) {
    return navigator.locks.request('dueldoc-note-'+id, async () => {
      const previous = await get(id);
      const next = await fn(previous);
      if (next === undefined) return previous;
      if (next === null) { await transaction('notes','readwrite',s=>s.delete(id)); return null; }
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ciphertext = await crypto.subtle.encrypt(parameters(id,iv),await deviceKey(),encoder.encode(JSON.stringify(next)));
      await transaction('notes','readwrite',s=>s.put({iv,ciphertext},id));
      return next;
    });
  }
  async function list() {
    const ids = await transaction('notes','readonly',s=>s.getAllKeys());
    return (await Promise.all(ids.map(get))).filter(Boolean).sort((a,b)=>a.title.localeCompare(b.title));
  }
  return {get,change,list};
})();
