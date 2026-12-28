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
  function answer(source,links,body,id,value){
    const order=marks(source).filter(m=>!m.missing).map(m=>m.id),pos=order.indexOf(id);
    if(pos<0)throw Error('Relink the passage before replying.');
    const found=replies(links).find(r=>r.id===id);
    if(found?.missing)throw Error('Review this reply in Thread before writing.');
    if(!found&&marks(links).length+replies(links).length>=500)throw Error('This note already has 500 sections.');
    let start=found?.start,end=found?.end,prefix='',suffix='';
    if(!found){
      if(!value)return {body,links};
      const next=replies(links).find(r=>!r.missing&&order.indexOf(r.id)>pos);
      start=end=next?.start??body.length;
      if(start&&!body.slice(0,start).endsWith('\n\n'))prefix=body[start-1]==='\n'?'\n':'\n\n';
      if(next)suffix='\n\n';
    }
    // Remove only generated paragraph separators when clearing a section.
    if(found&&!value){
      if(found.before&&body.slice(start-found.before,start)==='\n'.repeat(found.before))start-=found.before;
      if(found.after&&body.slice(end,end+found.after)==='\n'.repeat(found.after))end+=found.after;
    }
    const insert=prefix+value+suffix;
    const moved=shift(detach(links,id),start,end,insert.length);
    const list=replies(moved).slice();
    if(value)list.push({id,start:start+prefix.length,end:start+prefix.length+value.length,
      before:found?.before??prefix.length,after:found?.after??suffix.length});
    return {body:body.slice(0,start)+insert+body.slice(end),links:make(marks(moved),list)};
  }
  function copy(source,links,body){
    const answers=marks(source).map(m=>replies(links).find(r=>r.id===m.id&&!r.missing))
      .filter(Boolean).map(r=>body.slice(r.start,r.end)).filter(s=>s.trim());
    return answers.join('\n\n');
  }
  return {marks,replies,rebase,mark,detach,answer,copy};
})();
