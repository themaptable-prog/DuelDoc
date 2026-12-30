// Dialogs share editor colours. Keep the original form fields and change handlers.
globalThis.DDControls=(()=>{
 function el(tag,text){const n=document.createElement(tag);n.textContent=text||'';return n}
 function button(text,run){const b=el('button',text);b.type='button';b.onclick=run;return b}
 function modal(title,build){
   return new Promise(resolve=>{
     const d=el('dialog'),head=el('h2',title),body=el('section'),actions=el('footer');
     d.className='ddDialog';d.setAttribute('aria-label',title);
     let result=null;
     const finish=v=>{result=v;d.close()};
     d.onclose=()=>{d.remove();resolve(result)};
     d.onkeydown=e=>e.stopPropagation();
     d.onclick=e=>{if(e.target!==d)return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()};
     d.append(head,body,actions);document.body.append(d);
     const focus=build(body,actions,finish);
     d.showModal();if(focus){focus.focus();focus.scrollIntoView({block:'nearest'})}
   });
 }
 function message(text,yes,mode,initial){
   return modal(mode==='alert'?'Dual Doc':mode==='prompt'?'Edit collection':'Confirm', (body,actions,finish)=>{
     body.append(el('p',text));
     const cancel=button('Cancel',()=>finish(null)),entry=el('input');
     const ok=button(yes,()=>finish(mode==='prompt'?entry.value:true));ok.className='ddAccept';
     if(mode==='prompt'){
       entry.value=initial;entry.setAttribute('aria-label',text);body.append(entry);
       entry.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)ok.click()};
     }
     if(mode!=='alert')actions.append(cancel);
     actions.append(ok);
     return mode==='prompt'?entry:mode==='alert'?ok:cancel;
   });
 }
 function choose(field){
   const label=field.getAttribute('aria-label')||field.labels?.[0]?.firstChild?.textContent.trim()||'Choose an option';
   return modal(label,(body,actions,finish)=>{
     actions.append(button('Cancel',()=>finish(null)));
     let focus;
     for(const opt of field.options){
       if(opt.hidden)continue;
       const b=button(opt.text,()=>finish(opt.value));b.disabled=opt.disabled;
       b.setAttribute('aria-pressed',opt.selected);if(opt.selected)focus=b;body.append(b);
     }
     body.onkeydown=e=>{
       if(!['ArrowUp','ArrowDown'].includes(e.key))return;
       e.preventDefault();const a=[...body.querySelectorAll('button:enabled')];
       a[(a.indexOf(e.target)+(e.key==='ArrowUp'?-1:1)+a.length)%a.length]?.focus();
     };
     return focus;
   });
 }
 function calendar(field){
   return modal('Choose date',(body,actions,finish)=>{
     let date=new Date(field.value+'T12:00:00');if(isNaN(date))date=new Date();
     date.setDate(1);
     const key=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
     function draw(delta){
       date.setMonth(date.getMonth()+delta);
       const header=el('header'),days=el('div');days.className='ddDays';
       header.append(button('‹',()=>draw(-1)),el('strong',date.toLocaleString(undefined,{month:'long',year:'numeric'})),button('›',()=>draw(1)));
       for(const name of ['Mo','Tu','We','Th','Fr','Sa','Su'])days.append(el('small',name));
       for(let i=0;i<(date.getDay()+6)%7;i++)days.append(el('span'));
       for(let d=new Date(date);d.getMonth()===date.getMonth();d.setDate(d.getDate()+1)){
         const v=key(d),b=button(d.getDate(),()=>finish(v));b.setAttribute('aria-pressed',v===field.value);days.append(b);
       }
       body.replaceChildren(header,days);
     }
     draw(0);actions.append(button('Cancel',()=>finish(null)),button('Today',()=>finish(key(new Date()))));
   });
 }
 const match=f=>f.matches?.('select:not([multiple]):enabled,input[type=date]:enabled');
 async function open(f){
   const v=await (f.tagName==='SELECT'?choose(f):calendar(f));
   if(!f.isConnected||v===null||f.value===v)return;
   f.value=v;
   for(const k of ['input','change'])f.dispatchEvent(new Event(k,{bubbles:true}));
 }
 document.addEventListener('mousedown',e=>{if(match(e.target))e.preventDefault()},true);
 document.addEventListener('click',e=>{if(match(e.target)){e.preventDefault();e.stopImmediatePropagation();open(e.target)}},true);
 document.addEventListener('keydown',e=>{
   if(match(e.target)&&['Enter',' ','ArrowDown','ArrowUp','F4'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();open(e.target)}
 },true);
 return {alert:t=>message(t,'OK','alert'),confirm:async(t,label='Continue')=>!!await message(t,label,'confirm'),prompt:(t,v='')=>message(t,'Done','prompt',v)};
})();
