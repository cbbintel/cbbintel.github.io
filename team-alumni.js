(() => {
  const U=CBBUI,id=new URLSearchParams(location.search).get('id'),data=window.CBB_PRO_ALUMNI;if(!id||!data)return;
  const root=U.el('details'),summary=U.el('summary','NBA alumni & current season salaries'),body=U.el('div');root.append(summary,body);document.getElementById('overview').append(root);
  const players=data.players.filter(p=>p.collegeId===id),salaried=players.filter(p=>Number.isFinite(p.salary)),money=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
  body.append(U.el('p',players.length+' NBA roster players · '+(data.season-1)+'–'+String(data.season).slice(-2)+' listed salaries: '+(salaried.length?money(salaried.reduce((s,p)=>s+p.salary,0)):'unavailable')+' · Salary coverage '+salaried.length+'/'+players.length),U.el('p',data.note+' Collected '+data.updated+'. G League and overseas coverage is not available in this feed.','note'));
  body.append(U.table(['Player','Current team','Status','Experience (years)','Season salary'],players.map(p=>{const a=U.el('a',p.name);a.href='https://www.espn.com/nba/player/_/id/'+encodeURIComponent(p.id);const salary=U.el('span',Number.isFinite(p.salary)?money(p.salary):'—');if(Number.isFinite(p.salary))salary.dataset.sortValue=p.salary;return [a,p.team,p.status,p.experience,salary];}),{key:'team-nba-alumni'}));
})();
