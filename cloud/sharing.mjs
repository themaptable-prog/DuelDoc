// Service-assisted sharing. The Worker can unwrap enrolled accounts during
// membership changes, conversion and write validation. Only ciphertext is persisted for note contents.
import './public/shopping.js';
const shop=globalThis.DDShop;
import {seal,open,generateCode,importCode} from './public/keys.js';

const day=86400;
const fields=['title','body','links'];
const context=(id,epoch,rev,field)=>['shared',id,epoch,rev,field];
const grant=(user,id,epoch)=>[user,'grant',id,epoch];
const roleOK=role=>role==='view'||role==='edit'||role==='shopper';
const token=()=>crypto.randomUUID();
const handle=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>b.toString(16).padStart(2,'0')).join('').toUpperCase();
const display=value=>typeof value==='string'&&/^[\p{L}\p{N} ._'-]{0,32}$/u.test(value)?value.trim():null;

export async function sharing(action,input,ctx){
 const {db,me,now,device,fail,stmt,digest,random,wrappingKey,env,uuid,envelope,sessionLife}=ctx;
 const q=(sql,...args)=>stmt(db,sql,...args);
 const get=(sql,...args)=>q(sql,...args).first();
 const all=async(sql,...args)=>(await q(sql,...args).all()).results;
 const check=(sql,...args)=>q('INSERT OR REPLACE INTO share_guard VALUES(1,CASE WHEN ('+sql+') THEN 1 ELSE 0 END)',...args);
 const gone=()=>fail(404,'This item is unavailable.');
 const changed=()=>fail(409,'The note or access list changed. Refresh and try again.');
 const invalid=()=>fail(400,'Check the details and try again.');
 const commit=async(...steps)=>{
   try{
     await db.batch([check('EXISTS(SELECT 1 FROM sessions WHERE device_hash=? AND account=? AND expires>?)',device,me,now),...steps]);
   }catch(e){if(/share_stale|CHECK constraint|UNIQUE constraint|FOREIGN KEY/i.test(e.message))changed();throw e}
   return {};
 };
 const limit=async(kind,max,seconds=3600)=>{
   const end=(Math.floor(now/seconds)+1)*seconds;
   const result=await q('INSERT INTO limits VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 WHERE count<?',
     'share:'+kind+':'+me+':'+end,end,max).run();
   if(!result.meta.changes)fail(429,'Too many requests. Try again later.');
 };
 const enrolled=()=>fail(403,'Enable email unlock in Account & devices before sharing.');
 const {id,role,badge}=input;
 const rid=()=>{if(typeof id!=='string'||!uuid.test(id))invalid();return id};
 const profile=async()=>{
   let p=await get('SELECT * FROM share_profiles WHERE account=?',me);
   if(!p){
     await q('INSERT OR IGNORE INTO share_profiles(account,handle) SELECT account,? FROM email_keys WHERE account=?',handle(),me).run();
     p=await get('SELECT * FROM share_profiles WHERE account=?',me);
     if(!p)enrolled();
   }
   return p;
 };
 const selfInfo=p=>({handle:p.handle,name:p.name,policy:p.policy,requests:!!p.requests});
 const keyring=new Map();
 const vault=async user=>{
   if(keyring.has(user))return keyring.get(user);
   const entry=await get('SELECT v.proof,k.wrapped FROM vaults v JOIN email_keys k ON v.account=k.account WHERE v.account=?',user);
   if(!entry)enrolled();
   const key=await importCode(await open(await wrappingKey(env),[user,'email-unlock',entry.proof],entry.wrapped));
   keyring.set(user,key);return key;
 };
 const room=async (owner=false)=>{
   const r=await get('SELECT r.*,m.role,m.shopper,m.badge,m.box,m.since FROM share_rooms r JOIN share_members m ON r.id=m.room WHERE r.id=? AND m.account=?',rid(),me);
   if(!r)gone();
   if(r.shopper)r.role='shopper';
   if(owner&&r.owner!==me)fail(403,'Only the owner can manage this note.');
   return r;
 };
 const guard=r=>check('EXISTS(SELECT 1 FROM share_rooms WHERE id=? AND serial=? AND owner=?)',r.id,r.serial,r.owner);
 const bump=r=>q('UPDATE share_rooms SET serial=serial+1 WHERE id=?',r.id);
 const blocked='EXISTS(SELECT 1 FROM share_blocks WHERE (account=? AND other=?) OR (account=? AND other=?))';
 const mayContact=(a,b)=>check('NOT '+blocked,a,b,b,a);
 const member=(room,user,role,box,since)=>q('INSERT INTO share_members(room,account,badge,role,box,since,shopper) VALUES (?,?,?,?,?,?,?)',room,user,token(),role==='shopper'?'view':role,box,since,+(role==='shopper'));
 const readCode=async(r,user,box)=>open(await vault(user),grant(user,r.id,r.epoch),box);
 const data=async(r,key,next,prev)=>{
   const before=await importCode(key),after=await importCode(next);
   return Promise.all(fields.map(async f=>r[f]==null?null:seal(after,context(r.id,(r.epoch||0)+1,r.rev+1,f),await open(before,prev(f),r[f]))));
 };
 const jsonRoom=r=>({id:r.id,rev:r.rev,title:r.title,body:r.body,links:r.links,box:r.box,epoch:r.epoch,role:r.role,badge:r.badge,shared:true,updated:r.updated});
 if(action==='list'){
   return all("SELECT r.id,r.title,r.rev,r.epoch,r.updated,m.box,m.badge,CASE WHEN m.shopper=1 THEN 'shopper' ELSE m.role END AS role FROM share_members m JOIN share_rooms r ON r.id=m.room WHERE m.account=?",me);
 }
 // Membership administration requires an unlocked notebook as well as a session.
 const signature=input.signature;
 delete input.signature;
 const userKey=await vault(me);
 try{
   const proof=await open(userKey,[me,'share-action',action],signature);
   if(proof!==await digest(JSON.stringify(input)))invalid();
 }catch{fail(403,'Unlock your notebook to manage sharing.')}
 if(action==='read')return jsonRoom(await room());
 if(action==='save'){
   const r=await room();
   if(r.role==='view')fail(403,'View only. Save a private copy to edit.');
   if(input.base!==r.rev||input.epoch!==r.epoch)changed();
   if(!envelope(input.title,1024)||!envelope(input.body,350000)||!(input.links===null||envelope(input.links,140000)))invalid();
   // Reject malformed payloads before they can make a note unreadable to everyone.
   const key=await importCode(await readCode(r,me,r.box));
   try{
     let length=0,title,body;
     for(const field of fields)if(input[field]!=null){
       const value=await open(key,context(id,r.epoch,r.rev+1,field),input[field]);
       if(field==='title'){title=value;const label=value.startsWith(shop.titleMark)?value.slice(3):value;if(!label.trim()||label.length>150)invalid()}
       if(field==='body'){
         length=value.length;body=value;
         if(new TextEncoder().encode(value).length>256*1024)invalid();
       }
       if(field==='links')validateLinks(value,invalid,length);
     }
     const list=shop.read(body),typed=title.startsWith(shop.titleMark);
     if(typed!==!!list||body.startsWith(shop.prefix)&&!list||list&&input.links!==null)invalid();
     if(r.role==='shopper'){
       const prior=f=>open(key,context(id,r.epoch,r.rev,f),r[f]);
       if(!list||title!==await prior('title')||!shop.permitted(shop.read(await prior('body')),list,r.badge))invalid();
     }
   }catch{invalid()}
   await commit(guard(r),
     q('INSERT INTO share_history SELECT id,rev,updated,title,body,links FROM share_rooms WHERE id=?',id),
     q('DELETE FROM share_history WHERE room=? AND rev<=?',id,r.rev-8),
     q('UPDATE share_rooms SET title=?,body=?,links=?,updated=?,serial=serial+1,rev=rev+1 WHERE id=?',input.title,input.body,input.links,now,id));
   return {rev:r.rev+1};
 }
 if(action==='history'){
   const r=await room();
   return {epoch:r.epoch,box:r.box,items:await all('SELECT rev,updated FROM share_history WHERE room=? AND rev>=? ORDER BY rev DESC',id,r.since)};
 }
 if(action==='revision'){
   const r=await room();
   if(!Number.isInteger(input.rev)||input.rev<r.since)gone();
   const old=await get('SELECT rev,updated,title,body,links FROM share_history WHERE room=? AND rev=?',id,input.rev);
   if(!old)gone();
   return jsonRoom({...r,...old});
 }
 const p=await profile();
 if(action==='profile')return selfInfo(p);
 if(action==='settings'){
   const name=display(input.name);
   if(name===null||!['known','any','codes','off'].includes(input.policy)||typeof input.requests!=='boolean')invalid();
   await commit(q('UPDATE share_profiles SET name=?,policy=?,requests=?,handle=?,receive=NULL,until_at=NULL WHERE account=?',
      name,input.policy,+input.requests,input.reset===true?handle():p.handle,me),
      ...(input.policy==='off'?[q("UPDATE share_offers SET hidden=1 WHERE target=? AND kind='invite'",me)]:[]),
      ...(!input.requests?[q("UPDATE share_offers SET hidden=1 WHERE target=? AND kind='request'",me)]:[]));
   return selfInfo(await profile());
 }
 if(action==='receive'){
   if(p.policy==='off')fail(403,'Enable invitations in Sharing preferences first.');
   await limit('receive',15);
   const code=handle(),expires=now+900;
   await q('UPDATE share_profiles SET receive=?,until_at=? WHERE account=?',await digest(code),expires,me).run();
   return {code,expires};
 }
 if(action==='promote'){
   await limit('promote',40);
   const n=await get('SELECT * FROM notes WHERE account=? AND id=?',me,rid());
   if(!n||n.rev!==input.base)changed();
   const code=generateCode(),k=await vault(me),box=await seal(k,grant(me,id,1),code);
   const noteKey=await importCode(code);
   const plain=await Promise.all(fields.map(f=>n[f]==null?null:open(k,[me,id,n.rev,f],n[f])));
   if(plain[2]!=null)validateLinks(plain[2],invalid,plain[1].length);
   const values=await Promise.all(fields.map((f,i)=>plain[i]==null?null:seal(noteKey,context(id,1,n.rev+1,f),plain[i])));
   return commit(check('EXISTS(SELECT 1 FROM notes WHERE account=? AND id=? AND rev=?) AND (SELECT count(*) FROM share_members WHERE account=?)<256',me,id,n.rev,me),
     q('INSERT INTO share_rooms VALUES (?,?,?,1,1,?,?,?,?)',id,me,n.rev+1,...values,now),
     member(id,me,'owner',box,n.rev+1),q('DELETE FROM notes WHERE account=? AND id=?',me,id));
 }
 if(action==='manage'){
   const r=await room();
   const members=await all("SELECT m.badge, CASE WHEN m.shopper=1 THEN 'shopper' ELSE m.role END AS role,coalesce(nullif(m.alias,''),p.name) AS name,m.account=? AS self FROM share_members m JOIN share_profiles p ON m.account=p.account WHERE m.room=? AND EXISTS(SELECT 1 FROM share_members WHERE room=? AND account=?) ORDER BY m.role='owner' DESC,m.since",me,id,id,me);
   const offers=r.owner===me?await all("SELECT id,kind,role,expires FROM share_offers WHERE room=? AND sender=? AND expires>? AND kind!='request' ORDER BY expires",id,me,now):[];
   return {members,offers,role:r.role};
 }
 if(action==='alias'){
   const r=await room(),alias=display(input.name);
   if(alias===null)invalid();
   return commit(guard(r),q('UPDATE share_members SET alias=? WHERE room=? AND account=?',alias,id,me));
 }
 if(action==='inbox'){
   const incoming=await all(`SELECT o.id,o.kind,o.role,o.retain,o.expires,coalesce(nullif(m.alias,''),p.name) AS name,substr(coalesce(m.badge,o.id),1,6) AS badge,
     CASE WHEN o.kind IN ('request','transfer') THEN o.room ELSE NULL END AS room
     FROM share_offers o JOIN share_profiles p ON p.account=o.sender LEFT JOIN share_members m ON m.account=o.sender AND m.room=o.room WHERE o.target=? AND o.hidden=0 AND o.expires>?
     AND NOT EXISTS(SELECT 1 FROM share_blocks WHERE (account=o.target AND other=o.sender) OR (account=o.sender AND other=o.target))
     ORDER BY o.expires DESC LIMIT 100`,me,now);
   const former=await all('SELECT room FROM share_former WHERE account=?',me);
   return {incoming,former:former.map(x=>x.room)};
 }
 async function requireList(r){
   const k=await importCode(await readCode(r,r.owner,r.box));
   if(!shop.read(await open(k,context(r.id,r.epoch,r.rev,'body'),r.body)))invalid();
 }
 if(action==='invite'){
   const r=await room(true);
   if(!roleOK(role)||!['direct','link'].includes(input.mode))invalid();
   if(role==='shopper'){if(input.pair)invalid();await requireList(r)}
   await limit('invite',15);await limit('daily',40,day);
   const offer=token(),expires=now+7*day;
   if(input.mode==='link'){
     const secret=random();
     await commit(guard(r),q("INSERT INTO share_offers(id,room,sender,secret,kind,role,expires) VALUES(?,?,?,?,'link',?,?)",offer,id,me,await digest(secret),role,expires));
     return {secret,expires};
   }
   if(typeof input.to!=='string'||!/^[A-F0-9]{20}$/.test(input.to))invalid();
   const code=await digest(input.to);
   const extra=[];
   if(input.pair!==undefined){
     const second=input.pair;
     if(typeof second!=='string'||!uuid.test(second)||second===id)invalid();
     extra.push(check('EXISTS(SELECT 1 FROM share_rooms WHERE id=? AND owner=?)',second,me),
       q(`INSERT INTO share_offers(id,room,sender,target,kind,role,expires)
        SELECT ?,?,sender,CASE WHEN EXISTS(SELECT 1 FROM share_members m WHERE m.room=? AND m.account=o.target)
        OR EXISTS(SELECT 1 FROM share_offers other WHERE other.room=? AND other.target=o.target AND other.expires>? AND other.kind='invite')
        OR (SELECT count(*) FROM share_offers other WHERE other.target=o.target AND other.expires>?)>=50
        THEN NULL ELSE target END,kind,role,expires FROM share_offers o WHERE id=?`,token(),second,second,second,now,now,offer));
   }
   // One shape and one transaction for a permitted, blocked or unknown destination.
   // Even a suppressed invitation has a cancellable sender-side receipt.
   await commit(guard(r),q(`INSERT INTO share_offers(id,room,sender,kind,role,expires,target)
    VALUES(?,?,?,'invite',?,?,(
     SELECT account FROM share_profiles p WHERE account<>? AND policy<>'off'
     AND ((receive=? AND until_at>?) OR (handle=? AND (policy='any' OR (policy='known' AND EXISTS
       (SELECT 1 FROM share_members a JOIN share_members b ON a.room=b.room WHERE a.account=p.account AND b.account=?)))))
     AND NOT EXISTS(SELECT 1 FROM share_members WHERE room=? AND account=p.account)
     AND NOT EXISTS(SELECT 1 FROM share_blocks WHERE (account=p.account AND other=?) OR (account=? AND other=p.account))
     AND NOT EXISTS(SELECT 1 FROM share_offers WHERE room=? AND target=p.account AND sender=? AND expires>? AND kind='invite')
     AND (SELECT count(*) FROM share_offers WHERE target=p.account AND expires>?)<50 LIMIT 1))`,
     offer,id,me,role,expires,me,code,now,input.to,me,id,me,me,id,me,now,now),...extra,
     q('UPDATE share_profiles SET receive=NULL,until_at=NULL WHERE receive=?',code));
   return {expires};
 }
 if(action==='cancel'){
   return commit(q('DELETE FROM share_offers WHERE id=? AND sender=?',rid(),me));
 }
 if(action==='request'){
   await limit('access',8,day);
   const ref=rid();
   await commit(q(`INSERT INTO share_offers(id,room,sender,target,kind,role,expires)
     SELECT ?,r.id,?,r.owner,'request','view',? FROM share_rooms r
     JOIN share_former f ON f.room=r.id JOIN share_profiles p ON p.account=r.owner
     WHERE f.account=? AND r.id=? AND p.requests=1 AND f.last_request<=?
     AND NOT EXISTS(SELECT 1 FROM share_blocks WHERE (account=r.owner AND other=?) OR (account=? AND other=r.owner))
     AND NOT EXISTS(SELECT 1 FROM share_offers WHERE room=r.id AND sender=? AND kind='request' AND expires>?)`,
     token(),me,now+7*day,me,ref,now-7*day,me,me,me,now),
     q('UPDATE share_former SET last_request=? WHERE account=? AND room=? AND last_request<=?',now,me,ref,now-7*day));
   return {};
 }
 if(action==='delete'){
   const r=await room(true);
   if(input.base!==r.rev)changed();
   return commit(guard(r),q('DELETE FROM share_rooms WHERE id=?',id));
 }
 if(action==='transfer'||action==='role'||action==='remove'||action==='leave'){
   const r=await room(action!=='leave');
   const target=action==='leave'?me:(await get('SELECT account FROM share_members WHERE room=? AND badge=?',id,typeof badge==='string'?badge:''))?.account;
   if(!target||target===r.owner)invalid();
   if(action==='transfer'){
     await limit('transfer',5);
     const fresh=await get('SELECT 1 AS ok FROM sessions WHERE device_hash=? AND account=? AND expires>?',device,me,now+sessionLife-300);
     if(!fresh)fail(403,'Sign out and verify your email again. Offer ownership within five minutes of sign-in.');
     return commit(guard(r),mayContact(me,target),q("DELETE FROM share_offers WHERE room=? AND kind='transfer'",id),
       q("INSERT INTO share_offers(id,room,sender,target,kind,role,retain,expires) VALUES(?,?,?,?,'transfer','owner',?,?)",token(),id,me,target,+(input.retain===true),now+day));
   }
   if(action==='role'){
     if(role==='shopper')await requireList(r);
     if(!roleOK(role))invalid();
     return commit(guard(r),bump(r),q('UPDATE share_members SET role=?,shopper=? WHERE room=? AND account=?',role==='shopper'?'view':role,+(role==='shopper'),id,target));
   }
   return rotate(r,target,null,false);
 }
 async function rotate(r,remove,newOwner,retain,offer){
   const members=await all('SELECT account,role FROM share_members WHERE room=?',r.id);
   const keep=members.filter(m=>newOwner?m.account===newOwner||retain&&m.account===r.owner:m.account!==remove);
   const previous=await readCode(r,me,r.box),fresh=generateCode();
   const values=await data(r,previous,fresh,f=>context(r.id,r.epoch,r.rev,f));
   const steps=[guard(r)];
   if(offer)steps.push(validOffer(offer),mayContact(me,offer.sender));
   steps.push(q('UPDATE share_rooms SET owner=?,serial=serial+1,rev=rev+1,epoch=epoch+1,title=?,body=?,links=?,updated=? WHERE id=?',newOwner||r.owner,...values,now,r.id),
    q('DELETE FROM share_history WHERE room=?',r.id),
    q('DELETE FROM share_offers WHERE room=?'+(newOwner?'':' AND (sender=? OR target=?)'),r.id,...(newOwner?[]:[remove,remove])));
   for(const m of members.filter(m=>!keep.includes(m))){
     steps.push(q('INSERT OR IGNORE INTO share_former(room,account) VALUES (?,?)',r.id,m.account),
       q('DELETE FROM share_members WHERE room=? AND account=?',r.id,m.account));
   }
   // Demote the former owner first to satisfy the unique owner index.
   for(const m of keep.sort((a,b)=>Number(b.role==='owner')-Number(a.role==='owner'))){
     const box=await seal(await vault(m.account),grant(m.account,r.id,r.epoch+1),fresh);
     steps.push(q('UPDATE share_members SET box=?,role=?,shopper=CASE WHEN ? THEN 0 ELSE shopper END WHERE room=? AND account=?',box,newOwner?(m.account===newOwner?'owner':'edit'):m.role,+!!newOwner,r.id,m.account));
   }
   return commit(...steps);
 }
 function validOffer(o){
   return check('EXISTS(SELECT 1 FROM share_offers WHERE id=? AND sender=? AND hidden=0 AND expires>?)',o.id,o.sender,now);
 }
 if(!['accept','preview','dismiss','block','report'].includes(action))gone();
 const link=typeof input.secret==='string'&&/^[a-zA-Z0-9_-]{43}$/.test(input.secret);
 const o=link?await get("SELECT * FROM share_offers WHERE secret=? AND kind='link' AND expires>?",await digest(input.secret),now):
   await get('SELECT * FROM share_offers WHERE id=? AND target=? AND hidden=0 AND expires>?',rid(),me,now);
 if(!o||o.sender===me||await get('SELECT 1 AS denied WHERE '+blocked,me,o.sender,o.sender,me))gone();
 if(link&&p.policy==='off')fail(403,'Enable invitations before using a link.');
 if(action==='preview'){
   const sender=await get("SELECT coalesce(nullif(m.alias,''),p.name) AS name,substr(m.badge,1,6) AS badge FROM share_profiles p JOIN share_members m ON p.account=m.account WHERE m.room=? AND m.account=?",o.room,o.sender);
   if(!sender)gone();
   return {kind:o.kind,role:o.role,...sender,expires:o.expires};
 }
 if(action!=='accept'){
   const steps=link?[]:[q('UPDATE share_offers SET hidden=1 WHERE id=?',o.id)];
   if(action!=='dismiss'){
     await limit('block',30,day);
     steps.push(q('INSERT OR IGNORE INTO share_blocks VALUES (?,?)',me,o.sender),
       q('UPDATE share_offers SET hidden=1 WHERE sender=? AND target=?',o.sender,me));
     if(action==='report')steps.push(q('INSERT INTO share_reports VALUES (?,?,?,?,?)',token(),me,o.sender,o.id,now+30*day));
   }
   return commit(...steps);
 }
 const r=await get('SELECT * FROM share_rooms WHERE id=?',o.room);
 if(!r)gone();
 if(o.kind==='transfer'){
   const self=await get('SELECT box FROM share_members WHERE room=? AND account=?',r.id,me);
   if(!self||o.sender!==r.owner)gone();
   return rotate({...r,box:self.box},null,me,!!o.retain,o);
 }
 const target=o.kind==='request'?o.sender:me;
 if(r.owner!==(o.kind==='request'?me:o.sender))gone();
 const resultRole=o.kind==='request'?role:o.role;
 if(!roleOK(resultRole))invalid();
 const list=await all('SELECT account,box FROM share_members WHERE room=?',r.id);
 if(list.length>=10)fail(409,'A note can have up to ten people including the owner.');
 if(list.some(m=>m.account===target))changed();
 if(resultRole==='shopper')await requireList({...r,box:list.find(m=>m.account===r.owner).box});
 const code=await readCode(r,r.owner,list.find(m=>m.account===r.owner).box);
 const box=await seal(await vault(target),grant(target,r.id,r.epoch),code);
 await commit(guard(r),validOffer(o),mayContact(me,o.sender),bump(r),
   check('(SELECT count(*) FROM share_members WHERE account=?)<256 AND NOT EXISTS(SELECT 1 FROM notes WHERE account=? AND id=?)',target,target,r.id),
   member(r.id,target,resultRole,box,r.rev),
   q('DELETE FROM share_former WHERE account=? AND room=?',target,r.id),
   q('DELETE FROM share_offers WHERE id=? OR (room=? AND (target=? OR (sender=? AND kind=\'request\')))',o.id,r.id,target,target));
 return {room:r.id};
}
function validateLinks(value,invalid,length){
 let data;
 try{data=JSON.parse(value)}catch{invalid()}
 if(!Array.isArray(data?.marks)||!Array.isArray(data.replies)||data.marks.length+data.replies.length>500)invalid();
 for(const a of [data.marks,data.replies]){
   let end=0;
   const seen=new Set();
   for(const m of a){
     if(!m||typeof m.id!=='string'||!/^[\da-f-]{36}$/i.test(m.id)||!Number.isSafeInteger(m.start)||!Number.isSafeInteger(m.end)||m.start<0||m.end<m.start||(!m.missing&&m.start<end))invalid();
     if(seen.has(m.id)||m.end>length||[m.before,m.after].some(n=>n!==undefined&&![0,1,2].includes(n)))invalid();
     seen.add(m.id);
     if(!m.missing)end=m.end;
   }
 }
}
