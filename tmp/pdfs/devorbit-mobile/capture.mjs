import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const manifest = JSON.parse(await readFile(new URL('./screens.json',import.meta.url),'utf8'));
const url = new URL('../../../output/mobile/DevOrbit-Mobile-Prototype.html',import.meta.url);
const all = manifest.groups.flatMap(group=>group.screens);
const requested = new Set(process.argv.slice(2));
const targets = requested.size ? all.filter(screen=>requested.has(screen.id)) : all;
const browser = await chromium.launch({headless:true,args:['--disable-gpu']});
const results = [];
const errors = [];

async function smoke() {
  const page = await browser.newPage({viewport:{width:392,height:844}});
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url.href+'?capture=1&s=today');
  const phone = page.locator('#phone');
  const tap = async name => phone.getByRole('button',{name,exact:typeof name==='string'}).click();
  const on = async id => assert.equal(await phone.getAttribute('data-screen'),id);
  await on('today');
  await tap('Continue session'); await on('day-plan');
  await tap(/Read the pattern/); await on('task');
  await tap(/Open the resource/); await on('pattern-reader');
  await tap('Back'); await on('task');
  await tap('Mark complete'); await on('day-complete');
  await tap('Next task'); await on('problem');
  await tap('Log attempt'); await on('attempt');
  await phone.getByLabel('What did you learn?').fill('Move left until the window is unique.');
  await tap('Save attempt'); await on('practice-history');
  await page.evaluate(()=>window.openDemoScreen('review'));
  await tap('Start review'); await tap('Reveal answer'); await tap('Good'); await on('review-done');
  await page.evaluate(()=>window.openDemoScreen('guest-copy'));
  await tap('Copy to my account'); await on('guest-copied');
  await tap('Go to Today'); await on('today');
  await page.evaluate(()=>window.openDemoScreen('reels'));
  await tap('Next story'); await on('reels-next');
  await page.close();
  console.log('Daily plan, attempt, recall, guest copy, and Reel navigation passed.');
}

async function capture(chunk) {
  const page = await browser.newPage({viewport:{width:392,height:844},deviceScaleFactor:2});
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url.href+'?capture=1&s=today');
  await page.evaluate(()=>document.fonts.ready);
  const phone = page.locator('#phone');
  for (const {id} of chunk) {
    await page.evaluate(id=>window.openDemoScreen(id),id);
    const shape = await phone.evaluate(element=>{
      const rect = element.getBoundingClientRect();
      const scroller = element.querySelector('.sheet .scroll') || element.querySelector('.scroll');
      return {id:element.dataset.screen,width:rect.width,height:rect.height,overflow:scroller.scrollHeight-scroller.clientHeight,
        heading:element.querySelector('h1')?.textContent || '',buttons:element.querySelectorAll('button').length};
    });
    assert.equal(shape.id,id);
    assert.deepEqual([shape.width,shape.height],[392,844]);
    assert.ok(shape.buttons>0);
    await phone.screenshot({path:fileURLToPath(new URL(`./screens/${id}.png`,import.meta.url)),animations:'disabled',caret:'hide'});
    results.push(shape);
  }
  await page.close();
}

async function compact() {
  const page = await browser.newPage({viewport:{width:320,height:800}});
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(url.href+'?capture=1&s=today');
  for (const {id} of all) {
    await page.evaluate(id=>window.openDemoScreen(id),id);
    const rect = await page.locator('#phone').boundingBox();
    const overflow = await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert.ok(rect.width<=320 && overflow<=1, `${id} overflows the narrow preview`);
  }
  await page.close();
  console.log('Checked every screen at 320px width.');
}

try {
  const slices = Array.from({length:4},(_,i)=>targets.filter((_,index)=>index%4===i));
  await Promise.all([smoke(),compact(),...slices.map(capture)]);
  assert.deepEqual(errors,[]);
  await writeFile(new URL('./capture-check.json',import.meta.url),JSON.stringify(results,null,2));
  console.log(`Captured ${results.length} mobile screens at 2×.`);
} finally { await browser.close(); }
