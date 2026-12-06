/* Use the current roster, including players with no collected statistics. */
(() => {
  'use strict';
  const esc=window.PlayerMetrics.esc,normalize=s=>String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const school=s=>({connecticut:'uconn',miami:'miamifl'}[normalize(s)]||normalize(s));
  const D=window.CBB_DATA||{},profiles=window.CBB_PROFILES||{},supp=window.CBB_SUPPLEMENTS||{},draft=window.CBB_DRAFT_PROJECTIONS||{};
  const rosters=new Map(),players=[];
  if(Number(profiles.season)===Number(D.meta?.season))for(const team of D.teams||[]){
    const raw=profiles.teams?.[team.id]?.roster?.data;
    if(Number(raw?.season?.year)!==Number(D.meta?.season)||!Array.isArray(raw.athletes))continue;
    const athletes=raw.athletes.flatMap(a=>a.items||[a]);
    const roster=[...new Map(athletes.filter(a=>a.id&&(a.displayName||a.fullName)).map(a=>[String(a.id),{id:String(a.id),name:a.displayName||a.fullName,team}])).values()];
    if(roster.length){rosters.set(String(team.id),roster);players.push(...roster);}
  }
  const recruitingAvailable=Number(supp.rosterRecruitsSeason)===Number(D.meta?.season)&&Array.isArray(supp.rosterRecruits)&&supp.rosterRecruits.length>0;
  const recruiting=recruitingAvailable?window.CBBRecruiting.match(players):new Map();
  const draftAvailable=Number(draft.year)===Number(D.meta?.season)&&draft.sources?.length===2&&Array.isArray(draft.players);
  function summary(team){
    const roster=rosters.get(String(team.id)),stars={3:0,4:0,5:0},picks=[];let rated=0;
    for(const p of roster||[]){const rating=recruiting.get(p.id);if(rating?.stars){rated++;if(rating.stars in stars)stars[rating.stars]++;}
      if(!draftAvailable)continue;
      const sameName=(roster||[]).filter(x=>normalize(x.name)===normalize(p.name));
      const matches=draft.players.filter(x=>normalize(x[0])===normalize(p.name)&&[team.name,team.kenpomName].some(n=>school(n)===school(x[1]))&&x.slice(2).length===2&&x.slice(2).every(n=>Number.isInteger(n)&&n>=1&&n<=60));
      if(sameName.length===1&&matches.length===1){const x=matches[0];picks.push({...p,tankathon:x[2],draftRoom:x[3],average:(x[2]+x[3])/2});}
    }
    return {total:roster?.length??null,rated,stars,picks:picks.sort((a,b)=>a.average-b.average),recruitingAvailable,draftAvailable};
  }
  function card(team){const s=summary(team),valid=s.total!==null&&s.recruitingAvailable;
    return '<div class="personnel-counts" aria-label="Historical high school recruiting stars">'+[5,4,3].map(n=>'<span>'+n+'-star <b>'+(valid&&s.rated?s.stars[n]:'—')+'</b></span>').join('')+'</div>'
      +'<p class="teamFact personnel-coverage">CBBD HS ratings: '+(valid?s.rated+'/'+s.total+' matched · '+(s.total-s.rated)+' unknown':'unavailable')+'</p>'
      +'<p class="teamFact draft-count">'+esc(draft.year||'Upcoming')+' draft consensus: <b>'+(s.total!==null&&s.draftAvailable?s.picks.length:'—')+'</b> · '+esc(draft.checked||'no snapshot')+'</p>';
  }
  function details(team){const s=summary(team);
    return '<div class="personnel-method"><p>HS star counts cover matched current roster members, not incoming commits. Historical CBBD composite ratings; unique full name and original school must match. Transfers and unmatched players may be missing. Zeros apply only to matched ratings. Collected '+esc(supp.rosterRecruitsUpdated||'unavailable')+'.</p>'
      +'<p><b>Draft consensus · '+esc(draft.year||'unavailable')+'</b>: current roster players appearing in both sources’ top 60; average of their two pick positions, equally weighted. Strict name and school matches only; spelling differences are excluded. This is a limited two-source consensus, not a guarantee of being drafted. Reviewed snapshot '+esc(draft.checked||'unavailable')+'; not a live feed.</p>'
      +(s.draftAvailable&&s.total!==null?(s.picks.length?'<ul>'+s.picks.map(p=>'<li><a href="player.html?id='+encodeURIComponent(p.id)+'&amp;team='+encodeURIComponent(team.id)+'">'+esc(p.name)+'</a> · mean pick '+p.average+' (Tankathon '+p.tankathon+' / NBA Draft Room '+p.draftRoom+')</li>').join('')+'</ul>':'<p>No verified two-source roster matches in this snapshot.</p>'):'<p>Draft or current roster coverage unavailable.</p>')
      +'<p>'+ (draft.sources||[]).map(s=>'<a href="'+esc(s.url)+'" target="_blank" rel="noopener noreferrer">'+esc(s.name)+'</a>'+(s.secondRound?' (<a href="'+esc(s.secondRound)+'" target="_blank" rel="noopener noreferrer">round 2</a>)':'')+' · '+esc(s.date)).join('<br>')+'</p></div>';
  }
  window.CBBPersonnel={summary,card,details};
})();
