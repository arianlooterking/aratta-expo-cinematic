// Runs the backup program against a small stand-in database: node scripts/cloudflare-backup/try.mjs
import http from 'node:http';
const { default: w } = await import('./worker.js');
const T={companies:2500,secret:3,empty:0,audit_log:11378,a1:1000,a2:1001,a3:5};
const row=i=>({id:String(i).padStart(6,'0'),name:'شرکت '+i}); let fail=1, out=0;
const s=http.createServer((q,r)=>{out++;const u=new URL(q.url,'http://x');const J=(o,c=200,h={})=>{r.writeHead(c,{'content-type':'application/json',...h});r.end(JSON.stringify(o))};
 if(q.headers.apikey!=='k')return J({},401);
 if(u.pathname==='/rest/v1/')return J({definitions:{...Object.fromEntries(Object.keys(T).map(k=>[k,{properties:{id:{}}}])),totals:{properties:{sum:{}}}}});
 if(u.pathname==='/auth/v1/admin/users')return J({users:[{id:1}]});
 const t=u.pathname.split('/').pop(); if(t==='secret')return J({},403); if(t==='companies'&&fail-->0)return J({},503);
 const o=+u.searchParams.get('offset'), l=+u.searchParams.get('limit'); const a=[]; for(let i=o;i<Math.min(o+l,T[t]);i++)a.push(row(i));
 J(a,200,{'content-range':(a.length?`${o}-${o+a.length-1}`:'*')+'/'+T[t]})}).listen(0,async()=>{
 const kv=new Map(); const env={SUPABASE_URL:'http://localhost:'+s.address().port,SUPABASE_SECRET_KEY:'k',BACKUPS:{put:async(k,v,o)=>kv.set(k,{v:typeof v==='string'?v:await new Response(v).text(),o}),get:async k=>kv.has(k)?JSON.parse(kv.get(k).v):null}};
 for(const day of ['2027-01-01','2027-01-02'])for(let i=0;i<5;i++){let p;const b=out;await w.scheduled({scheduledTime:Date.parse(`${day}T23:3${i*2}:00Z`)},env,{waitUntil:x=>p=x});await p;console.log(day,i,'outside requests',out-b);}
 let bad=0; for(const [t,n] of Object.entries(T)){ if(t==='secret')continue; const ids=new Set(); for(const [k,x] of kv) if(k.startsWith(`daily/2027-01-01/${t}/`)) JSON.parse(x.v).forEach(r=>ids.add(r.id)); if(ids.size!==n){bad++;console.log('WRONG',t,ids.size,n);} }
 console.log('wrong tables',bad,'keys',kv.size,[0,1,2,3,4].map(i=>kv.get('latest/'+i).v).join('\n'));
 console.log(kv.get('daily/2027-01-01/companies/3').o,kv.get('daily/2027-01-02/companies/3').o,(await w.fetch()).status); s.close();});
