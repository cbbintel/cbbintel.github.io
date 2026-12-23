// Only capture future events. Never derive a historical pick from a final score.
global.window=global;
const fs=require('node:fs');
for(const file of ['schedule-data','team-profiles','player-metrics','head-to-head-metrics','osa','pregame'])require('../'+file+'.js');
const forecast=OSA.model(CBB_DATA,CBB_PROFILES),book=window.OSABook;
const api='https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/';
async function get(path){
  const r=await fetch(api+path,{signal:AbortSignal.timeout(9000)});
  if(!r.ok)throw Error('ESPN '+r.status);
  return r.json();
}
async function run(){
  for(let i=0;i<2;i++){
    const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(new Date(Date.now()+86400000*i)).replaceAll('-','');
    const data=await get('scoreboard?groups=50&limit=500&dates='+date).catch(e=>console.warn(e.message));
    const queue=(data?.events||[]).filter(e=>e.status?.type?.state==='pre'&&Date.parse(e.date)>Date.now());
    async function worker(){
      while(queue.length){
        const e=queue.shift(),game=e.competitions[0],old=book[e.id]||{};
        const summary=await get('summary?event='+encodeURIComponent(e.id)).catch(()=>null);
        if(Date.parse(e.date)<=Date.now()||(summary?.header?.competitions?.[0]?.status?.type?.state||'pre')!=='pre')continue;
        book[e.id]={at:Date.now(),osa:forecast(game)||old.osa,dk:OSA.draft(game)||OSA.draft({...game,odds:summary?.pickcenter})||old.dk,espn:OSA.analytics(game,summary?.predictor)||old.espn};
      }
    }
    await Promise.all(Array.from({length:4},worker));
  }
  fs.writeFileSync('pregame.js','window.OSABook='+JSON.stringify(book)+';\n');
}
run().catch(err=>{console.error(err);process.exitCode=1});
