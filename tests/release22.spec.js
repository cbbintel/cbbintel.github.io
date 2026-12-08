const {test,expect}=require('@playwright/test');
const scoreboard=require('./fixtures/scoreboard.json');
test.beforeEach(async({page})=>{await page.route(/^https:\/\//,r=>r.abort());});
test('disagreement sorts both ways and keeps missing ranks last',async({page})=>{
  await page.goto('/index.html#disagreement');
  const read=()=>page.locator('#ranking-disagreement tbody tr').evaluateAll(rows=>rows.map(r=>r.cells[4].textContent).filter(s=>s!=='—').map(Number));
  let values=await read();expect(values).toEqual([...values].sort((a,b)=>b-a));
  await page.locator('#ranking-disagreement th').nth(4).getByRole('button').click();values=await read();expect(values).toEqual([...values].sort((a,b)=>a-b));
  await page.reload();values=await read();expect(values).toEqual([...values].sort((a,b)=>a-b));
});
test('schedule source, played scope, shared link and ledger KPIs agree',async({page})=>{
  await page.goto('/schedules.html?schedule-period=played&schedule-conference=ACC&schedule-source=bt#strength');
  const result=await page.evaluate(()=>({rows:shown,expected:CBB_DATA.data.filter(g=>conferenceOf(g[0])==='ACC'&&CBBAnalytics.completed(g)),metrics:stats(shown),count:shown.filter(g=>{const rank=CBBRanks.rank(g[2],'bt');return Number.isFinite(rank)&&rank<=25;}).length}));
  expect(result.rows).toEqual(result.expected);expect(result.metrics[3]).toBe(result.count);
  expect(await page.locator('#teamrows tr td:nth-child(3)').allTextContents()).toEqual(Array((await page.locator('#teamrows tr').count())).fill('ACC'));
  await expect(page.locator('#quick-metrics button').nth(1).locator('strong')).toHaveText(String(result.count));
  await page.getByRole('tab',{name:'Game ledger'}).click();await page.fill('#ledgerSearch','zz-no-match');await expect(page.locator('#quick-metrics button').first().locator('strong')).toHaveText('0');
  await page.getByRole('tab',{name:'Schedule strength'}).click();const download=page.waitForEvent('download');await page.locator('#analytics-strength').getByRole('button',{name:'Export this summary'}).click();expect((await download).suggestedFilename()).toBe('schedule-strength-0.csv');
});
test('conference records deduplicate opposite team perspectives',async({page})=>{
  await page.goto('/conferences.html');
  const result=await page.evaluate(()=>{const a=CBB_DATA.data.find(g=>CBBAnalytics.completed(g)&&CBB_DATA.teams.some(t=>t.name===g[2]&&t.conf!==CBB_DATA.teams.find(t=>t.name===g[0]).conf));const b=[...a];b[0]=a[2];b[2]=a[0];b[6]=(a[6][0]==='W'?'L':'W')+a[6].slice(1);const pairs=CBBAnalytics.conferenceMatchups([a,b]);return {count:pairs.length,games:pairs[0].games.length,total:pairs[0].wins+pairs[0].losses};});
  expect(result).toEqual({count:1,games:1,total:1});
});
test('real scoreboard fixture supports filters, pause, links and failure fallback',async({page})=>{
  let fail=false;await page.route('**/scoreboard?**',r=>fail?r.abort():r.fulfill({json:scoreboard}));
  await page.goto('/scores.html');await expect(page.locator('.live-score-card')).toHaveCount(scoreboard.events.length);
  for(const width of [1366,768,390,320]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();}
  await page.getByRole('button',{name:'Pause updates'}).click();await expect(page.getByRole('button',{name:'Resume updates'})).toBeVisible();
  await page.locator('#live-top25').check();const expected=scoreboard.events.filter(e=>e.competitions[0].competitors.some(c=>c.curatedRank?.current>=1&&c.curatedRank.current<=25)).length;await expect(page.locator('.live-score-card')).toHaveCount(expected);
  await page.locator('#live-top25').uncheck();fail=true;await page.getByRole('button',{name:'Refresh now'}).click();await expect(page.getByText(/displayed scores may be stale/)).toBeVisible();await expect(page.locator('.live-score-card')).toHaveCount(scoreboard.events.length);
});
test('team insights, physical roster fields and compact comparison fit',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/team.html?id=150');await expect(page.getByRole('heading',{name:'Latest result'})).toBeVisible();
  await page.getByRole('tab',{name:'Rankings',exact:true}).click();await expect(page.getByRole('img',{name:/Season rankings/})).toBeVisible();
  await page.getByRole('tab',{name:'Roster',exact:true}).click();await expect(page.locator('#enhancedRoster th').filter({hasText:'Height'})).toBeVisible();
  await page.getByRole('tab',{name:'School information'}).click();await expect(page.getByText('6,525 (fall 2025)')).toBeVisible();
  for(const width of [390,320]){await page.setViewportSize({width,height:844});for(const tab of await page.getByRole('tab').all()){await tab.click();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),await tab.textContent()).toBeTruthy();}}
  await page.setViewportSize({width:1366,height:768});await page.goto('/head-to-head.html?teams=150,153');await expect(page.locator('#comparisonAnalytics')).toBeVisible();await page.getByRole('button',{name:'Detailed table',exact:true}).click();await expect(page.locator('#comparisonMatrix')).toBeVisible();expect(await page.locator('#comparisonMatrix').evaluate(n=>n.getBoundingClientRect().top)).toBeLessThan(700);expect(errors).toEqual([]);
});
