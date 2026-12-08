const {test,expect}=require('@playwright/test');
test.beforeEach(async({page})=>{await page.route(/^https:\/\//,r=>r.abort());});
test('ranking headers preserve dates, sorting and column controls',async({page})=>{
  await page.goto('/index.html');
  await expect(page.locator('#head .rank-freshness')).toHaveCount(9);
  const header=page.locator('#head th').filter({has:page.getByRole('button',{name:'Sort by NET',exact:true})});
  await expect(header.locator('.rank-freshness')).toBeVisible();
  await expect(header.getByRole('link',{name:'NET',exact:true})).toHaveAttribute('href','https://www.ncaa.com/rankings/basketball-men/d1/ncaa-mens-basketball-net-rankings');
  await expect(page.locator('#head')).not.toContainText('Date unverified');
  await header.getByRole('button').click();await expect(header).toHaveAttribute('aria-sort','ascending');
  await header.getByRole('button').click();await expect(header).toHaveAttribute('aria-sort','descending');
  await expect(header.locator('.rank-freshness')).toBeVisible();
  await page.locator('#rankings-0').getByText('Columns',{exact:true}).click();
  await page.locator('#rankings-0').getByLabel('NET',{exact:true}).uncheck();await expect(header).toBeHidden();
  await page.locator('#rankings-0').getByLabel('NET',{exact:true}).check();await expect(header).toBeVisible();
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:900});
    const layout=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,overflow:[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth&&!e.closest('.cbb-table-scroll,.rank-scroll');}).map(e=>({tag:e.tagName,id:e.id,cls:e.className,right:e.getBoundingClientRect().right})).slice(0,20)}));
    expect(layout.scroll,JSON.stringify(layout)).toBeLessThanOrEqual(width);
  }
});
test('failed checks retain old as-of time and show a visible warning',async({page})=>{
  await page.route('**/ranking-data.js',r=>r.fulfill({contentType:'application/javascript',body:'window.CBB_RANKINGS={season:2027,teams:{"150":{net:14}},dates:{net:"2026-12-01"},sources:{net:{dataAsOf:"2026-12-01",lastChecked:"2026-12-08T14:00:00Z",lastSuccess:"2026-12-02T14:00:00Z",status:"error",error:"Source unavailable"}}};'}));
  await page.goto('/rankings.html');
  const state=await page.evaluate(()=>CBBFreshness.info('net',Date.parse('2026-12-08T15:00:00Z')));
  expect(state.status).toBe('Stale');expect(state.dateLine).toBe('As of Dec 1, 2026');
  expect(state.checkedLine).toContain('9:00 AM EST');
  await page.getByRole('button',{name:'Data & methodology'}).click();
  await page.getByText('Composite weights & source details',{exact:true}).click();
  await expect(page.locator('#source-health')).toContainText('Checked Dec 8');
});

