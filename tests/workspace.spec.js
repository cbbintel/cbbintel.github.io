const {test,expect}=require('@playwright/test');
const {default:AxeBuilder}=require('@axe-core/playwright');

test.beforeEach(async({page})=>{
  // Deterministic offline UI checks; collected local data remains real.
  await page.route(/^https:\/\//,route=>route.abort());
});
test('data, filters, sorting, KPI and team drill-down, and exports',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/schedules.html');
  await expect(page.locator('#workspace-status')).toContainText('matching team-game entries');
  expect(await page.evaluate(()=>shown.length)).toBe(await page.evaluate(()=>CBB_DATA.data.length));
  await page.selectOption('#team','Duke');
  await page.locator('#more-filters').click();
  await page.selectOption('#month','early');
  await page.selectOption('#venue','Home');
  const result=await page.evaluate(()=>({actual:shown,expected:CBB_DATA.data.filter(g=>g[0]==='Duke'&&['11','12'].includes(g[1].slice(5,7))&&g[3]==='Home')}));
  expect(result.actual).toEqual(result.expected);
  await page.locator('#quick-metrics button').first().click();
  await expect(page.locator('#opponentDetails')).toBeVisible();
  await expect(page.locator('#detailTitle')).toContainText(String(result.actual.length)+' games');
  await page.keyboard.press('Escape');
  await page.locator('.team-drill').click();
  await expect(page.locator('#detailTitle')).toContainText('Duke');
  await page.keyboard.press('Escape');
  const downloadPromise=page.waitForEvent('download');
  await page.locator('#workspace-export').click();
  expect((await downloadPromise).suggestedFilename()).toBe('national-schedules.csv');
  await page.getByRole('tab',{name:'Game ledger'}).click();
  await page.fill('#ledgerSearch','zz-no-match');
  await expect(page.locator('#games')).toContainText('No matching games');
  await page.locator('#ledgerReset').click();
  await expect(page.locator('#games tr')).toHaveCount(result.actual.length);
  await page.locator('#ghead th').nth(2).getByRole('button').click();
  await expect(page.locator('#ghead th').nth(2)).toHaveAttribute('aria-sort','descending');
  const dates=await page.locator('#games tr td:nth-child(3)').allTextContents();
  expect(dates).toEqual([...dates].sort().reverse());
  const ledgerDownload=page.waitForEvent('download');await page.locator('#workspace-export').click();
  expect((await ledgerDownload).suggestedFilename()).toBe('filtered-game-ledger.csv');
  expect(errors).toEqual([]);
});
test('tabs, columns, density, preferences, health and keyboard accessibility',async({page})=>{
  await page.goto('/schedules.html');await page.selectOption('#team','Duke');
  await page.getByRole('tab',{name:'National schedules'}).focus();await page.keyboard.press('ArrowRight');
  await expect(page.locator('#panel-compare')).toBeVisible();
  await expect(page.locator('#panel-national')).toBeHidden();
  await expect(page.getByRole('combobox',{name:'First team'})).toHaveValue('Duke');
  await page.getByRole('tab',{name:'National schedules'}).click();
  await page.locator('#open-columns').click();await page.getByLabel('Record',{exact:true}).uncheck();await page.keyboard.press('Escape');
  await expect(page.locator('#thead th').nth(3)).toBeHidden();
  await page.selectOption('#display-density','comfortable');
  await page.locator('#toggle-navigation').click();
  await page.reload();
  await expect(page.locator('#team')).toHaveValue('Duke');await expect(page.locator('#display-density')).toHaveValue('comfortable');
  await expect(page.locator('#thead th').nth(3)).toBeHidden();await expect(page.locator('body')).toHaveClass(/nav-collapsed/);
  await page.locator('#open-health').click();await expect(page.locator('#fresh')).toContainText('updated');await expect(page.locator('#coverage')).toContainText('teams loaded');
  await page.keyboard.press('Escape');await expect(page.locator('#open-health')).toBeFocused();
  const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
  expect(results.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)}))).toEqual([]);
});
test('desktop, laptop and mobile fit; frozen team and header cells',async({page})=>{
  await page.goto('/schedules.html');
  if(process.env.CBB_SCREENSHOTS){for(const [name,width,height] of [['schedules-desktop',1440,1000],['schedules-mobile',390,844]]){await page.setViewportSize({width,height});await page.screenshot({path:require('node:path').join(process.env.CBB_SCREENSHOTS,name+'.png')});}await page.setViewportSize({width:1440,height:1000});}
  await page.selectOption('#team','top25');
  for(const width of [1920,1440,1366,768,390,320]){
    await page.setViewportSize({width,height:1080});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  }
  await page.setViewportSize({width:1440,height:1080});
  const scroll=page.locator('#panel-national .scroll');
  await scroll.evaluate(el=>{el.scrollLeft=500;el.scrollTop=200;});
  const rects=await page.evaluate(()=>{
    const box=document.querySelector('#panel-national .scroll').getBoundingClientRect();
    const team=document.querySelector('#teamrows tr td:nth-child(2)').getBoundingClientRect();
    const head=document.querySelector('#thead th:nth-child(2)').getBoundingClientRect();
    return {left:team.left-box.left,top:head.top-box.top};
  });
  expect(Math.abs(rects.left)).toBeLessThan(3);expect(Math.abs(rects.top)).toBeLessThan(3);
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator('#toggle-navigation')).toHaveAttribute('aria-expanded','false');
  await page.locator('#toggle-navigation').click();await expect(page.locator('#toggle-navigation')).toHaveAttribute('aria-expanded','true');
  await page.keyboard.press('Escape');await expect(page.locator('#toggle-navigation')).toHaveAttribute('aria-expanded','false');
});
test('shared navigation loads on all existing entry points',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const path of ['/index.html','/rankings.html','/head-to-head.html','/team.html?id=150','/player.html?id=5347090&team=150']){
    await page.goto(path);await expect(page.getByRole('navigation',{name:'Main navigation'})).toBeVisible();
    await expect(page.locator('.cbb-global a')).toHaveCount(6);
    await expect(page.locator('.brand-version')).toHaveText('2.2');
  }
  expect(errors).toEqual([]);
});
