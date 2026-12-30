// The CI smoke test supplies its own Chromium instance and running game server.
import { checkFarmActions } from './farm-checks.mjs';
import assert from 'node:assert/strict';
import { EN } from '../src/en.js';

export async function checkLayout(browser, url) {
  await checkFarmActions(browser,url);
  // Both languages have to fit: the browser's language picks the one the game starts in.
  for (const [width, height, locale] of [[1024,768,'hr-HR'],[1400,860,'hr-HR'],[1024,768,'en-US'],[1400,860,'en-US']]) {
    const t = text => locale === 'hr-HR' ? text : EN[text];
    const page = await browser.newPage({ viewport:{width,height}, locale });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.setDefaultTimeout(15000);
    try {
      await page.goto(url + '?nointro');
      await page.waitForSelector('#farmer-name');
      await page.evaluate(() => document.fonts.ready);
      async function visible(selector) {
        const item = page.locator(selector).last();
        await item.waitFor({state:'visible'});
        const issue = await item.evaluate(node => {
          const r = node.getBoundingClientRect();
          if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) return 'viewport';
          for (let p=node.parentElement; p; p=p.parentElement) {
            const b = p.getBoundingClientRect();
            if (getComputedStyle(p).overflowY !== 'visible' && (r.top < b.top-1 || r.bottom > b.bottom+1)) return p.id || p.className;
          }
          const hit = document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          return node.contains(hit) || hit?.contains(node) ? null : 'covered by ' + hit?.outerHTML.slice(0,90);
        });
        assert.equal(issue,null,width+' '+selector+' '+issue);
      }
      async function panel(root,header,last) {
        await visible(header);
        await page.locator(last).last().scrollIntoViewIfNeeded();
        await visible(last);
        await visible(header);
        assert.ok(await page.locator(root).evaluate(n => n.scrollWidth <= n.clientWidth+1),root+' horizontal overflow');
      }
      await panel('#creator','#creator-title','#start-farm');
      await page.click('#start-farm');
      await visible('#first-action');
      await page.click('#first-dismiss');
      // The parking, its frame and the non-interactive tooltip must fit together.
      for (const zoom of [1,2,3,4]) {
        const point=await page.evaluate(async z=>{
          const {LOT}=await import('/src/world.js');
          const r=devFarm.renderer;
          Object.assign(devFarm.state.farmer,{x:LOT.x,y:LOT.y-1});
          r.setZoom(z);
          r.resize();
          devFarm.redraw();
          const a=r.worldToCanvas(LOT.x*32+16,LOT.y*32+16);
          const canvas=document.querySelector('#world').getBoundingClientRect();
          return [canvas.left+a.x,canvas.top+a.y];
        },zoom);
        await page.mouse.move(...point);
        await page.waitForFunction(name=> {
          const card=document.querySelector('#hover-card');
          return !card.hidden && card.textContent.includes(name);
        },t('Parking'));
        assert.equal(await page.locator('#hover-frame').count(),0);
        assert.ok(await page.evaluate(async ()=>{
          const {LOT}=await import('/src/world.js');
          const [map,card]=['#world','#hover-card'].map(q=>document.querySelector(q).getBoundingClientRect());
          const a=devFarm.renderer.worldToCanvas(LOT.x*32,LOT.y*32);
          const b=devFarm.renderer.worldToCanvas(LOT.x*32+64,LOT.y*32+64);
          const frame={left:map.left+a.x,right:map.left+b.x,top:map.top+a.y,bottom:map.top+b.y};
          return [card,frame].every(r=>r.left>=map.left && r.right<=map.right && r.top>=map.top && r.bottom<=map.bottom) &&
            (card.bottom<=frame.top || card.top>=frame.bottom || card.left>=frame.right || card.right<=frame.left) &&
            getComputedStyle(document.querySelector('#world')).cursor==='pointer';
        }),width+' parking at zoom '+zoom);
      }
      await page.mouse.move(1,1);
      await page.evaluate(()=>{devFarm.renderer.setZoom(1);devFarm.renderer.resize();});

      await page.evaluate(() => {
        const s = devFarm.state;
        s.day=20;
        s.roadmap.hintDay=20;
        s.market.van=s.market.worker=s.market.stall=true;
        s.coop.built=true;
        s.coop.hens=3;
        s.online.channels.webshop=true;
        s.online.orders=Array.from({length:5},(_,i)=>({
          id:100+i,who:'Obitelj iz Zagreba '+i,crop:'carrot',tier:3,kg:6,due:s.day,items:[],packed:false,pay:850
        }));
        s.levels.backpack=3;
        s.bag=Array.from({length:16},(_,i)=>({id:'crop:carrot:'+(i%5+1),n:10}));
        devFarm.redraw();
      });
      await page.click('#settings-btn');
      await visible('#set-level');
      await page.locator('#reset').scrollIntoViewIfNeeded();
      await visible('#reset');
      await page.click('#playlog');
      await panel('#road-dialog','#road-dialog h2','#road-dialog button');
      await page.click('#road-dialog button:last-child');
      await page.evaluate(()=>{ document.querySelector('#settings').hidden=true; });
      await page.click('#phone-btn');
      assert.equal(await page.locator('.phone-tabs button:visible').count(),8);
      assert.ok(await page.evaluate(()=>['#phone','.overlays','#phone-home'].every(q=>{
        const n=document.querySelector(q);
        return n.scrollHeight<=n.clientHeight+1 && n.scrollWidth<=n.clientWidth+1;
      })),width+' phone home without scroll');
      await page.click('[data-tab=orders]');
      assert.equal(await page.locator('.phone-order').count(),5);
      assert.ok(await page.locator('#phone-orders').evaluate(n=>n.scrollWidth<=n.clientWidth+1 && n.scrollHeight>n.clientHeight));
      await page.locator('.phone-order').last().scrollIntoViewIfNeeded();
      await page.keyboard.press('Escape');
      // The delivery filters show only their own goods, fit the phone and work while the game is paused.
      await page.click('[data-tab=shop]');
      const all=await page.locator('.catalog-row').count();
      await page.locator('#phone-shop').evaluate(n=>{n.scrollTop=n.scrollHeight;});
      await visible('.shop-filters');
      await page.click('.shop-filters >> text='+t('Alati'));
      assert.deepEqual(await page.locator('#phone-shop .catalog-head').allInnerTexts(),[t('Alati')]);
      assert.equal(await page.locator('.catalog-row').count(),3);
      assert.ok(await page.locator('#phone-shop').evaluate(n=>n.scrollTop===0 && n.scrollWidth<=n.clientWidth+1));
      await page.click('#pause-btn');
      await page.waitForFunction(()=>document.querySelector('#pause-btn').getAttribute('aria-pressed')==='true');
      await page.click('#phone-btn');
      await page.click('[data-tab=shop]');
      const orders=()=>page.evaluate(()=>devFarm.state.orders.length);
      const before=await orders();
      await page.click('.shop-filters >> text='+t('Sjeme'));
      assert.ok((await page.innerText('#phone-shop .catalog-head')).startsWith(t('Sjeme')));
      await page.locator('.catalog-row .step').last().click({force:true});
      assert.equal(await orders(),before,'no ordering while paused');
      await page.click('.shop-filters >> text='+t('Sve'));
      assert.equal(await page.locator('.catalog-row').count(),all);
      await page.click('#pause-btn');
      await page.click('#phone-btn');
      await page.click('[data-tab=guide]');
      const topics=await page.locator('.guide-topic').count();
      for (let i=0;i<topics;i++) {
        await page.locator('.guide-topic').nth(i).click();
        const title=await page.innerText('#guide-list h3');
        assert.ok(await page.evaluate(()=>['#phone-guide','.overlays'].every(q=>{
          const n=document.querySelector(q);
          return n.scrollWidth<=n.clientWidth+1 && (q==='#phone-guide' || n.scrollHeight<=n.clientHeight+1);
        }) && document.querySelector('#phone-guide').scrollTop===0),width+' handbook '+title);
        await page.keyboard.press('Escape');
        await visible('#phone-back');
        assert.ok(await page.locator('.guide-topic').nth(i).isVisible(),'Esc goes back to the list');
      }
      await page.keyboard.press('Escape');
      await page.click('[data-tab=gigs]');
      await panel('#phone','.phone-title','#phone-close');
      await page.click('#phone-close');
      await page.evaluate(()=>{devFarm.ui.panel='house';devFarm.redraw();});
      await panel('#home','#home header strong','#home-close');
      await page.click('#home-toggle');
      await visible('#home-bag #bag .slot:last-child');
      await page.click('#home-close');
      await page.evaluate(()=>{devFarm.ui.panel='workbench';devFarm.redraw();});
      await panel('#desk','#desk-title','#desk-close');
      await page.click('#desk-toggle');
      await visible('#desk-bag #bag .slot:last-child');
      await page.click('#desk-close');
      for (const place of ['market','chest','stand','coop','bag']) {
        await page.evaluate(k => {
          devFarm.ui.bagOpen=k==='bag';
          devFarm.ui.panel=k==='bag'?null:k;
          devFarm.redraw();
        },place);
        if (place==='market') {
          await page.evaluate(()=>devFarm.say('Paketi su spremni.'));
          assert.equal(await page.locator('#bubble').evaluate(n=>getComputedStyle(n).visibility),'hidden');
          assert.equal(await page.locator('.town .web-stock').count(),5);
          assert.equal(await page.locator('.town section').count(),3);
          await visible('#panel .close');
          for (let i=1;i<=3;i++) await visible('.town section:nth-child('+i+') .primary');
          assert.ok(await page.evaluate(()=>{
            const get=q=>document.querySelector(q);
            return ['.overlays','#panel','.town','#bag-card'].every(q=>{
              const n=get(q);
              return n.scrollHeight<=n.clientHeight+1 && n.scrollWidth<=n.clientWidth+1;
            }) && get('#panel').getBoundingClientRect().bottom<=get('#bag-card').getBoundingClientRect().top;
          }),width+' town columns and bag');
        } else if (place!=='bag') await panel('#panel','#panel > .panel-head h2','#panel button:visible');
        assert.equal(await page.locator('#bag .slot').count(),16);
        assert.ok(await page.locator('#bag-card').evaluate(n=>n.scrollHeight<=n.clientHeight+1 && n.scrollWidth<=n.clientWidth+1),place+' full bag '+width);
        await panel('#bag-card','#bag-card .card-title','#bag-card button:visible');
      }
      await page.evaluate(() => {
        devFarm.ui.bagOpen=false;
        devFarm.state.clock=1559;
        devFarm.skip(1);
      });
      await page.waitForSelector('.toast');
      await page.waitForSelector('#bubble');
      await page.waitForTimeout(300);
      async function checkNotes() {
        const result = await page.evaluate(() => {
          const wrap=document.querySelector('.world-wrap').getBoundingClientRect();
          const nodes=[...document.querySelectorAll('#toasts .toast, #bubble')];
          const boxes=nodes.map(n=>n.getBoundingClientRect());
          return nodes.length>=3 && nodes.length<=4 && nodes.every((n,i)=>{
            const b=boxes[i];
            return b.width>0 && b.height>0 && b.left>=wrap.left && b.top>=wrap.top &&
              b.right<=wrap.right && b.bottom+(n.id==='bubble'?8:0)<=wrap.bottom && n.scrollWidth<=n.clientWidth+1 &&
              n.scrollHeight<=n.clientHeight+(n.id==='bubble'?8:1) && boxes.slice(i+1).every(c=>
                b.right<=c.left || b.left>=c.right || b.top>=c.bottom || b.bottom+(n.id==='bubble'?8:0)<=c.top);
          });
        });
        if (!result) console.log(await page.evaluate(()=>[...document.querySelectorAll('.world-wrap,#toasts .toast,#bubble')].map(n=>[n.id,n.getBoundingClientRect().toJSON(),n.clientWidth,n.scrollWidth,n.clientHeight,n.scrollHeight])));
        assert.ok(result,width+' clipped or overlapping notifications');
      }
      await checkNotes();
      await page.evaluate(()=>{devFarm.state.farmer.x=0;devFarm.state.farmer.y=0;});
      await page.waitForTimeout(550);
      await checkNotes();
      await page.evaluate(()=>{devFarm.state.farmer.x=47;devFarm.state.farmer.y=27;});
      await page.waitForTimeout(550);
      await checkNotes();
      await page.evaluate(()=>{
        const s=devFarm.state;
        s.day=59;
        s.clock=1559;
        s.roadmap.hintDay=59;
        devFarm.skip(1);
      });
      await page.waitForSelector('#road-dialog .fair-row');
      assert.equal(await page.innerText('#hud-day'),'60');
      assert.equal(await page.innerText('#fair-day'),t('SAJAM'));
      assert.equal(await page.locator('.toast:visible, #bubble:visible').count(),0);
      await panel('#road-dialog','#road-dialog h2','#road-dialog button');
      assert.deepEqual(errors,[]);
      console.log('layout ok',width,height,locale);
    } finally {
      await page.close();
    }
  }
}
