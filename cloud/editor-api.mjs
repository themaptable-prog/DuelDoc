// The browser chooses a new nonce per page load. Never return device, tab or account IDs.
export async function editorApi(input,{db,device,account,now,stmt,fail,uuid}){
  const q=(sql,...args)=>stmt(db,sql,...args);
  const invalid=()=>fail(400,'Invalid editor update.');
  if(!input||!uuid.test(input.tab)||typeof input.tab!=='string')invalid();
  const {tab,op}=input;
  const leave=q('DELETE FROM editor_activity WHERE device_hash=? AND tab=?',device,tab);
  if(op==='leave'){await leave.run();return {};}
  const keys=['sync','tabs','presence','cursors'];
  if(op==='prefs'){
    const patch=Object.entries(input.patch||{});
    if(!patch.length||patch.some(([k,v])=>!keys.includes(k)||typeof v!=='boolean'))invalid();
    // Only update changed fields. A stale device changing tabs cannot reset sync consent.
    const fields=patch.map(([k])=>k);
    const writes=[q(`INSERT INTO editor_profiles(account,${fields}) VALUES (?,${fields.map(()=>'?')})
      ON CONFLICT(account) DO UPDATE SET ${fields.map(k=>k+'=excluded.'+k)}, rev=rev+1`,
      account,...patch.map(([,v])=>Number(v)))];
    if(input.patch.presence===false)writes.push(q('DELETE FROM editor_activity WHERE account=?',account));
    else if(input.patch.cursors===false)writes.push(q('UPDATE editor_activity SET caret=NULL WHERE account=?',account));
    await db.batch(writes);
  }else if(op!=='pulse'&&op!=='profile')invalid();
  const prefs=await q('SELECT sync,tabs,presence,cursors,rev FROM editor_profiles WHERE account=?',account).first()
    ||{sync:1,tabs:0,presence:1,cursors:1,rev:0};
  const result={prefs:Object.fromEntries(keys.map(k=>[k,!!prefs[k]])),rev:prefs.rev,peers:[]};
  if(op!=='pulse'||!prefs.presence)return result;
  const a=input.active;
  if(a){
    if(typeof a.id!=='string'||!uuid.test(a.id)||typeof a.shared!=='boolean'||!Number.isSafeInteger(a.rev)||a.rev<1||typeof a.editing!=='boolean'
       ||(a.caret!=null&&(!Number.isInteger(a.caret)||a.caret<0||a.caret>500000)))invalid();
    const access=a.shared?await q(`SELECT r.rev,m.role,m.shopper FROM share_rooms r JOIN share_members m ON m.room=r.id
      WHERE r.id=? AND m.account=?`,a.id,account).first():await q('SELECT rev FROM notes WHERE account=? AND id=?',account,a.id).first();
    if(!access)await leave.run();
    else{
      const editing=a.editing&&(access.role!=='view'||access.shopper);
      const caret=prefs.cursors&&access.rev===a.rev?a.caret??null:null;
      await q(`INSERT INTO editor_activity(device_hash,tab,account,note,shared,rev,caret,editing,expires)
        SELECT ?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM editor_profiles WHERE account=? AND (presence=0 OR (cursors=0 AND ? IS NOT NULL)))
        ON CONFLICT(device_hash,tab) DO UPDATE SET account=excluded.account,note=excluded.note,shared=excluded.shared,
        rev=excluded.rev,caret=excluded.caret,editing=excluded.editing,expires=excluded.expires`,
        device,tab,account,a.id,+a.shared,a.rev,caret,+editing,now+40,account,caret).run();
    }
  }else if(input.clear)await leave.run();
  // Filter both ends on every read, including after a sign-out or a membership change.
  const {results}=await q(`WITH eligible AS (
      SELECT * FROM editor_activity WHERE account=? AND shared=0 AND expires>?
      UNION ALL
      SELECT a.* FROM share_members m JOIN editor_activity a ON a.note=m.room AND a.shared=1
        JOIN share_members other ON other.room=m.room AND other.account=a.account
        WHERE m.account=? AND a.expires>?
    )
    SELECT e.note id,e.shared,e.account=? self,e.editing,e.rev,
      CASE WHEN ? AND e.rev=COALESCE(r.rev,n.rev) THEN e.caret END caret,e.expires
    FROM eligible e JOIN sessions s ON s.device_hash=e.device_hash AND s.account=e.account AND s.expires>?
    LEFT JOIN share_rooms r ON e.shared=1 AND r.id=e.note
    LEFT JOIN notes n ON e.shared=0 AND n.account=e.account AND n.id=e.note
    WHERE (e.device_hash<>? OR e.tab<>?) AND (n.id IS NOT NULL OR r.id IS NOT NULL)
    ORDER BY e.expires DESC LIMIT 100`,account,now,account,now,account,prefs.cursors,now,device,tab).all();
  result.peers=results.map(({expires,...peer})=>({...peer,ttl:expires-now}));
  return result;
}
