const fs=require('fs'),read=f=>fs.readFileSync(f,'utf8')
fs.writeFileSync('DevOrbit-More.html',read('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>').replace(/<script src="(.*?)"><\/script>/g,(_,f)=>'<script>'+read(f)+'</script>').replace('</html>','<!--'+read('Lucide-LICENSE.txt')+'--></html>'))
