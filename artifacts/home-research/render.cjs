const {chromium}=require("playwright");
(async()=>{const b=await chromium.launch({executablePath:chromium.executablePath()});try{
const p=await b.newPage();p.on("pageerror",console.error);p.setDefaultTimeout(3000)
for(const width of [1440,390,820,320])for(const view of ["path","practice","digest"]){
await p.setViewportSize({width,height:width===1440?900:844})
await p.goto(require("url").pathToFileURL(process.cwd()+"/index.html").href+"#"+view)
await p.waitForSelector("body."+view+" h1")
console.log(width,view,await p.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight,...Array.from(document.querySelectorAll(".node")).filter(el=>el.getBoundingClientRect().right>document.querySelector(".map").getBoundingClientRect().right+1).map(el=>el.innerText)]))
if(width===1440||width===390)await p.screenshot({path:view+(width===390?"-mobile":"")+".png",fullPage:true})
}
await p.click(".save");await p.locator(".filters button").last().click();await p.click(".btn");await p.click(".close")
await p.click("nav a:nth-child(2)");await p.locator(".choice").nth(1).click();console.log(await p.innerText(".feedback"));await p.locator(".filters button").last().click();console.log(await p.locator(".problem").count())
await p.click("nav a:first-child");await p.locator(".node").first().click();console.log(await p.innerText(".lesson h2"))
}finally{await b.close()}})()
