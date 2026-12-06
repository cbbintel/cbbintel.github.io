/* Conservative cross-provider matching: unique full name AND original school. */
(() => {
  const normalize=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  window.CBBRecruiting={match(players){
    const byName=new Map(),rosterNames=new Map(),result=new Map();
    for(const p of players){const key=normalize(p.name);if(!rosterNames.has(key))rosterNames.set(key,new Set());rosterNames.get(key).add(p.id);}
    for(const r of window.CBB_SUPPLEMENTS?.rosterRecruits||[]){const key=normalize(r.name);if(!byName.has(key))byName.set(key,[]);byName.get(key).push(r);}
    for(const p of players){const key=normalize(p.name),matches=byName.get(key)||[];
      if(matches.length!==1||rosterNames.get(key).size!==1)continue;
      const r=matches[0],school=normalize(r.committedTo?.name);
      if(!school||![p.team.name,p.team.kenpomName].filter(Boolean).some(n=>normalize(n)===school))continue;
      result.set(p.id,{rank:Number.isFinite(r.ranking)&&r.ranking>0?r.ranking:null,stars:Number.isFinite(r.stars)&&r.stars>=1&&r.stars<=5?r.stars:null,year:r.year});
    }
    return result;
  }};
})();
