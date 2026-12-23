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
    for(const o of game.odds||[]){
      if(!/draft\s*kings/i.test([o.provider?.name,o.provider?.displayName].join(' ')))continue;
      const match=String(o.details||'').trim().match(/^(.+?)\s*[-−](\d+(?:\.\d+)?)$/);
      for(const c of game.competitors){
        const side=c.homeAway, closing=o.pointSpread?.[side]?.close?.line;
        if(closing!=null&&Number(String(closing).replace('−','-'))<0)
          return {pick:String(c.team.id),total:Number.isFinite(o.overUnder)?o.overUnder:undefined,line:Math.abs(Number(String(closing).replace('−','-')))};
        if(match&&Number(match[2])&&[c.team.abbreviation,c.team.shortDisplayName,c.team.displayName].includes(match[1]))
          return {pick:String(c.team.id),total:Number.isFinite(o.overUnder)?o.overUnder:undefined,line:Number(match[2])};
        if(!game.closingOnly&&o[side+'TeamOdds']?.favorite===true&&Number(o.spread))
          return {pick:String(c.team.id),total:Number.isFinite(o.overUnder)?o.overUnder:undefined,line:Math.abs(Number(o.spread))};
      }
    }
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
