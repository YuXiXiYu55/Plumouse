const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const launch = require('../tools/chromium.cjs');
const url = pathToFileURL(path.resolve('ui/index.html')).href;

async function test() {
  const browser = await launch();
  try {
    const page = await browser.newPage({viewport:{width:1340,height:806}});
    page.setDefaultTimeout(3500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type()==='error') errors.push(m.text().slice(0,150)); });
    page.on('request', req => { if (!/^(file|data):/.test(req.url())) errors.push(req.url()); });
    await page.addInitScript(() => {
      const api = new EventTarget();
      window.sent = [];
      let config = null, trialMs=0;
      api.postMessage = request => {
        const {command}=request;
        window.sent.push(request);
        if (command==='apply' || command==='trial') {
          config=request.config; trialMs=command==='trial'?15000:0;
        }
        if (command==='keep') trialMs=0;
        if (command==='restore') { config=null; trialMs=0; }
        queueMicrotask(()=>api.dispatchEvent(new MessageEvent('message',{
          data:{config,trialMs,version:'1.0.1',hotkey:true}
        })));
      };
      window.chrome.webview = api;
    });
    const click = selector=>page.click(selector);
    const key = k=>page.keyboard.press(k);
    const text = selector=>page.textContent(selector);
    const last = ()=>page.evaluate(()=>window.sent.at(-1));
    const checked = async selector=>(await page.getAttribute(selector,'aria-checked'))==='true';
    const shot = name=>page.screenshot({path:'.build/'+name+'.png'});
    await page.goto(url);
    await page.waitForSelector('#hero svg');
    assert.equal(await text('#desktopState'),'仅预览');
    await click('#identity');
    assert.equal(await text('#version'),'v1.0.1');
    await key('Escape');
    await click('#settings'); await click('#calm'); await key('Escape');
    assert.equal(await checked('#trail'),false);
    assert.ok(await page.isDisabled('#trail'));
    await click('#settings'); await click('#calm'); await key('Escape');
    assert.equal(await checked('#trail'),true);
    for (const [i,name] of ['青锋','奶糖','幻蝶','流火'].entries()) {
      await key(String(i+1));
      assert.equal(await text('#name'),name);
      await click('#field');
      await page.waitForTimeout(100);
      assert.ok(await page.evaluate(()=>{
        const c=document.getElementById('fx');
        return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(n=>n>0);
      }));
    }
    await key('f'); await page.waitForSelector('#stage:is(.expand,:fullscreen)'); await key('f');
    await click('[data-tab=favorites]'); assert.ok(await page.isVisible('#empty'));
    await click('#empty button'); await click('[aria-label=收藏奶糖]');
    await click('[data-tab=favorites]'); assert.equal(await text('#count'),'1');
    await click('#themes .tile:not([hidden]) .theme');
    await click('.views [data-view=list]');await click('[data-tab=all]');
    await click('#effect');await click('#trail');assert.ok(await page.isDisabled('[data-power="1"]'));
    await click('#effect');await click('#trail');await click('[data-power="2"]');
    await click('#sound');await page.locator('#volume').press('End');
    await page.locator('#duration').press('Home'); await page.locator('#size').press('End');
    assert.equal(await text('#mode'),'实际大小 · 96 px');
    for (const mode of ['light','dark','sky','scene']) {
      await click('#background'); await click('#surfaces [data-bg='+mode+']');
      assert.equal(await page.getAttribute('#stage','data-bg'),mode);
    }
    await click('#save');await page.fill('#presetName','小爪子');await key('Enter');
    assert.equal((await last()).command,'ready','editing and saving must never activate desktop');
    await page.reload(); await page.waitForSelector('#hero svg');
    assert.equal(await text('#name'),'奶糖');assert.equal(await page.inputValue('#size'),'96');
    assert.equal(await page.inputValue('#volume'),'100');assert.equal(await page.inputValue('#duration'),'1');
    assert.ok(await page.isVisible('[aria-label=取消收藏奶糖]'));
    await click('#reset'); await key('4'); await click('[data-tab=saved]'); await click('#profiles .theme');
    await key('-');await click('#save');await page.fill('#presetName','小爪子');
    assert.equal(await text('#saveForm .primary'),'更新方案');await key('Enter');
    await click('#profiles .delete');assert.ok(await page.isVisible('#empty'));
    await click('#toast button');assert.equal(await text('#profiles small'),'奶糖 · 92 px');
    await click('[data-tab=all]'); await click('.views [data-view=grid]');
    await click('#shortcut');
    assert.deepEqual(await last(),{command:'trial',config:{
      theme:1,size:92,power:2,effects:true,trail:true,length:1,sound:true,volume:100,calm:false
    }});
    assert.match(await text('#desktopState'),/秒后恢复/);
    assert.equal(await text('#apply span'),'保留此指针');
    await click('#apply'); assert.deepEqual(await last(),{command:'keep'});
    assert.equal(await text('#apply span'),'恢复系统指针');
    await click('#background');await click('#surfaces [data-bg=dark]');
    assert.equal(await text('#apply span'),'恢复系统指针');
    await key('3'); assert.equal(await text('#apply span'),'更新到桌面');
    assert.match(await text('#desktopState'),/奶糖/);
    await click('#shortcut'); assert.equal((await last()).command,'restore');
    assert.equal(await text('#desktopState'),'仅预览');
    await click('#apply');await click('#shortcut');assert.equal((await last()).command,'tray');
    await click('#apply');assert.equal((await last()).command,'restore');
    await click('#settings');await click('#remember');await key('Escape');await page.reload();
    await page.waitForSelector('#hero svg');assert.equal(await text('#name'),'青锋');
    await click('[data-tab=saved]');assert.equal(await text('#count'),'1');await click('[data-tab=all]');
    console.log('PASS library, favorites, save/update/delete/undo, effects, motion, fullscreen, trial/apply/restore and local persistence');
    for (const [width,height] of [[1920,1080],[1366,768],[1280,720],[1152,700],[1024,640],[900,570],[848,558],[1234,796],[1150,666]]) {
      await page.setViewportSize({width,height});
      if (!await checked('#sound')) await click('#sound');
      await page.waitForTimeout(160);
      const data=await page.evaluate(()=>{
        const box=s=>document.querySelector(s).getBoundingClientRect();
        return {
          overflow:document.documentElement.scrollWidth-window.innerWidth,
          bottom:Math.round(box('aside').bottom),
          mismatch:Math.round(box('aside').bottom-box('#themes').bottom),
          headerGap:box('nav').left-box('.brand').right,
          hintGap:box('#play').left-box('.caption').right,
          buttonsFit:['#save','#apply','#shortcut'].every(s=>document.querySelector(s).scrollWidth<=box(s).width+1)
        };
      });
      if ([1280,900].includes(width)) await shot('layout-'+width);
      assert.ok(data.overflow===0 && data.headerGap>0 && data.hintGap>0 &&
        data.bottom<=height && data.buttonsFit && Math.abs(data.mismatch)<3,
        width+'x'+height+' '+JSON.stringify(data));
    }
    assert.deepEqual(errors,[]);
    console.log('PASS 9 desktop viewport sizes, no external requests or console errors');
  } finally { await browser.close(); }
}
test().catch(error=>{console.error(error);process.exitCode=1});
