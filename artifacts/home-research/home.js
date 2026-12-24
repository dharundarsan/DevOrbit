const $=s=>document.querySelector(s),I=k=>icons[k]
$('.logo').innerHTML=I('Orbit')+'DevOrbit'
$('#user').innerHTML=I('Flame')+' 1-day streak <b class="avatar">D</b>'
const plans=['21-Day DSA Pattern Sprint','Custom · Portfolio website','No active plan']
const lessons=[
['Two pointers','Compare characters from opposite ends.','Valid Palindrome'],
['Sorted two pointers','Find a pair that adds up to the target.','Two Sum II'],
['Triplet search','Find three numbers that add up to zero. Sort the array, fix one number and search for the other two.','3Sum'],
['Window invariants','Track the sum as a fixed window moves.','Maximum average subarray'],
['Variable windows','Expand and shrink the window to keep characters unique.','Longest unique substring'],
['Plan the site','Decide which work to feature.','Write the project brief'],
['Build the layout','Set up a responsive grid for the homepage.','Create the page grid'],
['Project gallery','Give visitors a way to explore your projects by technology.','Add technology filters'],
['Accessibility','Make every project reachable by keyboard.','Test keyboard navigation'],
['Launch','Check the production build and publish your portfolio.','Deploy the site']]
let plan=0,selected=2
const completed=new Set()
function info(title,detail){
 $('dialog h2').textContent=title
 $('dialog p').textContent=detail
 $('dialog').showModal()
}
function switchPlan(i){plan=Number(i);selected=2;render()}
function render(){
 const project=plan===1,empty=plan===2
 const offset=project?5:0
 const [title,description,action]=lessons[offset+selected]
 const prefix=project?'Stage ':'Day '
 const progress=project?2:9
 const tasks=project?['Sketch the gallery',action,'Test on a phone']:['Study the pattern','Solve '+action,'Explain your approach']
 const times=project?[10,25,10]:[15,35,10]
 const checked=i=>selected<2||(selected===2&&!i)||completed.has([plan,selected,i].join('-'))
 const next=tasks.findIndex((_,i)=>!checked(i))
 const remaining=times.reduce((a,t,i)=>a+(checked(i)?0:t),0)
 const main=$('main')
 main.style.setProperty('--a',project?'#076958':'#6343cf')
 main.style.setProperty('--soft',project?'#e2f4ed':'#f0edff')
 const line=project?'M14 10V90':'M17 10C17 20 41 20 41 30S17 40 17 50S41 60 41 70S17 80 17 90'
 main.innerHTML=`<div class="between row top"><div><div class="label">Thursday, December 24</div><h1>Good to see you, Dharun</h1></div><select aria-label="Active plan" onchange="switchPlan(this.value)">${plans.map((p,i)=>`<option value="${i}" ${i===plan?'selected':''}>${p}</option>`).join('')}</select></div>
 <div class="grid"><section><div class="between row"><h2>${empty?'Explore learning plans':project?'Project milestones':'Your learning path'}</h2><strong>${empty?'':progress+' of '+(project?5:21)+' done'}</strong></div>
 ${empty?`<p style="margin:18px 0">Choose a plan to see your milestones here.</p>${plans.slice(0,2).map((p,i)=>`<button class="task row" onclick="switchPlan(${i})">${I('Route')}<span>${p}</span>${I('ChevronRight')}</button>`).join('')}`:`<div class="map" style="margin-top:16px">
 <svg class="road" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="${line}" stroke="#b9bfd2" stroke-dasharray="6 7" stroke-width="4" vector-effect="non-scaling-stroke" fill="none"/><path d="${line.split(project?'V90':'S41 60')[0]+(project?'V50':'')}" stroke="#14795f" stroke-width="5" vector-effect="non-scaling-stroke" fill="none"/></svg>
 ${lessons.slice(offset,offset+5).map(([n],i)=>`<button class="node ${i<2?'past':''} ${i===selected?'now':''}" style="left:${project?14:i%2?41:17}%;top:${10+i*20}%" onclick="selected=${i};render()"><span>${I(i<2?'Check':i===2?'CodeXml':'Flag')}</span><div><small>${prefix}${i+(project?1:8)} ${i===2?'· Today':''}</small>${n}</div></button>`).join('')}</div>`}</section>
 <section class="lesson">${empty?`<div class="label">Quick practice</div><h2>Count frequencies</h2><p>What is the expected time to count n values using a hash map?</p>${['O(n)','O(n²)','O(1)'].map((t,i)=>`<button class="task" onclick="info('${i?'Try again':'Correct'}','Each value takes constant time on average to update. Processing n values takes linear time.')">${t}</button>`).join('')}`:`
 <div class="between row"><span class="label">${prefix}${selected+(project?1:8)} · ${selected===2?'Today':selected<2?'Completed':'Preview'}</span><small>${remaining} min left</small></div><h2>${title}</h2><p>${description}</p>
 ${tasks.map((t,i)=>`<button class="task row" onclick="completed.add('${plan}-${selected}-${i}');render()">${I(checked(i)?'CircleCheck':'Clock3')}<span style="text-decoration:${checked(i)?'line-through':'none'}">${t}</span><small>${checked(i)?'Done':times[i]+' min'}</small></button>`).join('')}
 ${selected!==2?'<button class="primary" onclick="selected=2;render()">Back to today</button>':next<0?'<strong>Today’s work is complete</strong>':!project&&next===1?'<a class="primary" href="https://leetcode.com/problems/3sum/" target="_blank">Solve 3Sum on LeetCode '+I('ArrowUpRight')+'</a>':`<button class="primary" onclick="info('${tasks[next]}','${description}')">${tasks[next]} ${I('ArrowRight')}</button>`}`}</section></div>
 <div class="grid lower"><section><h2>Pick up where you left off</h2>${[['Braces','Focus timer','React project · Step 3 of 4','Keep the timer running across page refreshes.'],['BookOpen','How caching works','Saved article · 4 min left','When a cached value expires, one request can refresh it while other requests wait for that result.']].map(([ic,n,s,d])=>`<button class="task row" onclick="info('${n}','${d}')">${I(ic)}<span><strong>${n}</strong><small>${s}</small></span>${I('ChevronRight')}</button>`).join('')}</section>
 <section><div class="between row"><h2>This week</h2><small>1 active day</small></div><div class="days">${'Mon Tue Wed Thu Fri Sat Sun'.split(' ').map((d,i)=>`<small>${d}<b class="${i===3?'yes':''}">${21+i}</b></small>`).join('')}</div><button class="task row link" onclick="info('Review 2 concepts','How does sorting help two pointers? When should you use a hash map?')">${I('BookOpen')}Review 2 concepts ${I('ArrowRight')}</button></section></div>`
}
render()


