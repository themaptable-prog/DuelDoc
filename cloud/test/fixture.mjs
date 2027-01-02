// D1's small prepared-statement interface over real SQLite for local functional tests.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function fixture() {
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys=ON;');
  sqlite.exec(readFileSync(new URL('../migrations/0001_notebooks.sql',import.meta.url),'utf8'));
  sqlite.exec(readFileSync(new URL('../migrations/0002_device_transfers.sql',import.meta.url),'utf8'));
  sqlite.exec(readFileSync(new URL('../migrations/0003_email_unlock.sql',import.meta.url),'utf8'));
  sqlite.exec(readFileSync(new URL('../migrations/0004_receipts_and_links.sql',import.meta.url),'utf8'));
  sqlite.exec(readFileSync(new URL('../migrations/0005_collaboration.sql',import.meta.url),'utf8'));
  sqlite.exec(readFileSync(new URL('../migrations/0006_shopping.sql',import.meta.url),'utf8'));
  sqlite.exec(readFileSync(new URL('../migrations/0007_product_search.sql',import.meta.url),'utf8'));
  sqlite.exec(readFileSync(new URL('../migrations/0008_editor.sql',import.meta.url),'utf8'));
  const db={
    prepare(sql) {
      return {bind(...args){
        const stmt=sqlite.prepare(sql);
        return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})};
      }};
    },
    batch(statements) {
      sqlite.exec('BEGIN');
      try {const results=statements.map(q=>q.run());sqlite.exec('COMMIT');return results;}
      catch(e){sqlite.exec('ROLLBACK');throw e;}
    }
  };
  const env={DB:db,NOTEBOOK_WRAP_KEY:Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("hex"),IDENTITY_SECRET:'local-functional-test-only',GMAIL_SENDER_OAUTH:JSON.stringify({sender:'themaptable@gmail.com',client_id:'local',client_secret:'fixture',refresh_token:'test-refresh'}),EDITOR_ORIGIN:'https://editor.example.test'};
  const mailbox=[];
  const mailer=async(_url,options)=>{
    if(_url==='https://oauth2.googleapis.com/token') return Response.json({access_token:'test-access'});
    if(_url!=='https://gmail.googleapis.com/gmail/v1/users/me/messages/send' || options.headers.Authorization!=='Bearer test-access') throw new Error('Unexpected mail destination');
    const raw=Buffer.from(JSON.parse(options.body).raw,'base64url').toString();
    mailbox.push({to:/^To: <([^>]+)>/m.exec(raw)[1],link:raw.trim().split('\r\n').at(-1),raw});
    return new Response('{}',{status:200});
  };
  return {sqlite,env,mailbox,mailer};
}
