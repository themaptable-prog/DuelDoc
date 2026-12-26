import {api} from './common.js';
const status=document.querySelector('#status'), button=document.querySelector('#approve');
const code=document.querySelector('#code'), back=document.querySelector('#back');
let activeToken='';
async function readLink() {
  const token=location.hash.slice(1);
  activeToken=token;
  history.replaceState(null,'',location.pathname);
  code.textContent='';button.hidden=back.hidden=true;button.disabled=false;
  status.textContent='Checking sign-in link…';
  try {
    const result=await api('approval','POST',{token});
    if(token!==activeToken) return;
    code.textContent=result.code;
    status.textContent='Compare this code with the device where you entered your email. Approve only your own request.';
    button.hidden=false;
  } catch(e) {if(token===activeToken) status.textContent=e.message;}
}
button.onclick=async()=>{
  button.disabled=true;
  const token=activeToken;
  try {
    await api('approve','POST',{token});
    if(token!==activeToken) return;
    code.textContent='';button.hidden=true;back.hidden=false;
    status.textContent='Approved. Return to the device that requested sign-in. You can close this page.';
  } catch(e) {if(token===activeToken){status.textContent=e.message;button.disabled=false;}}
};
window.addEventListener('hashchange',readLink);
readLink();
