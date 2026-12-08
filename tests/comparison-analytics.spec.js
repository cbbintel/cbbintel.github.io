const {test,expect}=require('@playwright/test');
const AxeBuilder=require('@axe-core/playwright').default;
test.beforeEach(async({page})=>{await page.route(/^https:\/\//,r=>r.abort());await page.goto('/head-to-head.html?teams=150,61#comparison');});
test('comparison math handles direction, ties, zero denominators and missing coverage',async({page})=>{
 const result=await page.evaluate(()=>{const A=ComparisonAnalytics;const f={s:{avgTurnovers:10,avgOffensiveRebounds:10,avgDefensiveRebounds:20,freeThrowsAttempted:20,fieldGoalsAttempted:60,freeThrowPct:75,avgAssists:15,avgSteals:6,avgBlocks:4},score:{papg:60},efg:55};const field=Array.from({length:25},()=>structuredClone(f));const missing=structuredClone(f);missing.efg=null;missing.score.papg=null;return {weights:A.factors.reduce((s,r)=>s+r.weight,0),high:A.percentile(3,[1,2,3]),low:A.percentile(1,[1,2,3],true),tie:A.percentile(2,[2,2,2]),zero:A.ratio(1,0),unknown:A.ratio(null,10),full:A.model([f,f],field),partial:A.model([f,missing],field)};});
 expect(result.weights).toBe(100);expect(result.high).toBeCloseTo(result.low);expect(result.tie).toBe(50);expect(result.zero).toBeNull();expect(result.unknown).toBeNull();expect(result.full.scores).toEqual([50,50]);expect(result.partial.weight).toBe(60);expect(result.partial.scores).toEqual([null,null]);
});
test('stat bars work for two to four teams, category changes and narrow screens',async({page})=>{
 const host=page.locator('#comparisonAnalytics');await expect(host.getByRole('heading',{name:'Ten-factor matchup strengths'})).toBeVisible();
 await expect(host.locator('[data-stat="ppg"]')).toContainText('Duke');await expect(host.locator('[data-stat="ppg"]')).toContainText('Georgia');await expect(host.locator('[data-stat="twoPointFieldGoalPct"]')).toBeVisible();
 await host.getByText('Explore all ten factors and weights',{exact:true}).click();await expect(host.locator('.analytics-factors .analytics-row')).toHaveCount(10);
 for(const count of ['3','4']){await page.locator('#compareCount').selectOption(count);await expect(host.locator('[data-stat="ppg"] .analytics-team')).toHaveCount(Number(count));}
 await page.locator('#compareCategory').selectOption('shooting');await expect(host.locator('[data-stat="ppg"]')).toHaveCount(0);await expect(host.locator('[data-stat="twoPointFieldGoalPct"]')).toBeVisible();
 for(const width of [1920,1366,768,390,320]){await page.setViewportSize({width,height:900});expect(await host.evaluate(el=>el.getBoundingClientRect().right<=innerWidth)).toBeTruthy();}
 await page.locator('#compareCategory').selectOption('all');await host.getByText('Explore all ten factors and weights',{exact:true}).click();
 expect((await new AxeBuilder({page}).include('#comparisonAnalytics').analyze()).violations).toEqual([]);
});
