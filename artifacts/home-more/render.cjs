const {chromium}=require("playwright");
(async()=>{const b=await chromium.launch({executablePath:chromium.executablePath()});try{
const p=await b.newPage();p.on("pageerror",console.error);p.setDefaultTimeout(3000)
for(const width of [1440,390,820,320])for(const view of ["build","review","growth"]){
await p.setViewportSize({width,height:width===1440?900:844})
await p.goto(require("url").pathToFileURL(process.cwd()+"/DevOrbit-More.html").href+"#"+view)
await p.waitForSelector("body."+view+" h1")
console.log(width,view,await p.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight,...Array.from(document.querySelectorAll(".node")).filter(el=>el.getBoundingClientRect().right>document.querySelector(".map").getBoundingClientRect().right+1).map(el=>el.innerText)]))
if(width===1440||width===390)await p.screenshot({path:view+(width===390?"-mobile":"")+".png",fullPage:true})
}
await p.locator(".skill").first().click();await p.click(".suggest button");await p.click("dialog .btn");await p.click(".close")
await p.click("nav a:nth-child(2)");await p.click(".stack button");await p.locator(".stack button").last().click();console.log(await p.innerText(".top strong"))
await p.click("nav a:first-child");await p.click("#play");await p.click(".build .box .btn");await p.click("dialog .btn");console.log(await p.innerText(".box strong"))
}finally{await b.close()}})()
