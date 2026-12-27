// First use on an explicitly trusted browser only. The server stores only a proof.
import {generateCode,importCode,deviceKey,seal} from './keys.js';
import {rememberCode,recalledCode} from './transfer.js';
import {api} from './common.js';
export async function provision(account){
  return navigator.locks.request('dueldoc-create-'+account,async()=>{
    const state=await api('me');
    if(state.state!=='signed-in'||state.account!==account||state.proof)return null;
    // Reuse a durable record on a retry. Never overwrite an existing record here.
    let record=await deviceKey(account,'get');
    if(!record){
      const wrapped=await rememberCode(account,generateCode());
      await deviceKey(account,'put',wrapped);
      record=await deviceKey(account,'get');
    }
    if(!record?.local)throw Error('Unable to store a key here. Use manual setup.');
    const code=await recalledCode(account,record);
    const key=await importCode(code);
    const proof=await seal(key,[account,'vault'],'DuelDoc notebook v1');
    try{await api('vault','POST',{proof},account)}
    catch(e){if(e.status===409)return null;throw e}
    return {code,key,proof};
  });
}
