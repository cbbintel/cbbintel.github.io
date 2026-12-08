const {test,expect}=require('@playwright/test');
const {default:AxeBuilder}=require('@axe-core/playwright');
const pathModule=require('node:path');
test.beforeEach(async({page})=>{await page.route(/^https:\/\//,r=>r.abort());});
test('all workspaces, responsive fit and accessibility',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const path of ['/index.html','/team.html?id=150','/player.html?id=5347090&team=150','/head-to-head.html','/teams.html','/players.html','/scores.html','/conferences.html']){
    await page.goto(path);await expect(page.locator('.brand-version')).toHaveText('2.2');
    if(process.env.CBB_SCREENSHOTS&&['/index.html','/team.html?id=150'].includes(path)){await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:pathModule.join(process.env.CBB_SCREENSHOTS,path.includes('team')?'team-desktop.png':'rankings-desktop.png')});}
    for(const width of [1920,1366,768,390,320]){await page.setViewportSize({width,height:900});const overflow=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth?[]:[...document.querySelectorAll('body *')].filter(n=>!n.closest('.scroll,.stats-scroll,.comparisonScroll')&&n.getBoundingClientRect().right>innerWidth).slice(0,15).map(n=>({tag:n.tagName,id:n.id,classes:n.className,right:n.getBoundingClientRect().right})).concat([{documentWidth:document.documentElement.scrollWidth}]));expect(overflow,path+' at '+width).toEqual([]);}
    await page.setViewportSize({width:1440,height:1000});
    for(const tab of await page.getByRole('tab').all()){await tab.click();await expect(tab).toHaveAttribute('aria-selected','true');}
    const a=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(a.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})),path).toEqual([]);
  }expect(errors).toEqual([]);
});
test('rankings weights, filters, disagreement and table preferences',async({page})=>{
  await page.goto('/index.html');await page.fill('#q','Duke');await expect(page.locator('#body tr')).toHaveCount(1);
  const expected=await page.evaluate(()=>{const t=CBBRanks.ts.find(t=>t.name==='Duke'),r=['kp','bt','bpi','em','cbbd_adj'].map(k=>CBBRanks.val(t,k)).filter(Number.isFinite);return Math.max(...r)-Math.min(...r);});
  await page.getByRole('tab',{name:'Ranking disagreement'}).click();await expect(page.locator('#ranking-disagreement tbody tr')).toHaveCount(1);await expect(page.locator('#ranking-disagreement tbody td').nth(4)).toHaveText(String(expected));
  await page.getByRole('tab',{name:'Rankings',exact:true}).click();await page.locator('.rank-scroll').evaluate(n=>n.scrollLeft=400);expect(await page.locator('#body tr td:nth-child(2)').evaluate(n=>Math.abs(n.getBoundingClientRect().left-n.closest('.scroll').getBoundingClientRect().left-88))).toBeLessThan(4);
  await page.locator('.rank-scroll').locator('..').getByText('Columns',{exact:true}).click();await page.getByLabel('Record',{exact:true}).uncheck();await expect(page.locator('#body td').nth(3)).toBeHidden();
  await page.fill('#q','');await expect(page.locator('#body tr').first().locator('td').nth(3)).toBeHidden();
  await page.getByRole('button',{name:'Data & methodology'}).click();await page.locator('#config summary').click();await page.locator('#weights select').first().selectOption('0');expect(await page.evaluate(()=>CBBRanks.cfg.kp)).toBe(0);await page.keyboard.press('Escape');await page.locator('#resetWeights').click();expect(await page.evaluate(()=>CBBRanks.cfg.kp)).toBe(1);
});
test('search, directories, favorites and Back to Team',async({page})=>{
  await page.goto('/teams.html');await page.fill('#directory-search','Duke');await expect(page.locator('#directory-results tbody tr')).toHaveCount(1);await page.getByRole('button',{name:'Favorite Duke',exact:true}).click();await page.reload();await page.getByLabel('Favorites only').check();await expect(page.locator('#directory-results')).toContainText('Duke');
  await page.getByRole('button',{name:'Search schools and players'}).click();await page.fill('#global-search','Duke');await expect(page.locator('.search-results a').first()).toHaveText('Duke');await expect(page.locator('.search-results a[href^="player.html"]').first()).toBeVisible();await page.locator('.search-results a[href^="player.html"]').first().click();await expect(page.getByRole('link',{name:'← Back to Team'})).toHaveAttribute('href','team.html?id=150');await page.getByRole('link',{name:'← Back to Team'}).click();await expect(page.locator('#name')).toHaveText('Duke');
  await page.getByRole('tab',{name:'Roster',exact:true}).click();await page.fill('#advancedPlayerSearch','zz-no-match');await expect(page.locator('#advancedPlayers')).toContainText('No players match');
  const playerId=await page.evaluate(()=>CBB_PLAYERS.rosters['150'][0]);await page.goto('/player.html?id='+playerId);await expect(page.getByRole('link',{name:'← Back to Team'})).toHaveAttribute('href','team.html?id=150');
});
test('schedule analytics respect filters and collected ranks',async({page})=>{
  await page.goto('/schedules.html');await page.selectOption('#team','Duke');await page.locator('#more-filters').click();await page.selectOption('#venue','Away');await page.getByRole('tab',{name:'Schedule strength'}).click();
  const expected=await page.evaluate(()=>{const a=CBB_DATA.data.filter(g=>g[0]==='Duke'&&g[3]==='Away'),v=a.map(g=>g[5]).filter(Number.isFinite);return {games:a.length,avg:Math.round(v.reduce((s,n)=>s+n,0)/v.length*10)/10};});
  await expect(page.locator('#analytics-strength tbody tr')).toHaveCount(1);await expect(page.locator('#analytics-strength tbody td').nth(2)).toHaveText(String(expected.games));await expect(page.locator('#analytics-strength tbody td').nth(4)).toHaveText(String(expected.avg));
  await page.getByRole('tab',{name:'Venue analysis'}).click();await expect(page.locator('#analytics-venues tbody td').nth(2)).toHaveText(String(expected.games));
  await page.goto('/scores.html');const playedDate=await page.evaluate(()=>CBB_DATA.data.filter(g=>g[0]==='Duke'&&CBBAnalytics.completed(g)).map(g=>g[1]).sort().at(-1));await page.locator('#score-date').fill(playedDate);await expect(page.locator('#directory-results tbody tr').first().locator('.score-team-winner')).toHaveCount(1);await expect(page.locator('#directory-results tbody tr').first().locator('.score-team-loser')).toHaveCount(1);await page.fill('#directory-search','Duke');const names=await page.locator('#directory-results tbody tr').allTextContents();expect(names.every(s=>s.includes('Duke'))).toBeTruthy();
});

