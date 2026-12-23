((root)=>{
  function model(data,profiles){
    const H=root.HeadToHeadMetrics, all=H.frames(data,profiles);
    const byId=new Map(all.map(f=>[String(f.team.id),f]));
    return game=>{
      const home=game.competitors.find(c=>c.homeAway==='home'),away=game.competitors.find(c=>c.homeAway==='away');
      if(!home||!away)return;
      const h=String(home.team.id),a=String(away.team.id),x=byId.get(h),y=byId.get(a);
      if(!x||!y)return;
      const f=H.forecast(x,y,all,{venue:game.neutralSite?'neutral':'a',advantage:3});
      if(!Number.isFinite(f.margin))return;
      return {scores:{[h]:Math.round(f.a),[a]:Math.round(f.b)},pick:f.margin>0?h:f.margin<0?a:null,line:Math.abs(f.margin)};
    };
  }
  function draft(game){
    const odds=game.odds?.find(o=>/draftkings/i.test(o.provider?.displayName||o.provider?.name||''));
    const match=odds?.details?.trim().match(/^(.+?)\s*[-−](\d+(?:\.\d+)?)$/);
    if(!match||!Number(match[2]))return;
    const team=game.competitors.find(c=>c.team.abbreviation===match[1]);
    if(team)return {pick:String(team.team.id),line:Number(match[2])};
  }
  function analytics(game,p){
    const num=p?.homeTeam?.gameProjection;
    if(num==null||num===''||!(+num>=0&&+num<=100))return;
    const h=game.competitors.find(c=>c.homeAway==='home')?.team.id,a=game.competitors.find(c=>c.homeAway==='away')?.team.id;
    if(!h||!a||(p.homeTeam.id!=null&&String(p.homeTeam.id)!==String(h)))return;
    return {pick:+num===50?null:String(+num>50?h:a),pct:{[h]:+num,[a]:100-num}};
  }
  function grade(game,p){
    const w=game.competitors.find(c=>c.winner===true),l=game.competitors.find(c=>c.winner===false);
    if(!w||!l||String(w.team.id)!==p?.pick)return 0;
    return Number(w.score)-Number(l.score)>p.line?2:1;
  }
  root.OSA={model,draft,analytics,grade};
})(globalThis);
