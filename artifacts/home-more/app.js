const $=s=>document.querySelector(s),I=k=>icons[k],main=$('main'),dialog=$('dialog')
const tabs=[['build','Layers','Build'],['review','Brain','Review'],['growth','CircuitBoard','Growth']]
function show(title,body,action=''){
 $('dialog section').innerHTML=`<h2>${title}</h2><p>${body}</p>${action}`
 dialog.showModal()
}
function render(){
 const page=tabs.find(t=>t[0]===location.hash.slice(1))?.[0]||'build'
 document.body.className=page
 $('header').innerHTML=`<div class="logo">${I('Orbit')}DevOrbit</div><nav>${tabs.map(([id,ic,label])=>`<a href="#${id}" class="${id===page?'on':''}">${I(ic)}${label}</a>`).join('')}</nav><div class="row"><span class="row fire">${I('Flame')}1 day</span><span class="avatar">D</span></div>`
 ;({build,review,growth})[page]()
}
const projects=[
 ['Clock3','Focus timer','React','Create the timer display','Add start and pause','Keep time across refreshes','Test the reset button'],
 ['GitBranch','Repo explorer','GitHub API','Build the search field','Show repository results','Handle empty results','Add pagination'],
 ['Database','Reading list','Local storage','Create a book form','Save new titles','Filter by status','Add a delete action']]
const details=[
 ['Display minutes and seconds. Pad both numbers with leading zeros.','Toggle between running and paused. Make sure a second click cannot create another interval.','Save the end time when the session starts. On refresh, subtract the current time from the saved end time. Store the remaining seconds separately when paused.','Start, pause and reset. Check that the clock reads 25:00 and stays there.'],
 ['Label the search input and add a submit button.','Search public repositories by name and show their descriptions and star counts.','Try a query without results. Show an empty message and preserve the query.','Disable Next when there are no more results.'],
 ['Add required title and author fields.','Save the array of books to local storage. Reload and check that the titles remain.','Allow switching between unread and finished books.','Remove an item by its unique ID and update local storage.']]
let pr=0,done=[[true,true,false,false],[true,false,false,false],[false,false,false,false]],left=1092,end=0
function tick(){
 if(end){left=Math.max(0,Math.ceil((end-Date.now())/1000));if(!left)end=0}
 if(!$('.clock'))return
 $('.clock b').textContent=[Math.floor(left/60),left%60].map(n=>String(n).padStart(2,'0')).join(':')
 $('.clock').style.setProperty('--p',left/15+'%')
 $('#play').textContent=end?'Pause':left===0?'Start':left===1500?'Start':'Resume'
}
setInterval(tick,250)
function toggleTime(){if(end)end=0;else end=Date.now()+(left||1500)*1000;tick()}
function task(i){show(projects[pr][i+3],details[pr][i],`<button class="btn" onclick="done[pr][${i}]=!done[pr][${i}];dialog.close();render()">${done[pr][i]?'Reopen step':'Mark complete'}</button>`)}
function build(){
 const [ic,name,tech,...steps]=projects[pr],next=done[pr].indexOf(false)
 main.innerHTML=`<div class="tag">Project studio &nbsp; / &nbsp; ${tech}</div><h1>${name}</h1><div class="layout"><div class="stage">${pr===0?`<div class="window"><div class="between"><span class="dots">●●●</span>Interactive preview</div><div class="clock"><div><small>FOCUS</small><b></b></div></div><div class="row"><button id="play" onclick="toggleTime()">Resume</button><button onclick="end=0;left=1500;tick()">Reset</button></div></div>`:`<div class="window"><div class="tag" style="color:#ddc7ff">Sample output</div><h2>${name}</h2>${(pr===1?['react / react','vuejs / core','sveltejs / svelte']:['Clean Code','Refactoring','Design Patterns']).map((s,i)=>`<p class="between">${s} <span>${pr===1?'☆':i?'Unread':'Read'}</span></p>`).join('')}</div>`}</div>
 <section class="box"><div class="between"><h2>Project steps</h2><strong>${done[pr].filter(Boolean).length} / 4</strong></div><p class="sub">${['Build a 25-minute countdown that keeps its place when the page reloads.','Find public projects by name and browse results.','Keep track of the books you want to read.'][pr]}</p>${steps.map((s,i)=>`<button class="milestone row ${next===i?'current':''}" onclick="task(${i})"><span class="mark ${done[pr][i]?'done':''}">${done[pr][i]?I('Check'):i+1}</span>${s}</button>`).join('')}<button class="btn" onclick="task(${next<0?3:next})">${next<0?'Review final step':'Continue step '+(next+1)} ${I('ArrowRight')}</button></section></div>
 <h2>My projects</h2><div class="projects">${projects.map(([ic,n,t],i)=>`<button class="box row ${pr===i?'selected':''}" onclick="pr=${i};render();scrollTo(0,0)"><span class="mark">${I(ic)}</span><span><strong>${n}</strong><small>${t} · ${done[i].filter(Boolean).length}/4 done</small></span>${I('ChevronRight')}</button>`).join('')}</div>`
 tick()
}
const decks=['Algorithms','JavaScript','Databases']
const cards=[
 [['Why sort the array before solving 3Sum?','Sorting lets you move the left pointer to raise the sum or the right pointer to lower it. You can also skip duplicate values.'],['When does binary search stop?','Stop when the target is found or the search interval is empty.'],['What does a stack remove first?','The last item added. This is called last in, first out.']],
 [['What does a closure remember?','A function retains access to its surrounding lexical environment, even after its enclosing function returns.'],['Why use a stable key in React?','A stable key lets React match list items between renders, preserving the right component state.']],
 [['Why add an index?','An index can speed up lookups at the cost of storage and additional work for writes.'],['What is a primary key?','A column or combination of columns that uniquely identifies each row and cannot be null.']]]
let deck=0,flip=false,queues=cards.map(c=>c.map((_,i)=>i))
function rate(ok){let q=queues[deck],x=q.shift();if(!ok)q.push(x);flip=false;render()}
function review(){
 const q=queues[deck],c=cards[deck][q[0]],total=cards[deck].length
 main.innerHTML=`<div class="between top"><h1>Daily review</h1><div><strong>${total-q.length} of ${total} recalled</strong><div class="steps">${cards[deck].map((_,i)=>`<i class="${i<total-q.length?'filled':''}"></i>`).join('')}</div></div></div><div class="layout"><aside><div class="tag">Your decks</div>${decks.map((d,i)=>`<button class="deck between ${i===deck?'sel':''}" onclick="deck=${i};flip=false;render()"><span class="row">${I(['GitBranch','Braces','Database'][i])}${d}</span><b>${queues[i].length}</b></button>`).join('')}<p class="sub">Try answering from memory before revealing the answer.</p></aside>
 <div><div class="stack"><div class="between"><span class="tag">${decks[deck]}</span><span class="sub">${q.length} left</span></div>
 ${!c?`<h2>Deck complete!</h2><button class="btn" onclick="queues[deck]=cards[deck].map((_,i)=>i);render()">Review again</button>`:flip?`<p>${c[1]}</p><div class="row"><button class="btn alt" onclick="rate(false)">Try again</button><button class="btn" onclick="rate(true)">Got it ${I('Check')}</button></div>`:`<div><svg viewBox="0 0 180 80" class="art" aria-hidden="true">${[0,1,2].map(i=>`<g transform="translate(${53+i*37} ${44-Math.sin(i*1.57)*11}) rotate(${i*19-19})"><rect x="-23" y="-29" width="46" height="58" rx="7" fill="${['#ffbc71','#f98a64','#f9db8b'][i]}" stroke="#683327" stroke-width="2"/><text y="8" font-size="24" text-anchor="middle" font-family="Georgia">${['?','✦','✓'][i]}</text></g>`).join('')}</svg><h2>${c[0]}</h2></div><button class="btn" onclick="flip=true;render()">Reveal answer ${I('ArrowRight')}</button>`}</div><div class="help sub">${c?'Space to reveal · 1 to try again · 2 for got it':'Choose another deck to keep going.'}</div></div></div>`
}
document.onkeydown=e=>{
 if(!document.body.classList.contains('review')||!queues[deck].length||e.repeat)return
 if(e.code==='Space'&&document.activeElement.tagName!=='BUTTON'){e.preventDefault();flip=!flip;render()}
 if(flip&&['1','2'].includes(e.key))rate(e.key==='2')
}
const colors=['#2b3739','#265648','#277d5b','#52b67a','#a5f3af']
const skills=[['Arrays & hashing',8,10,'Count frequencies','Use a map to count how often each value appears.','What is the expected time to count n values?','O(n) on average, with constant expected time per update.'],['Two pointers',6,10,'Valid palindrome','Move inward from both ends of a string.','What can you conclude when opposite characters differ?','After normalizing the string, a mismatched pair means the string is not a palindrome.'],['Sliding window',2,8,'Maximum window sum','Find the largest sum of three adjacent numbers.','How do you update the sum when the window moves one step?','Subtract the outgoing value and add the incoming value. Each move takes constant time.'],['Stacks',3,6,'Balanced brackets','Check a sequence of opening and closing brackets.','What must be true when you see a closing bracket?','The stack must be nonempty and its top must match the closing bracket. Pop that opening bracket.']]
let weeks=16,skill=2,pick=0
const day=i=>new Date(Date.UTC(2026,11,24-i)).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
const minutes=i=>i===0?25:i===1?0:Math.max(0,Math.floor(Math.sin(i*7.84)*3+Math.cos(i*3.1)*2+1))*10
function growth(){
const data=Array.from({length:weeks*7},(_,i)=>weeks*7-1-i),total=data.reduce((a,i)=>a+minutes(i),0),s=skills[skill]
main.innerHTML=`<div class="between top"><div><div class="tag">Learning analytics</div><h1>Your progress, Dharun</h1></div><div class="switch">${[8,16].map(w=>`<button class="${weeks===w?'on':''}" onclick="weeks=${w};pick=0;render()">${w} weeks</button>`).join('')}</div></div><div class="layout"><section class="box"><h2>Learning activity</h2><div class="stats"><div><b>${Math.floor(total/60)}h ${total%60}m</b><small>Time logged</small></div><div><b>${data.filter(i=>minutes(i)).length}</b><small>Active days</small></div><div><b>${Math.max(...data.map(minutes))}m</b><small>Longest day</small></div></div>
<div class="months">${[0,1,2,3].map(i=>`<span>${day(data[Math.round(i*(data.length-1)/3)])}</span>`).join('')}</div>
<div class="heat" style="grid-template-columns:repeat(${weeks},1fr)">${data.map(i=>`<button class="${pick===i?'picked':''}" style="--cell:${colors[Math.min(4,Math.ceil(minutes(i)/15))]}" onclick="pick=${i};render()" title="${day(i)} · ${minutes(i)} min" aria-label="${day(i)} · ${minutes(i)} min"></button>`).join('')}</div><div class="between heatfoot"><strong>${day(pick)} · ${minutes(pick)} min</strong><span class="row legend sub">Less ${colors.map(c=>`<i style="background:${c}"></i>`).join('')} More</span></div></section>
<section class="box"><h2>Practice by topic</h2><p class="sub">19 problems solved across 4 topics</p>${skills.map(([n,k,t],i)=>`<button class="skill ${i===skill?'active':''}" onclick="skill=${i};render()"><span class="between"><strong>${n}</strong>${k} / ${t}</span><div class="bar"><div style="width:${100*k/t}%"></div></div></button>`).join('')}<small style="margin-top:30px">Select a topic to change your next exercise.</small></section></div>
<section class="suggest"><div><div class="tag">${s[0]} &nbsp; / &nbsp; 3-minute drill</div><h2>${s[3]}</h2><p class="sub">${s[4]}</p></div><button class="btn" onclick="drill()">Start drill ${I('ArrowRight')}</button></section>`
}
function drill(){const s=skills[skill];show(s[3],s[5],`<button class="btn" onclick="this.outerHTML=skills[skill][6]">Show answer</button>`)}
window.onhashchange=render
render()
