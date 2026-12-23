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
async function recover(){
  const fixtures=[[401920874,2885,2681,false],[401928827,195,2523,false],[401920578,46,41,false],[401929173,167,68,true]];
  const missing=fixtures.filter(([id])=>!book[id]?.osa&&!book[id]?.replay);
  if(!missing.length)return;
  const ref='c01c7380a836c9ee40c0d3fd6dbb1ed9ed6227a7';
  const git=(...args)=>require('node:child_process').execFileSync('git',args,{encoding:'utf8',maxBuffer:150000000,timeout:60000});
  git('fetch','--no-tags','--depth=1','origin',ref);
  const read=path=>{const s=git('show',ref+':'+path);return JSON.parse(s.slice(s.indexOf('{'),s.lastIndexOf('}')+1))};
  const data=read('schedule-data.js'),profiles=read('team-profiles.js');
  if(Date.parse(data.meta.updated)>=Date.parse('2026-12-23T18:00Z'))throw Error('Wrong snapshot');
  const replay=OSA.model(data,profiles);
  for(const [id,a,h,neutralSite] of missing){
    const game={neutralSite,competitors:[{homeAway:'away',team:{id:a}},{homeAway:'home',team:{id:h}}]};
    const pick=replay(game);
    if(pick)book[id]={...book[id],replay:pick,sourceDate:data.meta.updated};
  }
}
async function run(){
  await recover().catch(err=>console.warn('Replay failed',err.message.slice(0,120)));
  for(let i=0;i<2;i++){
    const date=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(new Date(Date.now()+86400000*i)).replaceAll('-','');
    const data=await get('scoreboard?groups=50&limit=500&dates='+date).catch(e=>console.warn(e.message));
    const completed=(data?.events||[]).filter(e=>e.status?.type?.completed&&book[e.id]&&(!book[e.id].dk||!book[e.id].espn));
    for(const e of completed.slice(0,40)){
      const result=await get('summary?event='+encodeURIComponent(e.id)).catch(()=>null);
      const game=e.competitions[0],record=book[e.id];
      if(!result)continue;
      record.closing=OSA.draft({...game,closingOnly:true,odds:result.pickcenter||[]})||record.closing;
      record.predictor=OSA.analytics(game,result.predictor)||record.predictor;
    }
    const queue=(data?.events||[]).filter(e=>e.status?.type?.state==='pre'&&Date.parse(e.date)>Date.now());
    async function worker(){
      while(queue.length){
        const e=queue.shift(),game=e.competitions[0],old=book[e.id]||{};
        const summary=await get('summary?event='+encodeURIComponent(e.id)).catch(()=>null);
        if(Date.parse(e.date)<=Date.now()||(summary?.header?.competitions?.[0]?.status?.type?.state||'pre')!=='pre')continue;
        if(old.at&&old.at>=Date.parse(e.date))continue;
        book[e.id]={at:Date.now(),osa:forecast(game)||old.osa,dk:OSA.draft(game)||OSA.draft({...game,odds:summary?.pickcenter})||old.dk,espn:OSA.analytics(game,summary?.predictor)||old.espn};
      }
    }
    await Promise.all(Array.from({length:4},worker));
  }
  fs.writeFileSync('pregame.js','window.OSABook='+JSON.stringify(book)+';\n');
}
run().catch(err=>{console.error(err);process.exitCode=1});
