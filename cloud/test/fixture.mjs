// D1's small prepared-statement interface over real SQLite for local functional tests.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function fixture() {
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys=ON;');
  sqlite.exec(readFileSync(new URL('../migrations/0001_notebooks.sql',import.meta.url),'utf8'));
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
  const env={DB:db,IDENTITY_SECRET:'local-functional-test-only',RESEND_API_KEY:'local',MAIL_FROM:'test@example.test',EDITOR_ORIGIN:'https://editor.example.test'};
  const mailbox=[];
  const mailer=async(_url,options)=>{
    const message=JSON.parse(options.body);
    mailbox.push({to:message.to[0],link:message.text.trim().split('\n').at(-1)});
    return new Response('{}',{status:200});
  };
  return {sqlite,env,mailbox,mailer};
}
