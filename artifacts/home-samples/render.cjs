const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch({executablePath:chromium.executablePath()});const p=await b.newPage();p.on('pageerror',console.error)
for(const width of [1440,390,1180])for(const view of ['focus','agenda']){
await p.setViewportSize({width,height:width===390?844:940})
await p.goto(require('url').pathToFileURL(process.cwd()+'/index.html').href+'#'+view)
await p.waitForSelector('a.chosen[href="#'+view+'"]')
console.log(width,view,await p.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight,document.querySelector('.plan h2').offsetHeight]))
if(width!==1180)await p.screenshot({path:view+(width===390?'-mobile':'')+'.png',fullPage:true})
}
await p.locator('.task').first().click();await p.locator('dialog .btn').click();await p.locator('[href="#focus"]').click();await p.waitForSelector('.hero');console.log(await p.locator('header,.hero').allInnerTexts());await b.close()})()
