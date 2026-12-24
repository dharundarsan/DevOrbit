const $=s=>document.querySelector(s),I=k=>icons[k],main=$('main'),dialog=$('dialog')
const tabs=[['path','Route','Path'],['practice','CodeXml','Practice'],['digest','Newspaper','Digest']]
const refs=[
['Duolingo’s guided path','https://blog.duolingo.com/new-duolingo-home-screen-design/'],
['HackerRank’s practice dashboard','https://www.hackerrank.com/dashboard'],
['LeetCode’s problem list','https://leetcode.com/problemset/'],
['daily.dev’s topic tabs','https://docs.daily.dev/chips/']]
function show(title,body,action=''){
 $('dialog section').innerHTML=`<h2>${title}</h2><p>${body}</p>${action}`
 dialog.showModal()
}
function render(){
 const page=tabs.find(t=>t[0]===location.hash.slice(1))?.[0]||'path'
 document.body.className=page
 $('header').innerHTML=`<div class="logo">${I('Orbit')}DevOrbit</div><nav>${tabs.map(([id,ic,label])=>`<a href="#${id}" class="${id===page?'on':''}">${I(ic)}${label}</a>`).join('')}</nav><div class="row"><span class="row fire">${I('Flame')}1 day</span><span class="avatar">D</span></div>`
 ;({path,practice,digest})[page]()
 main.insertAdjacentHTML('beforeend',`<div class="hint sub"><button onclick="sources()">Design references ${I('ArrowUpRight')}</button></div>`)
}
function sources(){show('Product references',refs.map(([name,url])=>`<a target="_blank" rel="noopener" href="${url}">${name} ${I('ArrowUpRight')}</a>`).join('<br>'))}
const days=['Two pointers','Sorted two pointers','Triplet search','Window invariants','Variable windows']
let chosen=2
function path(){
const today=chosen===2, past=chosen<2
const lessons=['Valid Palindrome','Two Sum II','3Sum','Maximum Average Subarray I','Longest Substring Without Repeating Characters']
main.innerHTML=`<div class="between top"><div><div class="tag">Learning path &nbsp; / &nbsp; Week 2</div><h1>21-Day DSA Pattern Sprint</h1></div><div><strong>9 of 21 days complete</strong><div class="track">${'<i></i>'.repeat(21)}</div></div></div>
<div class="board"><div class="map">
<svg class="road" viewBox="0 0 700 560" preserveAspectRatio="none" aria-hidden="true"><path d="M175 -5V65 C175 118 350 117 350 171S175 224 175 278" fill="none" stroke="#53ad91" stroke-width="7"/><path d="M175 278C175 332 350 332 350 385S175 438 175 491V565" stroke="#aac7bb" stroke-width="7" stroke-dasharray="10 11" fill="none"/></svg>
<span class="pin">${I('Compass')}</span><span class="pin bottom">${I('Flag')}</span>
${days.map((d,i)=>`<button class="node ${i<2?'past':i===2?'now':''}" style="left:calc(${i%2?50:25}% - var(--offset,29px));top:${[11.6,30.5,49.6,68.8,87.7][i]}%" onclick="chosen=${i};render();if(innerWidth<=800)document.querySelector('.lesson').scrollIntoView({block:'nearest'})"><i>${I(i<2?'Check':i===2?'CodeXml':'LockKeyhole')}</i><span><small>DAY ${i+8} ${i===2?' · TODAY':''}</small><b>${d}</b></span></button>`).join('')}</div>
<div class="lesson"><div class="tag">Day ${8+chosen} &nbsp; / &nbsp; ${today?'45 minutes left':past?'Completed':'Preview'}</div><h2>${days[chosen]}</h2><p class="sub">${today?'Find three numbers that add up to zero. Start with a sorted array and move two pointers.':past?'Revisit the exercise and check your reasoning.':'Here’s what you’ll study later in this sprint.'}</p>
${[['BookOpen','Study the pattern','15'],['CodeXml','Solve '+lessons[chosen],'35'],['Brain','Explain your approach','10']].map(([ic,t,m],i)=>`<div class="row step"><span class="mark">${I(past||today&&!i?'Check':ic)}</span><strong>${t}</strong><small>${past||today&&!i?'Done':m+' min'}</small></div>`).join('')}
${today?`<a class="btn" href="https://leetcode.com/problems/3sum/" target="_blank" rel="noopener">Solve 3Sum on LeetCode ${I('ArrowUpRight')}</a>`:`<button class="btn" onclick="chosen=2;render()">Back to today ${I('ArrowRight')}</button>`}</div></div>`
}
let filter=0,answer=-1
const problems=[
['3Sum','Two pointers','Medium',35,'3sum'],
['Valid Palindrome','Two pointers','Easy',10,'valid-palindrome'],
['Daily Temperatures','Monotonic stack','Medium',25,'daily-temperatures'],
['Two Sum II','Sorted arrays','Medium',25,'two-sum-ii-input-array-is-sorted']]
function filters(items,state){return `<div class="filters">${items.map((t,i)=>`<button class="${state===i?'sel':''}" onclick="${items[0]==='All times'?'filter':'topic'}=${i};render()">${t}</button>`).join('')}</div>`}
function practice(){
main.innerHTML=`<div class="between top"><div><div class="tag">Practice &nbsp; / &nbsp; Thursday, Dec 24</div><h1>Daily warm-up</h1></div><div class="row sub">${I('Clock3')}3 minutes &nbsp; · &nbsp; Complexity</div></div>
<div class="studio"><div class="question"><h2>Count frequencies</h2><p class="sub">For an array of n integers, what are the expected running time and worst-case extra space?</p>
${['O(n) time, O(1) space','O(n) time, O(n) space','O(n²) time, O(n) space'].map((opt,i)=>`<button class="choice ${answer===i?'sel':''}" onclick="answer=${i};render()"><i>${'ABC'[i]}</i>${opt}${answer===i&&i===1?I('CircleCheck'):''}</button>`).join('')}</div>
<div class="code"><div class="terminal"><div class="row"><i></i>frequencies.py</div><pre><b>def</b> <em>count</em>(values):
    freq = {}
    <b>for</b> x <b>in</b> values:
        freq[x] = freq.get(x, <em>0</em>) + <em>1</em>
    <b>return</b> freq</pre></div><div class="feedback" aria-live="polite">${answer===-1?'Choose an answer to check your reasoning.':answer===1?'Correct. Each lookup takes constant time on average. All n values could be distinct.':answer===0?'Try again. How big does the dictionary get if every value is different?':'Try again. A dictionary lookup takes constant time on average.'}</div></div></div>
<div class="between top"><h2>Choose a problem</h2>${filters(['All times','10 min','25 min','35 min'],filter)}</div>
${problems.filter(p=>!filter||p[3]===[0,10,25,35][filter]).map(([title,skill,d,m,slug])=>`<a class="problem" href="https://leetcode.com/problems/${slug}/" target="_blank" rel="noopener"><b>${title}</b><span>${skill}</span><span class="${d.toLowerCase()}">${d}</span><span>${m} min</span>${I('ArrowUpRight')}</a>`).join('')}`
}
const stories=[
['Backend','What happens when a cache expires?','A popular key expires. Thousands of requests arrive together. Here’s how to keep them from overwhelming your database.','Let the first request fetch the new value while the rest wait for that same result. This is called request coalescing. If slightly stale results are acceptable, serve the old value while refreshing it in the background.'],
['DSA','How sorting makes 3Sum easier','Fix one number and search for a pair.','Sort the numbers, then fix one at a time. Start a left pointer just after it and a right pointer at the end. If the sum is too small, move left forward. If too large, move right back. Skip repeated values to avoid duplicate triplets.'],
['Backend','When a queue needs backpressure','What happens when producers outrun consumers?','A growing queue means longer waits. Bound its size, signal producers to slow down and monitor the age of the oldest message. Adding more consumers helps when the downstream service can handle the extra work.'],
['Frontend','The cost of a layout shift','Keep the page still as its images load.','Set the width and height attributes of images to their intrinsic dimensions. The browser can reserve space before the bytes arrive. For responsive images, use a fluid width and automatic height.']]
let topic=0
const saved=new Set([2])
function save(i){saved.has(i)?saved.delete(i):saved.add(i);render()}
function read(i){show(stories[i][1],stories[i][2]+'<br><br>'+stories[i][3])}
function cover(i){
const repeat=(n,f)=>Array.from({length:n},(_,j)=>f(j)).join('')
const art=[
`<g transform="translate(300 150) rotate(-14)" stroke="#ffdfac" fill="none" stroke-width="2">${repeat(12,j=>`<ellipse rx="${122+j*13}" ry="${28+j*4}" transform="rotate(${j*7})"/>`)}</g><circle cx="300" cy="150" r="77" fill="#ffcb70"/><g transform="translate(240 82)" fill="#222338" stroke="#ffcb70" stroke-width="3">${repeat(3,j=>`<path d="M0 ${28+j*34}v30a60 20 0 0 0 120 0v-30"/><ellipse cx="60" cy="${28+j*34}" rx="60" ry="20"/>`).split('<path').slice(1).reverse().map(x=>'<path'+x).join('')}</g><circle cx="80" cy="206" r="13" fill="#fff"/><circle cx="510" cy="62" r="9" fill="#202139"/>`,
`<g transform="rotate(-9 300 150)">${repeat(5,j=>`<rect x="${42+j*105}" y="98" width="94" height="104" rx="14" fill="${j%2?'#7564ad':'#e7d9ff'}"/><text x="${89+j*105}" y="165" text-anchor="middle" font-size="46" font-family="monospace" fill="#211934">${[-5,-3,1,2,4][j]}</text>`)}</g>`,
repeat(8,j=>`<rect x="${70+j*42}" y="56" width="158" height="188" rx="32" transform="rotate(24 ${150+j*42} 150)" stroke="#152c32" stroke-width="5" fill="${j===7?'#efeb97':'#75d2b0'}"/>`),
repeat(4,j=>`<g transform="translate(${62+72*j} ${28+j*23})"><rect width="256" height="176" rx="12" fill="${j===3?'#fff2d4':'#fa915b'}" stroke="#202139" stroke-width="5"/><path d="M0 32H256" stroke="#202139" stroke-width="5"/><circle cx="17" cy="17" r="5"/><rect x="16" y="50" width="99" height="106" fill="#fa915b"/><path d="M132 60h106m-106 23h85m-85 23h93" stroke="#202139" stroke-width="9"/></g>`)]
return `<svg class="cover" viewBox="0 0 600 300" aria-hidden="true"><rect width="600" height="300" fill="${['#d74d26','#342d58','#b0eacb','#ffc86c'][i]}"/>${art[i]}</svg>`
}
function digest(){
 const tags=['For you','DSA','Backend','Frontend','Saved']
 const ids=stories.map((s,i)=>i).filter(i=>!topic||(topic===4?saved.has(i):stories[i][0]===tags[topic]))
 const bookmark=i=>`<button class="save ${saved.has(i)?'on':''}" aria-label="${saved.has(i)?'Remove bookmark':'Bookmark'}" onclick="save(${i})">${I('Bookmark')}</button>`
 const label=i=>`<div class="tag">${stories[i][0]} &nbsp; / &nbsp; Quick read</div>`
 const n=ids.shift()
 main.innerHTML=`<div class="between mast"><h1>The Dev Digest</h1><strong>Thursday, December 24</strong></div>${filters(tags,topic)}${n===undefined?'<p class="empty">Bookmark a story to read it here.</p>':`<div class="lead">${cover(n)}<div>${label(n)}<h2>${stories[n][1]}</h2><p class="sub">${stories[n][2]}</p><div class="row"><button class="btn" onclick="read(${n})">Read story ${I('ArrowRight')}</button>${bookmark(n)}</div></div></div>`}
 <div class="stories">${ids.map(i=>`<div><button aria-label="Read story" onclick="read(${i})">${cover(i)}</button><div class="between">${label(i)}${bookmark(i)}</div><button onclick="read(${i})"><h3>${stories[i][1]}</h3></button></div>`).join('')}</div>`
}
window.onhashchange=render
render()
