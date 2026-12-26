// Standalone desktop regression. Playwright and the browser are test tools only.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const name = 'LXPackParallax';
const pageFile = path.resolve(process.argv[2] || path.join(__dirname,'..',name+'.html'));
const captureDir = process.argv[4];
async function check(channel) {
 const b = await chromium.launch({channel,headless:true});
 try {
  const ctx = await b.newContext({locale:'zh-CN',offline:true,viewport:{width:1440,height:900},colorScheme:'light',reducedMotion:'reduce',acceptDownloads:true});
  const p = await ctx.newPage(), failures = [];
  p.setDefaultTimeout(7500);
  p.on('pageerror',e=>failures.push(e.message));
  p.on('request',r=>{if(/^https?:/i.test(r.url())) failures.push('External request')});
  const click = selector=>p.locator(selector).first().click();
  const text = selector=>p.locator(selector).first().innerText();
  const current = ()=>p.locator('html').getAttribute('lang');
  const capture = async key=>{
   await p.evaluate(()=>document.fonts.ready);
   await p.waitForTimeout(200);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Desktop page overflow');
   if(captureDir) {
    fs.mkdirSync(captureDir,{recursive:true});
    await p.screenshot({path:path.join(captureDir,name+'-'+key+'.png')});
   }
  };
  const locale = async id=>{
   await p.locator('#'+id).press('Enter');
   await p.waitForFunction(x=>document.documentElement.lang === x,id==='en'?'en':'zh-CN');
   assert.equal(await p.locator('#'+id).getAttribute('aria-pressed'),'true');
  };
  await p.goto(pathToFileURL(pageFile).href);
  assert.equal(await current(),'en','Use English on the first visit regardless of the system locale');
  assert((await p.title()).includes(name));
  await p.waitForTimeout(320);
  await capture('en');
assert.match(await text('#drop0'),/Choose current file/);
  await click('#demo0');
  assert.equal(await p.locator('#rows details').count(),5);
  assert.match(await text('#overview'),/Fog Harbor/);
  assert(!/[\u3400-\u9ffe]/u.test(await text('#results')));
  await click('#rows summary');
  await p.waitForSelector('details[open] pre');
  assert.match(await text('#rows'),/Project ID/);
  await capture('action');
  await click('[data-kind=rename]');
  await p.fill('#search','river');
  await click('#rows summary');
  await locale('zh');
  assert.equal(await p.locator('#search').inputValue(),'river');
  assert.equal(await p.locator('#rows details[open]').count(),1);
  assert.match(await text('#rows'),/更名/);
  assert.match(await text('details[open] pre'),/项目编号/);
  await click('#demo1');
  assert.match(await text('#warnings'),/兼容性/);
  await capture('zh');
  await click('#demo2');
  await click('#filesTab');
  await locale('en');
  assert.equal(await p.locator('#filesTab').getAttribute('aria-pressed'),'true');
  const [d]=await Promise.all([p.waitForEvent('download'),click('#export')]);
  const report=fs.readFileSync(await d.path(),'utf8');
  assert.match(report,/LXPackParallax/);
  assert.match(report,/my-notes.jar/);
  assert(!/[\u3400-\u9ffe]|https:|LXPackDelta/u.test(report));
  await click('#leave');
  await p.locator('#file0').setInputFiles({name:'broken.mrpack',mimeType:'application/zip',buffer:Buffer.from('no data')});
  await p.waitForSelector('#error0');
  assert.match(await text('#error0'),/ZIP/);
  await locale('zh');
  assert.match(await text('#error0'),/换|重新|重选/);
  assert.equal(await current(),'zh-CN');
  await p.reload();
  assert.equal(await current(),'zh-CN','Remember the language');
  await locale('en');
  await p.reload();
  assert.equal(await current(),'en','Remember English when selected again');
  for(const [w,h] of [[1280,720],[1024,720],[760,500]]) {
   await p.setViewportSize({width:w,height:h});
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Desktop window overflow at '+w);
  }
  await ctx.close();
  const blocked=await b.newContext({offline:true,locale:'zh-CN'});
  const fresh=await blocked.newPage();
  fresh.on('pageerror',e=>failures.push(e.message));
  await fresh.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Disabled','SecurityError')}}));
  await fresh.goto(pathToFileURL(pageFile).href);
  assert.equal(await fresh.locator('html').getAttribute('lang'),'en');
  await fresh.locator('#zh').click({timeout:5000});
  assert.equal(await fresh.locator('html').getAttribute('lang'),'zh-CN');
  await blocked.close();
  assert.deepEqual(failures,[]);
  console.log('PASS',name,channel,b.version(),'offline desktop workflow, language retention, storage unavailable');
 } finally {await b.close()}
}
(async()=>{for (const c of process.argv[3]?[process.argv[3]]:['msedge','chrome'])await check(c)})().catch(e=>{console.error(e);process.exitCode=1});
