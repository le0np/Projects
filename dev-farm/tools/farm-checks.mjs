import assert from 'node:assert/strict';

export async function checkFarmActions(browser,url) {
  const page=await browser.newPage({viewport:{width:1400,height:860},locale:'hr-HR'});
  try {
    await page.goto(url+'?nointro');
    await page.click('#start-farm');
    await page.click('#first-dismiss');
    const plot=await page.evaluate(async()=>{
      const s=devFarm.state;
      const {PLOT_ORDER}=await import('/src/world.js');
      Object.assign(s.upgrades,{replant:true,sowplan:true,drone:true});
      s.drone.cool=100;
      s.seeds.carrot=3;
      const i=PLOT_ORDER.a[0];
      Object.assign(s.plots[i],{crop:'radish',progress:1,growDays:3,wetDays:1});
      return i;
    });
    const openPlan=async()=>{
      await page.evaluate(()=>{devFarm.ui.panel='house';devFarm.redraw()});
      await page.click('[aria-label=Laptop]');
      await page.getByText('Otvori plan',{exact:true}).click();
    };
    const cell=page.locator('[data-plot="'+plot+'"]');
    await openPlan();
    await page.click('[data-brush=carrot]');
    await cell.click();
    await page.reload();
    await page.waitForFunction(()=>!!window.devFarm);
    await page.evaluate(()=>devFarm.skip(0));
    await openPlan();
    assert.equal(await cell.getAttribute('data-crop'),'carrot');
    const replanted=await page.evaluate(i=>{
      const s=devFarm.state;
      devFarm.ui.panel=null;
      s.drone.cool=0;
      devFarm.redraw();
      devFarm.skip(40);
      return s.plots[i].crop;
    },plot);
    assert.equal(replanted,'carrot');
    await page.evaluate(i=>{
      const s=devFarm.state;
      s.upgrades.drone=false;
      Object.assign(s.plots[i],{crop:'radish',progress:1,growDays:3,wetDays:1});
      s.energy=2;
      s.bag.fill(null);
      s.bag[0]={id:'jar',n:3};
      s.coop.built=true;
      s.coop.eggs=4;
      s.hives=[{x:30,y:8,honey:3,days:0,acc:0}];
      devFarm.redraw();
    },plot);
    await page.keyboard.press('b');
    await page.waitForFunction(()=>document.querySelector('#bubble').textContent.includes('Broj mjesta za obilazak: 3'));
    const result=await page.evaluate(i=>{
      const s=devFarm.state;
      for(let t=0;t<100 && s.farmer.job;t++) devFarm.skip(1);
      return {crop:s.plots[i].crop,honey:s.hives[0].honey,eggs:s.coop.eggs,
        bag:s.bag.filter(Boolean)};
    },plot);
    assert.equal(result.crop,null);
    assert.equal(result.honey,0);
    assert.equal(result.eggs,4);
    assert.ok(result.bag.some(it=>it.id.startsWith('crop:radish:') && it.n>0));
    assert.ok(result.bag.some(it=>it.id.startsWith('crop:honey:') && it.n===3));
    assert.ok(result.bag.every(it=>!it.id.startsWith('crop:egg:') && it.id!=='jar'));
    await page.waitForFunction(()=>/Nemam više snage.*2 od 3/.test(document.querySelector('#bubble').textContent),null,{timeout:20000});
  } finally { await page.close(); }
}
