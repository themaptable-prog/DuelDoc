// This page and its script are deliberately outside the service worker cache.
const button=document.getElementById('refresh'), status=document.getElementById('status');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function repair(){
  const result=await fetch('/api/version',{cache:'no-store',signal:AbortSignal.timeout(10000)});
  const {release}=await result.json();
  if(!result.ok || !release) throw Error();
  const own=worker=>worker?.scriptURL===location.origin+'/sw.js';
  const root=location.origin+'/';
  const matches=reg=>reg.scope===root && [reg.active,reg.waiting,reg.installing].every(w=>!w || own(w));
  const current=await navigator.serviceWorker.getRegistration(root);
  if(current && !matches(current))throw Error();
  const reg=await navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'});
  if(!matches(reg))throw Error();
  if(!reg.installing && !reg.waiting)await reg.update();
  for(let i=0;i<300;i++){
    if(!matches(reg))throw Error();
    if(reg.waiting) reg.waiting.postMessage({type:'DUELDOC_APPLY',appId:root,release});
    if(!reg.installing && !reg.waiting && own(reg.active) && reg.active.state==='activated') break;
    await wait(100);
  }
  if(!own(reg.active) || reg.active.state!=='activated')throw Error();
  const channel=new MessageChannel();
  const success=await new Promise(resolve=>{
    const timer=setTimeout(()=>resolve(false),30000);
    channel.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data===true);};
    reg.active.postMessage({type:'REFRESH_SHELL',release},[channel.port2]);
  });
  channel.port1.close();
  if(!success) throw Error();
  status.textContent='App files refreshed to v'+release+'. Reopen the editor when you’re ready.';
}
button.onclick=async()=>{
  button.disabled=true;
  status.textContent='Checking the notebook service and downloading app files…';
  try{await repair();}
  catch{status.textContent='Could not refresh. Check the connection to notebook.themaptable.com and try again. Keep your site data.';}
  finally{button.disabled=false;}
};
