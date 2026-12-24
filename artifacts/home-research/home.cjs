const fs=require('fs'),read=f=>fs.readFileSync(f,'utf8')
fs.writeFileSync('Today.html',read('home.html').replace(/<script src="(.*?)"><\/script>/g,(_,f)=>'<script>'+read(f)+'</script>')+'<!--'+read('Lucide-LICENSE.txt')+'-->')
const {chromium}=require('playwright')
;(async()=>{const b=await chromium.launch({executablePath:chromium.executablePath()});const p=await b.newPage();p.on('pageerror',console.error)
await p.goto(require('url').pathToFileURL(process.cwd()+'/Today.html').href)
for(const width of [1440,390])for(const [i,n] of ['sprint','custom','explore'].entries()){
await p.setViewportSize({width,height:900})
await p.selectOption('select',String(i))
console.log(n,await p.evaluate(()=>[document.body.scrollWidth,document.querySelector('.lesson h2').innerText]))
await p.screenshot({path:n+(width===390?'-phone':'')+'.png',fullPage:true})}
await b.close()})()
