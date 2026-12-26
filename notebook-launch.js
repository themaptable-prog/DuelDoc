(() => {
  const dialog=document.getElementById('notebookDialog');
  const link=document.getElementById('openNotebook');
  const copy=document.getElementById('copyToNotebook');
  const message=document.getElementById('notebookMessage');
  let endpoint=null, transfer=null, timer;
  document.getElementById('btnNotebook').onclick=async()=>{
    dialog.showModal();
    link.hidden=copy.hidden=true;
    message.textContent='Connecting…';
    try {
      const response=await fetch('./notebook-url.json',{cache:'no-store'});
      const config=await response.json();
      if(!config.url){
        message.textContent='The site owner needs to connect the Cloudflare notebook. Follow CLOUD-SETUP.md in the release.';
        return;
      }
      endpoint=new URL(config.url);
      if(endpoint.protocol!=='https:' || endpoint.username || endpoint.password || endpoint.pathname!=='/') throw new Error();
      link.href=endpoint.href;
      link.hidden=copy.hidden=false;
      message.textContent='Private notes open in your encrypted notebook. Copy active document keeps the original draft on this device.';
    } catch {message.textContent='The online notebook is unavailable. Check your connection and try again.';}
  };
  copy.onclick=()=>{
    const pane=document.querySelector('.active-pane');
    const title=pane.querySelector('.pane-header span').textContent, body=pane.querySelector('textarea').value;
    if(new TextEncoder().encode(body).length>256*1024){
      message.textContent='This document is larger than the 256 KiB notebook limit.';return;
    }
    const nonce=crypto.randomUUID();
    const popup=window.open(endpoint.origin+'/#import='+nonce,'_blank');
    if(!popup){message.textContent='Allow this tab to open the notebook, then try again.';return;}
    clearTimeout(timer);
    transfer={popup,nonce,origin:endpoint.origin,title,body};
    timer=setTimeout(()=>{transfer=null;},20*60*1000);
    message.textContent='Keep this tab open. Unlock the notebook and choose Save note to store the copy.';
  };
  window.addEventListener('message',event=>{
    if(!transfer || event.source!==transfer.popup || event.origin!==transfer.origin ||
       event.data?.type!=='dueldoc-request-draft' || event.data.nonce!==transfer.nonce) return;
    const {title,body,nonce}=transfer;
    transfer.popup.postMessage({type:'dueldoc-draft',title,body,nonce},transfer.origin);
    transfer=null;clearTimeout(timer);
  });
})();
