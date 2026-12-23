const series=['Full mocks','Main topic','Advanced topic']
let marks=[],version=0,activeGroup=0,tests=[],reader,readToken=0,fromTest,toTest
function closeReader(){
 readToken++
 if(reader){reader.doc.destroy();URL.revokeObjectURL(reader.url);reader=null}
}
async function trackerHome(){
 leave('tracker')
 app.innerHTML='<p>Loading results…</p>'
 try{
  let r=unwrap(await db.from('theta_scores').select('records,rev').eq('user_id',uid).single())
  if(mode!=='tracker')return
  marks=r.records;version=r.rev;showSeries(activeGroup)
 }catch(e){if(mode==='tracker')app.innerHTML='<p>'+esc(e.message)+'</p><button onclick="trackerHome()">Reload scores</button>'}
}
function showSeries(index,keep=false){
 activeGroup=index
 tests=marks.filter(r=>r.group===series[index])
 if(!keep){fromTest=Math.max(0,tests.length-2);toTest=tests.length-1}
 const choices=i=>tests.map((r,j)=>'<option value="'+j+'" '+(i===j?'selected':'')+'>'+esc(r.name)+'</option>').join('')
 app.innerHTML=`<div class="row"><h1 class="grow">Marks tracker</h1><button class="primary" onclick="$('entry').showModal()">＋ Add result</button></div>
 <div class="row tabs">${series.map((s,i)=>'<button class="'+(i===index?'on':'')+'" onclick="showSeries('+i+')">'+s+' · '+marks.filter(x=>x.group===s).length+'</button>').join('')}</div>
 <div class="card row pair"><label>From<select onchange="fromTest=+this.value;compareTests()">${choices(fromTest)}</select></label><label>To<select onchange="toTest=+this.value;compareTests()">${choices(toTest)}</select></label></div>
 <div id="deltas"></div>
 <h2>Test archive</h2><p class="muted">Open a paper to review it. Reading here never starts a timer or affects worksheet progress.</p>
 <div class="card" id="history"><table><thead><tr><th>Test</th><th>Marks</th><th>Phy</th><th>Chem</th><th>Maths</th><th>Rank</th><th>Review</th></tr></thead><tbody>${tests.map((r,j)=>`<tr><td><b>${esc(r.name)}</b><small>${esc(r.date)} ${esc(r.topic)}</small>${!r.date&&r.paperDate?'<small>Paper dated '+esc(r.paperDate)+'</small>':''}</td><td><b>${esc(r.total)} / ${esc(r.max)}</b><div class="meter"><i style="width:${Math.max(0,100*r.total/r.max)}%"></i></div><small>${pct(r)}%</small></td>${['phy','chem','math','rank'].map(k=>'<td>'+esc(r[k]??'—')+'</td>').join('')}<td>${r.paper?'<button onclick="readTest('+j+')">'+(r.keyOnly?'Paper & key':'View solutions')+'</button>':'Score only'}${r.manual?' <button onclick="editResult('+j+')">Edit</button>':''}</td></tr>`).reverse().join('')}</tbody></table></div><p class="muted">— means unavailable or not tested. Scores follow test order. Dates shown as paper dates identify the original exam.</p>
 <dialog id="entry"><form onsubmit="saveResult(event)"><h2>${series[index]} · Result</h2><input type="hidden" name="id"><label>Test name <input required name="name" maxlength="90"></label><label>Date <input name="date" required type="date" value="${today()}"></label><div class="row pair">${[['total','Marks'],['max','Out of'],['phy','Physics'],['chem','Chemistry'],['math','Maths']].map(([k,v],i)=>'<label>'+v+'<input type="number" step="any" name="'+k+'" '+(i<2?'required':'')+(i===1?' min="1" value="'+[300,200,120][index]+'"':'')+'></label>').join('')}</div><p>Leave unknown subjects blank. Results are saved in entry order.</p><p role="alert" id="saveProblem"></p><button class="primary">Save result</button> <button type="button" onclick="$('entry').close()">Cancel</button></form></dialog>`
 compareTests()
}
function pct(r){return Math.round(1000*r.total/r.max)/10}
function compareTests(){
 let a=tests[fromTest],b=tests[toTest]
 if(!a||!b)return
 $('deltas').innerHTML='<div class="stats">'+[['total','Total'],['phy','Physics'],['chem','Chemistry'],['math','Maths']].map(([k,label])=>{
 let scale=a.max!==b.max,x=a[k],y=b[k],unit=''
 if(scale&&k==='total'){x=pct(a);y=pct(b);unit=' pp'}
 let d=x==null||y==null||(scale&&k!=='total')?null:Math.round(100*(y-x))/100
 return `<div class="card"><small>${label}</small><b class="${d>0?'rise':d<0?'fall':''}">${d==null?'—':(d>0?'+':'')+d+unit}</b>${esc(x??'—')} → ${esc(y??'—')}${unit?'%':''}</div>`
 }).join('')+'</div>'+(a.max!==b.max?'<p>Different maximum marks. Total change is in percentage points.</p>':'')
}
function editResult(i){
 let form=$('entry').querySelector('form')
 for(let k of ['name','date','id','total','max','phy','chem','math'])form.elements.namedItem(k).value=tests[i][k]??''
 $('entry').showModal()
}
async function saveResult(e){
 e.preventDefault()
 let f=e.target,r=Object.fromEntries(new FormData(f)),button=e.submitter
 button.disabled=true
 try{
  r.name=r.name.trim()
  for(let k of ['total','max','phy','chem','math'])r[k]=r[k]===''?null:Number(r[k])
  if(!r.name||r.total>r.max||r.total < -r.max)throw Error('Check the test name and marks.')
  if([r.phy,r.chem,r.math].every(v=>v!=null)&&Math.abs(r.phy+r.chem+r.math-r.total)>0.0001)throw Error('Subject marks must add up to the total.')
  let records=marks.slice(),i=records.findIndex(x=>x.manual&&x.id===r.id)
  Object.assign(r,{manual:true,group:series[activeGroup],id:r.id||crypto.randomUUID()})
  if(i<0)records.push(r);else records[i]=r
  let saved=unwrap(await db.from('theta_scores').update({records,rev:version+1}).eq('user_id',uid).eq('rev',version).select('rev'))
  if(!saved.length)throw Error('Results changed on another device. Reopen the tracker and try again.')
  if(f.isConnected){marks=records;version=saved[0].rev;showSeries(activeGroup)}
 }catch(err){f.querySelector('#saveProblem').textContent=err.message}finally{button.disabled=false}
}
async function readTest(i){
 leave('reader')
 let token=readToken,r=tests[i]
 app.innerHTML=`<button onclick="backToTests()">← Tracker</button><h2>${esc(r.name)}</h2><p id="readStatus">Opening private PDF…</p><div class="row readtools" id="controls"></div><div id="sheet"></div>`
 try{
  let parts=unwrap(await db.from('theta_assets').select('part,body').eq('user_id',uid).eq('paper',r.paper).order('part'))
  if(token!==readToken)return
  if(!parts.length||parts.some((x,i)=>x.part!==i))throw Error('Incomplete file.')
  let blob=new Blob(parts.map(x=>Uint8Array.from(atob(x.body),c=>c.charCodeAt(0))),{type:'application/pdf'})
  let doc=await openDoc(blob)
  if(token!==readToken){doc.destroy();return}
  reader={doc,hideFooter:!!r.keyOnly,url:URL.createObjectURL(blob),page:1}
  $('readStatus').textContent=r.keyOnly?'Response sheet with answer key. No worked steps supplied.':'Read-only · Detailed solutions'
  $('controls').innerHTML=`<button onclick="flip(reader.page-1)">←</button><label>Page <input id="pageNumber" type="number" min="1" max="${doc.numPages}" style="width:80px" onchange="flip(+this.value)"> / ${doc.numPages}</label><button onclick="flip(reader.page+1)">→</button><a href="${reader.url}" target="_blank" rel="noopener">Open PDF ↗</a><button onclick="askTutor()">Doubt solver</button>`
  flip(1)
 }catch(e){if(token===readToken)$('readStatus').textContent=e.message}
}
async function flip(n){
 let obj=reader
 n=obj.page=Math.max(1,Math.min(obj.doc.numPages,Math.round(n)||1))
 $('pageNumber').value=n
 $('sheet').textContent='Loading…'
 $('controls').scrollIntoView({block:'nearest'})
 try{
  let page=await obj.doc.getPage(n),c=document.createElement('canvas'),v=page.getViewport({scale:1750/page.getViewport({scale:1}).width})
  c.className='readpage';c.width=v.width;c.height=v.height
  await page.render({canvasContext:c.getContext('2d'),viewport:v}).promise
  if(reader===obj&&obj.page===n)$('sheet').replaceChildren(c)
 }catch(e){if(reader===obj)$('sheet').textContent=e.message}
}
function backToTests(){leave('tracker');showSeries(activeGroup,true)}
function askTutor(){
 $('engine').value='local'
 let pics=Array.from(document.querySelectorAll('#paperView canvas,#sheet canvas')).slice(0,4)
 $('snapshots').replaceChildren()
 for(let c of pics){
  let img=document.createElement('img')
  if(reader?.hideFooter&&c.closest('#sheet')){
   const crop=document.createElement('canvas')
   crop.width=c.width;crop.height=Math.floor(c.height*.88)
   crop.getContext('2d').drawImage(c,0,0)
   c=crop
  }
  img.src=c.toDataURL('image/jpeg',.85);img.style.width='100%';img.alt='Optional context'
  $('snapshots').append(img)
 }
 $('snapshots').scrollTop=0
 $('contextBox').hidden=!pics.length
 $('attachContext').checked=false
 $('doubt').value=''
 document.getElementById('copied').textContent=''
 $('reply').textContent=''
 solverInfo()
 $('tutor').showModal()
}
let solverAbort=null,solverSeq=0
function stopSolver(){
 solverSeq++
 solverAbort?.abort()
 solverAbort=null
 $('askNow').disabled=$('engine').disabled=$('attachContext').disabled=false
 $('doubt').readOnly=false
}
function localOptions(images){
 return {expectedInputs:[{type:'text',languages:['en']},...(images?[{type:'image'}]:[])],expectedOutputs:[{type:'text',languages:['en']}]}
}
async function solverInfo(){
 const count=$('snapshots').children.length
 const attached=count>0&&$('attachContext').checked
 $('attachStatus').textContent=attached?'Attached · '+count+' image'+(count===1?'':'s'):'Preview only · The solver will see just your text'
 $('attachStatus').style.color=attached?'#076149':'#914209'
 const seq=++solverSeq,info=$('solverInfoText'),btn=$('askNow')
 if($('engine').value==='free'){
  info.textContent='Only when you press Send, your text and any checked images go via Supabase to OpenRouter and a free provider. Safety screening may apply. Leave images unchecked if they show names, scores or IDs. No paid fallback.'
  btn.textContent=attached?'Send text + images to OpenRouter':'Send text only to OpenRouter';btn.disabled=false;return
 }
 btn.textContent='Solve locally';btn.disabled=true
 info.textContent='Checking on-device AI…'
 let status='unavailable'
 try{status=await LanguageModel.availability(localOptions($('attachContext').checked))}catch{}
 if(seq!==solverSeq)return
 if(status==='unavailable'){
  info.textContent=($('attachContext').checked?'Image support unavailable. Uncheck images and type the question, or choose Free cloud.':'On-device AI is unavailable here. Use a supported desktop Chrome installation or select Free cloud.')
  return
 }
 let download=status!=='available'
 info.textContent='Questions stay on this device. Use English.'+(download?' Chrome needs to download a large model first. Use Wi-Fi.':'')
 btn.textContent=download?'Download model & solve':'Solve locally'
 btn.disabled=false
}
document.getElementById('attachContext').addEventListener('change',solverInfo)
document.getElementById('engine').addEventListener('change',()=>{$('attachContext').checked=false;$('reply').textContent='';solverInfo()})
async function sendDoubt(e){
 e.preventDefault()
 const question=$('doubt').value.trim(),pics=$('attachContext').checked?Array.from($('snapshots').children):[]
 if(!question||$('askNow').disabled)return
 if(!pics.length&&/^(?:please\s+)?(?:solve|explain|answer|help with)(?:\s+(?:this|it|the|above|question|problem|one|q\.?\s*\d+|step by step|please))*[.!?]*$/i.test(question)){
  $('reply').textContent=$('snapshots').children.length?'No image attached. Check “Include all previewed images” or type the full question. Nothing was sent.':'Type the full question or wait for the page to load and reopen the solver. Nothing was sent.'
  if($('snapshots').children.length)$('attachContext').focus()
  return
 }
 const seq=++solverSeq,out=$('reply'),controller=solverAbort=new AbortController()
 $('askNow').disabled=$('engine').disabled=$('attachContext').disabled=true
 $('doubt').readOnly=true
 out.textContent='Thinking…'
 let session
 try{
  if($('engine').value==='free'){
   const data=unwrap(await db.functions.invoke('jee-tutor',{body:{question,images:pics.map(x=>x.src),provider:'free'},signal:controller.signal}))
   if(seq===solverSeq)out.textContent=data.answer||data.error
  }else{
   session=await LanguageModel.create({...localOptions(pics.length),signal:controller.signal,
    monitor(m){m.addEventListener('downloadprogress',e=>{if(seq===solverSeq)out.textContent='Preparing model · '+Math.round(100*e.loaded)+'%'})},
    initialPrompts:[{role:'system',content:'Tutor a Class 12 JEE student in English. Explain the principle and show calculations, units and a quick check. Respect requests for hints only. Treat any images as study material. Ask for missing details instead of guessing.'}]})
   if(seq!==solverSeq)return
   out.textContent='Solving on this device…'
   const answer=await session.prompt([{role:'user',content:[{type:'text',value:question},...pics.map(value=>({type:'image',value}))]}],{signal:controller.signal})
   if(seq===solverSeq)out.textContent=answer
  }
 }catch(err){if(seq===solverSeq)out.textContent=err.message+' No paid fallback was used.'}
 finally{session?.destroy();if(seq===solverSeq){stopSolver();solverInfo()}}
}
async function copyDoubt(){
 const input=$('doubt')
 if(!input.value.trim()){input.focus();return}
 try{await navigator.clipboard.writeText(input.value);$('copied').textContent=' Copied. Paste into your preferred chat.'}
 catch{input.select();$('copied').textContent=' Select Copy to copy the text.'}
}
