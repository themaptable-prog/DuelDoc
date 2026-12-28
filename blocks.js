// Links are immutable. Only offsets and random block IDs cross the notebook boundary.
globalThis.ReplyBlocks=(()=>{
  const marks=l=>l?.marks||[], replies=l=>l?.replies||[];
  const sort=list=>list.slice().sort((a,b)=>a.start-b.start||a.end-b.end);
  const make=(m,r)=>m.length+r.length?{marks:sort(m),replies:sort(r)}:null;
  function rebase(links,old,next,selection){
    if(!links||old===next)return links;
    let a=0,b=old.length,c=next.length;
    // Anchor repeated text to the user's actual edit, if its position is known.
    let cap=selection?.[0]??Infinity;
    // Backspacing a repeated string removes the occurrence before the caret.
    if(selection&&selection[0]===selection[1]&&selection[3]?.endsWith('Backward'))
      cap=Math.max(0,cap+next.length-old.length);
    while(a<b&&a<c&&a<cap&&old[a]===next[a])a++;
    while(b>a&&c>a&&b>(selection?.[1]??0)&&old[b-1]===next[c-1]){b--;c--}
    while(a<b&&a<c&&old[a]===next[a])a++;
    return shift(links,a,b,c-a);
  }
  function shift(links,a,b,length){
    const delta=length-(b-a);
    const move=(range,source)=>{
      const {start,end}=range;
      if(end<=a)return range;
      if(start>=b)return {...range,start:start+delta,end:end+delta};
      // Never guess the new target after wholesale removal or a multi-range paste.
      if(a<=start&&b>=end&&(source||a<start||b>end||!length))
        return {...range,start:a,end:a,missing:true};
      const left=start<a?start:a, right=end>b?end+delta:a+length;
      return {...range,start:left,end:right,...(source?{changed:true}:{})};
    };
    return make(marks(links).map(m=>move(m,true)),replies(links).map(r=>move(r,false)));
  }
  function mark(links,value){
    const rest=marks(links).filter(m=>m.id!==value.id);
    if([...rest,...replies(links)].some(m=>!m.missing&&m.start<value.end&&m.end>value.start))
      throw Error('Choose a passage outside the other marked sections.');
    if(rest.length+replies(links).length>=500)throw Error('This note already has 500 sections.');
    return make([...rest,value],replies(links));
  }
  function detach(links,id){
    return make(marks(links).filter(m=>m.id!==id),replies(links).filter(r=>r.id!==id));
  }
  // Split the plain note into linked replies and the remaining text. Keep any
  // links to other documents anchored to the text that travels with them.
  const live=source=>marks(source).filter(m=>!m.missing);
  function split(source,links,body){
    const ids=new Set(live(source).map(m=>m.id)),values=new Map();
    const used=replies(links).filter(r=>ids.has(r.id)&&!r.missing);
    let free=body,meta=make(marks(links),replies(links).filter(r=>!ids.has(r.id)));
    for(const r of used.slice().reverse()){
      if(r.start<0||r.end>free.length||r.end<r.start)throw Error('Review the reply ranges in the plain note.');
      values.set(r.id,body.slice(r.start,r.end));
      let a=r.start,b=r.end;
      // Earlier versions stored the separator on either side of a range.
      const pre=Math.min(2,r.before||0),post=Math.min(2,r.after||0);
      if(pre&&a>=pre&&free.slice(a-pre,a)==='\n'.repeat(pre))a-=pre;
      if(post&&free.slice(b,b+post)==='\n'.repeat(post))b+=post;
      free=free.slice(0,a)+free.slice(b);
      meta=shift(meta,a,b,0);
    }
    return {free,meta,values};
  }
  function join(source,{free,meta,values}){
    const order=live(source).filter(m=>values.get(m.id));
    if(order.length+marks(meta).length+replies(meta).length>500)throw Error('This note already has 500 sections.');
    let prefix='';
    const list=order.map((m,i)=>{
      const start=prefix.length;
      prefix+=values.get(m.id);
      const end=prefix.length,after=i<order.length-1||free.length?2:0;
      if(after)prefix+='\n\n';
      return {id:m.id,start,end,before:0,after};
    });
    const tail=shift(meta,0,0,prefix.length);
    return {body:prefix+free,links:make(marks(tail),[...list,...replies(tail)])};
  }
  function answer(source,links,body,id,value){
    if(!live(source).some(m=>m.id===id))throw Error('Select a linked passage first.');
    const parts=split(source,links,body);
    parts.values.set(id,value);
    return join(source,parts);
  }
  function freeText(source,links,body,value,selection){
    const parts=split(source,links,body);
    parts.meta=rebase(parts.meta,parts.free,value,selection);
    parts.free=value;
    return join(source,parts);
  }
  function append(parts,value){
    if(!value)return;
    parts.free+=(parts.free?'\n\n':'')+value;
  }
  function unpair(source,links,body,id){
    const parts=split(source,links,body);
    append(parts,parts.values.get(id));
    return join(detach(source,id),parts);
  }
  function assign(source,links,body,target,from,a,b){
    if(!live(source).some(m=>m.id===target))throw Error('Tap the passage you want to answer first.');
    const parts=split(source,links,body);
    const text=from?parts.values.get(from):parts.free;
    if(!text||a<0||b>text.length||!text.slice(a,b).trim())throw Error('Select existing reply text first.');
    const value=text.slice(a,b),old=parts.values.get(target);
    if(from===target&&a===0&&b===text.length)return {body,links};
    if(!from&&[...marks(parts.meta),...replies(parts.meta)].some(m=>!m.missing&&a<m.end&&b>m.start))
      throw Error('That text is linked to another passage. Unlink it first.');
    // Remove the adjacent paragraph break, never the text on either side.
    if(text.slice(b,b+2)==='\n\n')b+=2;
    else if(a>=2&&text.slice(a-2,a)==='\n\n')a-=2;
    const rest=text.slice(0,a)+text.slice(b);
    if(from)parts.values.set(from,rest);
    else{parts.free=rest;parts.meta=shift(parts.meta,a,b,0)}
    append(parts,from===target?rest:old);
    parts.values.set(target,value);
    return join(source,parts);
  }
  function move(links,body,id,index){
    const slots=live(links),order=slots.slice(),was=order.findIndex(m=>m.id===id);
    if(was<0||index<0||index>=slots.length||was===index)return {links,body};
    order.splice(index,0,order.splice(was,1)[0]);
    let value='',p=0;
    const next=slots.map((slot,i)=>{
      value+=body.slice(p,slot.start);p=slot.end;
      const m=order[i],start=value.length;
      value+=body.slice(m.start,m.end);
      return {...m,start,end:value.length};
    });
    const adjust=r=>{
      const prev=slots.findLastIndex(s=>s.end<=r.start);
      if(prev<0)return r;
      const d=next[prev].end-slots[prev].end;
      return {...r,start:r.start+d,end:r.end+d};
    };
    return {body:value+body.slice(p),links:make([...next,...marks(links).filter(m=>m.missing).map(adjust)],replies(links).map(adjust))};
  }
  function copy(source,links,body){
    const answers=marks(source).map(m=>replies(links).find(r=>r.id===m.id&&!r.missing))
      .filter(Boolean).map(r=>body.slice(r.start,r.end)).filter(s=>s.trim());
    return answers.join('\n\n');
  }
  return {split,join,assign,unpair,move,live,freeText,marks,replies,rebase,mark,detach,answer,copy};
})();
