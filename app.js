const $=id=>document.getElementById(id),app=$('app'),esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),clock=ms=>[Math.floor(ms/60000),Math.floor(ms/1000)%60].map(x=>String(x).padStart(2,'0')).join(':'),sum=a=>a.reduce((x,y)=>x+y,0)
let papers=[],p=null,filter='All',topic='All',kind='All',paused=false,last=Date.now(),chain=Promise.resolve(),failed=false,dirty=false,mode='home'
function msg(t=''){$('msg').hidden=!t;$('msg').textContent=t}
function rec(b,i){return b.state[i]||{}}
function get(){return p.state[p.active]??={}}
function key(b,i){return rec(b,i).key??b.qs[i].answer}
function type(b,i){return rec(b,i).type||b.qs[i].type}
function qStatus(b,i){let a=rec(b,i),k=key(b,i);if(a.skip)return 'Skipped';if(!a.answer)return 'Unattempted';if(!k)return 'Pending';return (type(b,i)=='num'?Number(a.answer)===Number(k):a.answer===k)?'Correct':'Incorrect'}
function items(b){return b.qs.map((q,i)=>({b,q,i,a:rec(b,i),s:qStatus(b,i)}))}
function stats(rows){let n=s=>rows.filter(x=>x.s==s).length,c=n('Correct'),w=n('Incorrect'),sk=n('Skipped'),u=n('Unattempted'),a=c+w;return {c,w,sk,u,n:rows.length,done:rows.length-sk-u,marks:4*c-w,acc:a?Math.round(100*c/a)+'%':'—',time:sum(rows.map(x=>x.a.ms||0)),pending:n('Pending')}}
function cards(r){let s=stats(r);return '<div class="stats">'+[['Attempted',s.done+' / '+s.n],['Accuracy',s.acc],['Skipped',s.sk],['Practice time',clock(s.time)]].map(([k,v])=>`<div class="card"><small>${k}</small><b>${v}</b></div>`).join('')+'</div>'}
function bar(s){return '<div class="track">'+[s.c,s.w,s.sk].map(x=>'<i style="width:'+100*x/(s.n||1)+'%"></i>').join('')+'</div>'}
function account(){let t=Date.now();if(p&&!paused&&!failed&&!document.hidden&&!document.querySelector('dialog[open]')&&qStatus(p,p.active)=='Unattempted'){let a=get();a.ms=(a.ms||0)+Math.max(0,t-last);dirty=true}last=t}
function save(){if(!p||failed)return chain;let b=p,v=JSON.stringify({id:b.id,state:b.state,active:b.active,name:b.name});dirty=false;$('saved').textContent='Saving…';chain=chain.then(async()=>{if(failed)return;let r=await api('save',JSON.stringify({...JSON.parse(v),rev:b.rev}));b.rev=r.rev;$('saved').textContent='✓ Synced'}).catch(e=>{failed=true;msg('Save failed. '+e.message+' Use Help to export progress, then reload.');$('saved').textContent='Unsaved'});return chain}
setInterval(()=>{account();if($('qt')&&p){$('qt').textContent=clock(get().ms||0);$('total').textContent=clock(stats(items(p)).time)}},500)
setInterval(()=>{if(dirty)save()},4000)
document.addEventListener('visibilitychange',()=>{last=Date.now();if(document.hidden&&dirty)save()})
window.addEventListener('beforeunload',e=>{if(dirty||failed||$('saved').textContent==='Saving…'){save();e.preventDefault();e.returnValue=''}})
function leave(m){closeReader();account();if(p)save();p=null;mode=m;for(let id of ['home','analysis','tracker'])$(id).classList.toggle('on',m==id);window.scrollTo(0,0)}
function libraryHome(){leave('home');let all=papers.flatMap(items),b=[...papers].sort((a,b)=>(b.state.updated||0)-(a.state.updated||0))[0];app.innerHTML=`<h1>My worksheets</h1>${cards(all)}${!b?'<div class="card hero"><h2>Add your first worksheet</h2><p>Upload a Theta Academy PDF to practise on this device and resume on another.</p><button onclick="upload.showModal()">Choose PDF →</button></div>':''}${b?`<div class="card hero row"><div class="grow"><small>${b.state.updated?'CONTINUE PRACTISING':'READY TO PRACTISE'}</small><h2>${esc(b.name)}</h2><small>Question ${b.active+1} of ${b.qs.length} · ${stats(items(b)).u} unattempted</small></div><button onclick="openPaper(${papers.indexOf(b)})">Open paper →</button></div>`:''}<div class="row"><h2 class="grow">Library · ${papers.length}</h2><input placeholder="Find a paper" oninput="document.querySelectorAll('.entry').forEach(x=>x.hidden=!x.textContent.toLowerCase().includes(this.value.toLowerCase()))"></div><br>`+papers.map((b,j)=>{let s=stats(items(b));return `<article class="entry"><div class="card"><div class="row"><div class="grow"><small>${b.created} · ${s.n} questions</small><h2>${esc(b.name)}</h2></div><button onclick="openPaper(${j},'Review')">★ Review · ${items(b).filter(x=>x.a.flag).length}</button><button onclick="openPaper(${j},'Skipped')">Skipped · ${s.sk}</button><button class="primary" onclick="openPaper(${j})">${s.done||s.sk?'Resume':'Start'} →</button></div>${bar(s)}<small>${s.c} correct · ${s.w} incorrect · ${s.u} unattempted · ${s.pending} ungraded · ${s.marks} marks</small></div></article>`}).join('')}
async function importPaper(){let f=$('file').files[0];if(!f)return;$('add').disabled=true;$('error').textContent='Reading questions…';try{account();await save();if(failed)throw Error('Resolve the save issue first.');let r=await api('upload',f,{'X-Name':encodeURIComponent($('titlebox').value||f.name),'X-Count':$('manual').value||'0'});p=null;papers=await api('list');$('upload').close();$('manual').value='';$('error').textContent='';let j=papers.findIndex(b=>b.id==r.id);openPaper(j);msg(r.duplicate?'Already in your library. Resumed saved progress.':p.qs.length+' questions found · '+p.qs.filter(q=>q.answer).length+' keys detected. Check numbering against the PDF before starting.')}catch(e){$('error').textContent=e.message}finally{$('add').disabled=false}}
let practiceYear='All'
function openPaper(j,f='All',i){leave('study');if(!failed)msg();p=papers[j];practiceYear='All';filter=f;kind=topic='All';paused=false;last=Date.now();go(i??p.active)}
const filters=['All','Unattempted','Skipped','Incorrect','Correct','Pending','Review','HF']
function list(){return items(p).filter(x=>(practiceYear=='All'||String(x.q.year)==practiceYear)&&(topic=='All'||topic==x.q.topic)&&(kind=='All'||kind==type(p,x.i))&&(filter=='All'||filter==x.s||filter=='Review'&&x.a.flag||filter=='HF'&&x.q.hf))}
function opts(arr,v){return arr.map(t=>`<option value="${esc(t)}" ${t==v?'selected':''}>${esc(({mcq:'MCQ',num:'Numerical',Pending:'Ungraded'})[t]||t)}</option>`).join('')}
function go(i){account();let l=list();p.active=l.some(x=>x.i===i)?i:l[0]?.i??p.active;paused=!l.length;p.state.updated=Date.now();last=Date.now();render();save();window.scrollTo(0,0)}
function step(d){let l=list(),idx=l.findIndex(x=>x.i==p.active);if(l[idx+d])go(l[idx+d].i)}
function skip(){account();let l=list(),idx=l.findIndex(x=>x.i==p.active),a=get();a.skip=!a.skip;a.date=today();if(!a.skip)filter='All';let next=[...l.slice(idx+1),...l.slice(0,idx)].find(x=>x.s=='Unattempted');go(a.skip&&next?next.i:p.active)}
function today(){return new Date().toLocaleDateString('sv-SE')}
function check(){let a=get(),v=String(a.draft||'').trim();if(!failed)msg();if(!v||type(p,p.active)=='num'&&!Number.isFinite(Number(v)))return msg('Enter a valid answer first.');account();a.answer=v;a.skip=false;a.date=today();if(filter=='Unattempted'||filter=='Skipped')filter='All';render();save();$('feedback').scrollIntoView({block:'nearest'})}
function draft(v){get().draft=v;dirty=true}
function choose(v){draft(v);document.querySelectorAll('.choices button').forEach(x=>x.classList.toggle('picked',(x.dataset.choice||x.textContent)==v));save()}
function edit(k,v){get()[k]=v;dirty=true}
function retry(){let a=get();(a.history??=[]).push({answer:a.answer,date:a.date,ms:a.ms||0,result:qStatus(p,p.active)});delete a.answer;delete a.draft;a.ms=0;filter='All';go(p.active)}
function correctKey(){let k=$('key').value.trim().toUpperCase(),t=$('typ').value;if(k&&(t=='num'?!Number.isFinite(Number(k)):!['A','B','C','D'].includes(k)))return alert('Enter A–D or switch to numerical.');let a=get();a.key=k;if(type(p,p.active)!=t){delete a.answer;delete a.draft}a.type=t;filter=kind='All';go(p.active)}
function nativeQuestion(q){
 const figures=(q.images||[]).map((src,i)=>`<button class="figure" aria-label="Zoom question diagram ${i+1}" aria-pressed="false" onclick="this.setAttribute('aria-pressed',this.classList.toggle('enlarged'))"><img src="data:image/webp;base64,${esc(src)}" alt="Book question ${esc(q.id)}, figure ${i+1}"></button>`).join('')
 return `<div class="stem">${esc(q.prompt)}</div>${figures?'<small>Tap a diagram to zoom</small><div class="figures">'+figures+'</div>':''}`
}
function render(){let l=list(),i=p.active,q=p.qs[i],a=get(),s=qStatus(p,i),k=key(p,i),done=!!a.answer,at=l.findIndex(x=>x.i==i),st=stats(items(p)),sol=a.solution??q.solution?.join('\n')??''
app.innerHTML=`<div class="row"><button class="link" onclick="libraryHome()">← My papers</button><span class="grow"></span><small>Total time <b id="total">${clock(st.time)}</b> · ${st.marks} marks · ${st.acc} accuracy</small><a ${q.prompt?'hidden':''} id="original" rel="noopener" target="_blank">Open PDF ↗</a></div><h1>${esc(p.name)}</h1><div class="layout ${q.prompt?'practice':''}"><section class="card">${!l.length?'<h2>No matching questions</h2><button onclick="practiceYear=filter=topic=kind=\'All\';go(p.active)">Show all</button>':`<div class="row"><h2 class="grow" style="margin:0">Q${i+1} <small> / ${p.qs.length}</small></h2><span class="clock" id="qt">${clock(a.ms||0)}</span>${s=='Unattempted'?`<button onclick="account();paused=!paused;render();save()">${paused?'Resume':'Pause'}</button>`:''}<button onclick="get().flag=!get().flag;go(p.active)">${a.flag?'★':'☆'} Review</button></div><p class="muted">${q.prompt?`<strong>JEE Main ${esc(q.year)} · Book Q${esc(q.id)}</strong> · `:''}${esc(q.topic)} · ${type(p,i)=='num'?'Numerical':'Single correct'} ${q.hf?'· HF':''} · <span class="chip ${s}">${s}</span></p>
${paused?'<h2>Timer paused</h2>':`<div class="paper" id="paperView" onclick="this.classList.toggle('zoom')">Loading question…</div>
<div class="choices ${q.options?'written':''}">${type(p,i)=='num'?`<input style="width:100%" type="number" step="any" placeholder="Numerical answer" value="${esc(a.draft)}" oninput="draft(this.value)" ${done?'disabled':''}>`:'ABCD'.split('').map(v=>`<button class="${a.draft==v?'picked':''} ${done&&k==v?'Correct':done&&a.answer==v&&k?'Incorrect':''}" data-choice="${v}" onclick="choose('${v}')" ${done?'disabled':''}>${q.options?`<b>${v}</b><span>${esc(q.options[v.charCodeAt(0)-65])}</span>`:v}</button>`).join('')}</div>
<div class="row">${done?'<button onclick="retry()">Retry</button>':`<button class="primary" onclick="check()">${k?'Check answer':'Save response'}</button><button onclick="skip()">${a.skip?'Unskip':'Skip'}</button>`}<span class="grow"></span><button onclick="step(-1)" ${at<=0?'disabled':''}>← Prev</button><button onclick="step(1)" ${at==l.length-1?'disabled':''}>Next →</button></div>
${done?`<div id="feedback"><br><span class="chip ${s}">${k?(s=='Correct'?'Correct · +4':'Incorrect · −1')+' · Key '+esc(k):'Ungraded · Add a key below'}</span><details class="solutions" open><summary>Worked solution</summary>${sol?'<ol>'+sol.split('\n').filter(Boolean).map(t=>'<li>'+esc(t).replace(/\^\(([^()]+)\)/g,'<sup>$1</sup>')+'</li>').join('')+'</ol>':'No solution supplied. Write steps below or import solutions under Paper tools.'}</details></div>`:''}
${q.prompt&&!done?`<details class="solutions"><summary>Review solution without submitting</summary><strong>Answer · ${esc(k)}</strong><ol>${sol.split('\n').map(t=>'<li>'+esc(t)+'</li>').join('')}</ol></details>`:''}
<button onclick="askTutor()">Doubt solver</button><details><summary>My notes & solution editor</summary>Notes and mistakes<textarea placeholder="What should I remember next time?" oninput="edit('notes',this.value)">${esc(a.notes)}</textarea>Worked solution · one step per line<textarea rows="7" oninput="edit('solution',this.value)">${esc(sol)}</textarea><button onclick="save();render()">Save changes</button></details>
<details><summary>Answer key & question type</summary><select id="typ">${opts(['mcq','num'],type(p,i))}</select> <input id="key" size="9" placeholder="Key" value="${esc(k)}"> <button onclick="correctKey()">Apply</button><p class="muted">Changing type clears the current response. A blank key leaves it ungraded.</p></details>`}`}</section>
<aside><div class="card"><h3>Question navigator</h3>${q.prompt?`<div class="row quick"><button onclick="practiceYear=topic=kind='All';filter='Review';go(p.active)">★ Review · ${items(p).filter(x=>x.a.flag).length}</button><button onclick="practiceYear=topic=kind='All';filter='Incorrect';go(p.active)">Mistakes · ${st.w}</button></div>`:''}${bar(st)}<small>${st.done} attempted · ${st.sk} skipped · ${st.u} left</small><select aria-label="Category" onchange="account();filter=this.value;go(p.active)">${opts(q.prompt?filters.filter(v=>!['Pending','HF'].includes(v)):filters,filter)}</select><select aria-label="Topic" onchange="account();topic=this.value;go(p.active)">${opts(['All',...new Set(p.qs.map(q=>q.topic))],topic).replace('>All<','>All topics<')}</select>${q.prompt?`<select aria-label="Year" onchange="practiceYear=this.value;go(p.active)">${opts(['All',...new Set(p.qs.map(q=>String(q.year)).sort().reverse())],practiceYear).replace('>All<','>All years<')}</select>`:''}<select aria-label="Type" onchange="account();kind=this.value;go(p.active)">${opts(['All','mcq','num'],kind).replace('>All<','>All types<')}</select>${q.prompt?'<small>Book question numbers · '+l.length+' shown</small>':''}<div class="grid">${l.map(x=>`<button title="${x.s} · ${clock(x.a.ms||0)}" class="${x.s} ${x.i==i?'current':''} ${x.a.flag?'flag':''}" onclick="go(${x.i})">${x.q.prompt?esc(x.q.id):x.i+1}</button>`).join('')}</div><small>🟢 Correct · 🔴 Incorrect · 🟡 Skipped · 🟣 Review dot</small><br><button class="link" onclick="analytics(papers.indexOf(p))">View paper analysis →</button></div><div class="card"><h3>Paper tools</h3><button onclick="review()">Download review text</button><details><summary>Import solutions or keys</summary><p class="muted">Choose the JSON for this paper. Existing notes are kept. Imported values replace the matching solutions or keys.</p><input type="file" accept=".json" onchange="loadPack(this.files[0])"></details><small>Use Backup & help for instructions.</small></div></aside></div>`;paint()}
async function loadPack(file){if(!file)return;let b=p;try{let v=JSON.parse(await file.text());if(p!==b||v.paper!==p.id||!v.questions)throw Error('The paper ID must match this worksheet.');let updates=Object.entries(v.questions).map(([n,x])=>{let i=Number(n)-1;if(!Number.isInteger(i)||!p.qs[i])throw Error('Unknown question '+n);let patch={};if(x.solution){let t=Array.isArray(x.solution)?x.solution.join('\n'):x.solution;if(typeof t!='string')throw Error('Invalid solution '+n);patch.solution=t}if(x.answer!=null){let k=String(x.answer).trim().toUpperCase();if(!k||(!['A','B','C','D'].includes(k)&&!Number.isFinite(Number(k))))throw Error('Invalid key '+n);patch.key=k;patch.type=['A','B','C','D'].includes(k)?'mcq':'num'}return [i,patch]});if(!updates.length||!confirm('Apply entries for '+updates.length+' questions? Matching solution text and supplied keys will be replaced.'))return;for(let [i,v] of updates)Object.assign(p.state[i]??={},v);go(p.active);msg('Imported '+updates.length+' entries.')}catch(e){alert(e.message)}}
function analytics(j=-1){leave('analysis');let rows=(j<0?papers:[papers[j]]).flatMap(items),s=stats(rows)
function table(title,fn){let groups=new Map;for(let x of rows){let k=fn(x);if(k){if(!groups.has(k))groups.set(k,[]);groups.get(k).push(x)}}return '<div class="card scroll"><h2>'+title+'</h2><table><tr><th>Group</th><th>Correct</th><th>Wrong</th><th>Skipped</th><th>Ungraded</th><th>Accuracy</th><th>Marks</th><th>Time</th></tr>'+[...groups].map(([k,v])=>{let t=stats(v);return '<tr>'+[k,t.c,t.w,t.sk,t.pending,t.acc,t.marks,clock(t.time)].map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>'}).join('')+'</table></div>'}
app.innerHTML=`<div class="row"><h1 class="grow">Practice analysis</h1><select onchange="analytics(Number(this.value))"><option value="-1">All papers</option>${papers.map((b,i)=>`<option value="${i}" ${i==j?'selected':''}>${esc(b.name)}</option>`).join('')}</select></div><p class="muted">Latest attempt per question · ${s.marks} marks · ${s.w} incorrect · ${s.pending} ungraded</p>${cards(rows)}${table('By topic',x=>x.q.topic)}${table('By paper',x=>x.b.name+' · '+(papers.indexOf(x.b)+1))}${table('By last response date',x=>x.s=='Unattempted'?null:x.a.date)}<section class="card scroll"><div class="row"><h2 class="grow">Question history</h2><select id="find" onchange="draw()">${opts(filters,'All')}</select><button onclick="csv()">Export CSV</button></div><p class="muted">Longest time first. Select a question to revisit it.</p><table><thead><tr><th>Question</th><th>Status</th><th>Response</th><th>Time</th><th>Past attempts</th></tr></thead><tbody id="historyRows"></tbody></table></section>`
rows.sort((x,y)=>(y.a.ms||0)-(x.a.ms||0))
window.draw=()=>{$('historyRows').innerHTML=rows.filter(x=>{let f=$('find').value;return f=='All'||x.s==f||f=='Review'&&x.a.flag||f=='HF'&&x.q.hf}).map(x=>`<tr><td><button class="link" onclick="openPaper(${papers.indexOf(x.b)},'All',${x.i})">${esc(x.b.name)} · ${x.q.prompt?'Book Q'+esc(x.q.id):'Q'+(x.i+1)}</button></td><td><span class="chip ${x.s}">${x.s}</span></td><td>${esc(x.a.answer||'—')}</td><td>${clock(x.a.ms||0)}</td><td>${(x.a.history||[]).map(a=>esc(a.date+' · '+a.answer+' · '+a.result+' · '+clock(a.ms))).join('<br>')}</td></tr>`).join('')};draw()
window.csv=()=>{let data=[['Paper','Question','Topic','Date','Status','Response','Seconds','Notes'],...rows.flatMap(x=>[...(x.a.history||[]),{...x.a,result:x.s}].map(a=>[x.b.name,x.i+1,x.q.topic,a.date,a.result,a.answer,Math.round((a.ms||0)/1000),a.notes]))];let link=document.createElement('a');link.download='practice-history.csv';link.href=URL.createObjectURL(new Blob(['\ufeff'+data.map(row=>row.map(v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)}}
const endpoint='https://zicxicgodmjojxyyhiod.supabase.co'
const publishable='sb_publishable_08UoOXUnSDRBPnS8k5jydQ_iv5jdsek'
let db,uid,storage,source=null,paintId=0,loading=null,pdfjs
function unwrap(res){if(res.error)throw Error(res.error.message);return res.data}
function objectPath(id){return uid+'/'+id+'.pdf'}
async function openDoc(blob){
 pdfjs??=await import('./pdf.js')
 pdfjs.GlobalWorkerOptions.workerSrc=new URL('./worker.js',location.href).href
 return pdfjs.getDocument({data:new Uint8Array(await blob.arrayBuffer()),isEvalSupported:false,stopAtErrors:false}).promise
}
async function scan(f){
 let doc=await openDoc(f),pages=[]
 try{
 if(doc.numPages>200)throw Error('Use a PDF of up to 200 pages.')
 for(let n=1;n<=doc.numPages;n++){
 $('error').textContent='Reading page '+n+' of '+doc.numPages+'…'
 let pg=await doc.getPage(n),v=pg.getViewport({scale:1})
 pages.push((await pg.getTextContent()).items.filter(t=>t.str).map(t=>[t.transform[4]*595/v.width,(v.height-t.transform[5])*842/v.height,t.str]))
 }
 return parsePages(pages)
 }finally{await doc.destroy()}
}
async function api(route,body,h){
 if(route=='list'){
 let result=[],pos=0
 do{let rows=unwrap(await db.from('theta_papers').select('id,name,qs,state,active,rev,created').eq('user_id',uid).order('created_at',{ascending:false}).range(pos,pos+39));result.push(...rows.filter(b=>!b.qs[0]?.embedded));if(rows.length<40)break;pos+=40}while(true)
 return result
 }
 if(route=='save'){
 const {id,state,active,rev,name}=JSON.parse(body)
 let rows=unwrap(await db.from('theta_papers').update({state,active,rev:rev+1,name}).eq('user_id',uid).eq('id',id).eq('rev',rev).select('rev'))
 if(!rows.length)throw Error('A newer version exists. Download your progress backup before reloading.')
 return rows[0]
 }
 if(route=='upload'){
 if(body.size>50000000)throw Error('Choose a PDF under 50 MB.')
 if(!(await body.slice(0,1024).text()).includes('%PDF-'))throw Error('Choose a valid PDF file.')
 let id=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await body.arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('').slice(0,24)
 if(unwrap(await db.from('theta_assets').select('paper').eq('user_id',uid).eq('paper',id).limit(1)).length)throw Error('Already in your test archive. Open it in Marks tracker.')
 if(papers.some(b=>b.id==id))return {id,duplicate:true}
 let n=Number(h['X-Count'])
 if(!Number.isInteger(n)||n<0||n>500)throw Error('Enter a whole number from 1 to 500.')
 let qs=n?Array.from({length:n},(_,i)=>({id:String(i+1),answer:'',parts:[],topic:'Manual',type:'mcq',hf:false})):await scan(body)
 $('error').textContent='Saving private PDF…'
 let r=await storage.upload(objectPath(id),body.slice(0,body.size,'application/pdf'),{contentType:'application/pdf',upsert:false})
 if(r.error&&!(String(r.error.statusCode)==='409'||/already exists/i.test(r.error.message)))throw Error(r.error.message)
 unwrap(await db.from('theta_papers').insert({user_id:uid,id,name:decodeURIComponent(h['X-Name']).slice(0,140),qs,created:today()}))
 return {id}
 }
}
async function pdfFor(b){
 if(source?.id===b.id)return source
 if(loading?.id===b.id)return loading.task
 let obj={id:b.id};loading=obj
 obj.task=(async()=>{let blob=unwrap(await storage.download(objectPath(b.id)))
 let doc=b.qs[0].parts.length?await openDoc(blob):null
 if(loading!==obj){doc?.destroy();throw Error('Paper changed')}
 if(source){URL.revokeObjectURL(source.url);source.doc?.destroy()}
 return source={id:b.id,doc,url:URL.createObjectURL(blob)}})().finally(()=>{if(loading===obj)loading=null})
 return obj.task
}
async function paint(){
 const n=++paintId,b=p,i=p.active,q=b.qs[i],box=$('paperView')
 if(!box)return
 if(q.prompt){
  box.onclick=null
  box.innerHTML=nativeQuestion(q)
  return
 }
 try{
 let {doc,url}=await pdfFor(b)
 if(n!==paintId||p!==b||i!==p.active)return
 $('original').href=url
 if(!doc){box.innerHTML='<iframe title="Original paper" src="'+url+'"></iframe>';return}
 let parts=[]
 for(let [pg,x,y,r,bottom] of q.parts){
 let page=await doc.getPage(pg+1)
 let v=page.getViewport({scale:1750/page.getViewport({scale:1}).width})
 let c=document.createElement('canvas');c.width=Math.ceil((r-x)*v.width/595);c.height=Math.ceil((bottom-y)*v.height/842)
 await page.render({canvasContext:c.getContext('2d'),viewport:v,transform:[1,0,0,1,-x*v.width/595,-y*v.height/842]}).promise
 if(n!==paintId)return
 parts.push(c)
 }
 box.replaceChildren(...parts)
 }catch(e){if(n===paintId)box.textContent='Unable to display this PDF. '+e.message}
}
function download(name,text){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}
function backup(){account();download('Theta-progress-'+today()+'.json',JSON.stringify(papers,null,2))}
function review(){
 account()
 const rows=items(p).map(x=>({question:x.i+1,response:x.a.answer,status:x.s,key:key(p,x.i),seconds:Math.round((x.a.ms||0)/1000),notes:x.a.notes,flag:x.a.flag}))
 download('Review-'+p.id+'.txt','Using the separately attached worksheet, create detailed Class 12 JEE worked solutions. Prioritise mistakes and slow questions. Explain formula choice, steps, unit conversions, checks and traps. Flag ambiguous wording. Return a downloadable UTF-8 JSON file in this format, with actual question numbers, using plain text steps. Include answer only for missing or corrected keys (A-D or number). Partial batches are fine.\n'+JSON.stringify({paper:p.id,questions:{1:{solution:['Step one','Step two','Check']}}})+'\n'+JSON.stringify(rows,null,2))
}
async function sync(){if(mode==='tracker')return trackerHome()
 account();await save();if(failed)return
 try{let rows=await api('list');p=null;papers=rows;libraryHome();msg('Library refreshed.')}catch(e){msg(e.message)}
}
async function boot(){
 try{
 if(!window.supabase)throw Error('Could not load the sign-in library. Check your connection and reload.')
 db=window.supabase.createClient(endpoint,publishable)
 const session=unwrap(await db.auth.getSession()).session
 if(!session){login();return}
 uid=session.user.id
 const owner=unwrap(await db.from('theta_owner').select('user_id').eq('user_id',uid).maybeSingle())
 if(!owner){await db.auth.signOut({scope:'local'});login();$('problem').textContent='This desk is private.';return}
 storage=db.storage.from('theta-private-papers')
 db.auth.onAuthStateChange((event,s)=>{if(event==='SIGNED_OUT'||(s&&s.user.id!==uid)){failed=false;dirty=false;p=null;$('saved').textContent='';location.reload()}})
 papers=await api('list');document.body.classList.remove('guest')
 const worksheet=new URLSearchParams(location.search).get('worksheet')
 const pos=papers.findIndex(b=>b.id===worksheet)
 if(pos>=0)openPaper(pos)
 else trackerHome()
 }catch(e){app.innerHTML='<div class="card"><h2>Could not open your library</h2><p>'+esc(e.message)+'</p>Check setup.sql, your project URL and internet connection. <button onclick="location.reload()">Retry</button> <button onclick="logout()">Sign out</button></div>'}
}
function login(){app.innerHTML=`<div class="signin"><section><div class="brand">θ</div><small>THETA · JEE PRACTICE</small><h1>Your practice desk</h1><p>Pick up your last paper, review mistakes and track your time across devices.</p></section><form class="card" onsubmit="signIn(event)"><h2>Sign in</h2><label>Email<input id="mail" type="email" autocomplete="username" required></label><label>Password<input type="password" id="pass" autocomplete="current-password" required></label><button class="primary" id="signin">Open study desk →</button><p role="alert" id="problem"></p></form></div>`}
async function signIn(e){e.preventDefault();$('signin').disabled=true;try{unwrap(await db.auth.signInWithPassword({email:$('mail').value.trim(),password:$('pass').value}));location.reload()}catch(err){$('problem').textContent=err.message;$('signin').disabled=false}}
async function logout(){account();await save();if(failed&&!confirm('Unsaved changes. Sign out anyway?'))return;try{unwrap(await db.auth.signOut({scope:'local'}));location.reload()}catch(e){msg(e.message)}}

boot()
