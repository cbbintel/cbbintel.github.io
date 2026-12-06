const {test,expect}=require('@playwright/test');
test.beforeEach(async({page})=>{await page.clock.setFixedTime(new Date('2026-12-06T15:00:00Z'));await page.route(/^https:\/\//,r=>r.abort());});
test('directories have one clear navigation and compact favorites control',async({page})=>{
  for(const [path,active] of [['teams.html','Teams'],['players.html','Players'],['conferences.html','Conferences'],['scores.html','Scores'],['team.html?id=150','Teams'],['player.html?id=4873209&team=150','Players']]){
    await page.goto('/'+path);const nav=page.getByRole('navigation',{name:'Main navigation'});
    await expect(nav.locator('[aria-current=page]')).toHaveText(active);
    await expect(nav.getByRole('link',{name:'Players',exact:true})).toHaveCount(1);
    await expect(page.locator('.directory-tools a[href="teams.html"],.directory-tools a[href="players.html"]')).toHaveCount(0);
  }
  await page.goto('/teams.html');const box=page.getByRole('checkbox',{name:'Favorites only'});
  const size=await box.boundingBox();expect(size.width).toBe(16);expect(size.height).toBe(16);
  await page.locator('#directory-table tbody tr').first().getByRole('button').click();await box.check();
  await expect(page.locator('#directory-table tbody tr')).toHaveCount(1);
  for(const width of [1920,1366,768,390,320]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await expect(box).toBeVisible();}
});
test('comparison expansion stays synchronized for two through four teams',async({page})=>{
  await page.goto('/head-to-head.html?teams=150,153');const details=page.locator('.personnel-details');
  await details.first().locator('summary').click();await expect(page.locator('.personnel-details[open]')).toHaveCount(2);
  await page.selectOption('#compareCount','4');await expect(page.locator('.personnel-details[open]')).toHaveCount(4);
  await details.last().locator('summary').click();await expect(page.locator('.personnel-details[open]')).toHaveCount(0);
  await details.nth(1).locator('summary').focus();await page.keyboard.press('Enter');await expect(page.locator('.personnel-details[open]')).toHaveCount(4);
  await details.first().locator('summary').click();await page.selectOption('#compareCount','3');await expect(details).toHaveCount(3);await expect(page.locator('.personnel-details[open]')).toHaveCount(0);
  await page.selectOption('#compareCount','2');await expect(page.locator('.personnel-counts:not(.draft-rounds)')).toHaveCount(2);
  await expect(page.locator('.draft-count').first()).toContainText('2027 draft consensus');
  for(const count of ['2','4']){await page.selectOption('#compareCount',count);for(const width of [1366,768,390,320]){await page.setViewportSize({width,height:768});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();}}
});
test('personnel counts use full roster, reject uncertain matches and guard stale seasons',async({page})=>{
  await page.goto('/head-to-head.html');
  await page.evaluate(()=>{
    const team={id:'test',name:'Test School'};
    window.CBB_DATA={meta:{season:2027},teams:[team]};
    window.CBB_PROFILES={season:2027,teams:{test:{roster:{data:{season:{year:2027},athletes:['Five','Four','Three','Unknown'].map((name,i)=>({id:String(i),displayName:name}))}}}}};
    window.CBB_SUPPLEMENTS={rosterRecruitsSeason:2027,rosterRecruits:[['Five',5],['Four',4],['Three',3]].map(([name,stars])=>({name,stars,committedTo:{name:'Test School'}}))};
    window.CBB_DRAFT_PROJECTIONS={year:2027,checked:'2026-12-06',sources:[{id:'espn',date:'2026-12-03',depth:60,status:'verified'},{id:'vecenie',date:'2026-11-24',depth:30,status:'verified'},{id:'wasserman',date:'2026-11-17',depth:60,status:'verified'}],players:[['Five','Test School',10,20,30],['Four','Wrong School',1,1,1],['Three','Test School',2,null,null]]};
  });
  await page.addScriptTag({url:'/comparison-personnel.js'});
  const summary=()=>page.evaluate(()=>CBBPersonnel.summary(CBB_DATA.teams[0]));
  let s=await summary();expect(s.total).toBe(4);expect(s.rated).toBe(3);expect(s.stars).toEqual({'3':1,'4':1,'5':1});expect(s.picks.map(p=>[p.name,p.average])).toEqual([['Five',20]]);
  expect(s.watch.map(p=>p.name)).toEqual(['Three']);
  await page.evaluate(()=>{CBB_SUPPLEMENTS.rosterRecruitsSeason=2026;CBB_DRAFT_PROJECTIONS.year=2026;});await page.addScriptTag({url:'/comparison-personnel.js'});
  s=await summary();expect(s.recruitingAvailable).toBeFalsy();expect(s.draftAvailable).toBeFalsy();expect(s.picks).toEqual([]);
  const card=await page.evaluate(()=>CBBPersonnel.card(CBB_DATA.teams[0]));expect(card).toContain('5-star <b>—</b>');expect(card).toContain('Round 1 <b>—</b>');
  await page.evaluate(()=>{CBB_PROFILES.teams.test.roster.data.athletes=[];});await page.addScriptTag({url:'/comparison-personnel.js'});expect((await summary()).total).toBeNull();
});

test('draft coverage treats missing picks, stale sources and future dates honestly',async({page})=>{
  await page.goto('/head-to-head.html?teams=150,153');
  let s=await page.evaluate(()=>CBBPersonnel.summary(CBB_DATA.teams.find(t=>String(t.id)==='150')));
  expect(s.activeSources).toBe(3);expect(s.picks.find(p=>p.name==='Patrick Ngongba II').positions).toEqual([15,null,8]);
  expect(s.watch.some(p=>p.name==='Dame Sarr')).toBeTruthy();
  await page.evaluate(()=>{CBB_DRAFT_PROJECTIONS.sources[1].date='2026-12-07';});
  await page.addScriptTag({url:'/comparison-personnel.js'});
  s=await page.evaluate(()=>CBBPersonnel.summary(CBB_DATA.teams.find(t=>String(t.id)==='150')));
  expect(s.activeSources).toBe(2);expect(s.draftAvailable).toBeTruthy();
  await page.clock.setFixedTime(new Date('2027-02-10T15:00:00Z'));
  await page.addScriptTag({url:'/comparison-personnel.js'});
  s=await page.evaluate(()=>CBBPersonnel.summary(CBB_DATA.teams.find(t=>String(t.id)==='150')));
  expect(s.activeSources).toBe(0);expect(s.draftAvailable).toBeFalsy();expect(s.picks).toEqual([]);
});

test('star pills open all rating groups and return to the same comparison',async({page})=>{
  await page.goto('/head-to-head.html?teams=150,153');const pill=page.locator('[data-personnel-team="150"][data-personnel-kind="stars"][data-personnel-group="5"]');
  await pill.click();const panel=page.getByRole('dialog',{name:'Duke · High-school stars'});await expect(panel).toBeVisible();
  for(const n of [5,4,3])await expect(panel.locator('#personnel-group-'+n)).toContainText(n+'-star players');
  const expected=await page.evaluate(()=>CBBPersonnel.summary(CBB_DATA.teams.find(t=>String(t.id)==='150')));
  for(const n of [5,4,3])expect(await panel.locator('#personnel-group-'+n).locator('..').locator('li').count()).toBe(expected.stars[n]);
  expect((await new (require('@axe-core/playwright').default)({page}).include('#personnel-panel').analyze()).violations).toEqual([]);
  for(const width of [1366,768,390,320]){await page.setViewportSize({width,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await expect(panel.getByRole('button',{name:'← Back to comparison'})).toBeInViewport();}
  await page.keyboard.press('Escape');await expect(panel).not.toBeVisible();await expect(pill).toBeFocused();expect(new URL(page.url()).searchParams.get('teams')).toBe('150,153');
});

test('either draft pill opens both rounds with mean picks and excludes single-source players',async({page})=>{
  await page.goto('/head-to-head.html');
  await page.evaluate(()=>{const team={id:'fixture',name:'Round Test'};CBB_DATA={meta:{season:2027},teams:[team]};CBB_PROFILES={season:2027,teams:{fixture:{roster:{data:{season:{year:2027},athletes:['First','Second','Watch','Boundary'].map((displayName,i)=>({id:String(i),displayName}))}}}}};CBB_DRAFT_PROJECTIONS.players=[['First','Round Test',10,20,30],['Second','Round Test',40,null,50],['Watch','Round Test',12,null,null],['Boundary','Round Test',30,null,31]];});
  await page.addScriptTag({url:'/comparison-personnel.js'});
  await page.evaluate(()=>{document.querySelector('#compareCards').innerHTML=CBBPersonnel.card(CBB_DATA.teams[0]);});
  await expect(page.locator('[data-personnel-kind="draft"][data-personnel-group="1"]')).toHaveText('Round 1 1');
  await expect(page.locator('[data-personnel-kind="draft"][data-personnel-group="2"]')).toHaveText('Round 2 2');
  for(const n of [1,2]){const pill=page.locator('[data-personnel-kind="draft"][data-personnel-group="'+n+'"]');await pill.click();const panel=page.locator('#personnel-panel');await expect(panel).toBeVisible();
    await expect(panel.locator('#personnel-group-1').locator('..')).toContainText('Consensus pick #20');
    await expect(panel.locator('#personnel-group-2').locator('..')).toContainText('Consensus pick #45');
    await expect(panel.locator('#personnel-group-2').locator('..')).toContainText('Consensus pick #30.5');
    await expect(panel.getByRole('heading',{name:'Single-source watchlist'})).toBeVisible();
    await panel.getByRole('button',{name:'← Back to comparison'}).click();await expect(pill).toBeFocused();
  }
});
