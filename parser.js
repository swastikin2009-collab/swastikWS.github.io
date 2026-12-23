function parsePages(pages){
 let end=pages.findIndex(L=>L.some(t=>/^ANSWER\s*KEY/i.test(t[2].trim())))
 if(end<0)end=pages.length
 const key={},qs=[],rx=/^Q\s*(\d+)[.)]/i
 for(let L of pages.slice(end))for(let [x,y,s] of L){
  let m=rx.exec(s.trim());if(!m)continue
  let line=L.filter(t=>Math.abs(t[1]-y)<2&&t[0]>=x&&t[0]<x+120).sort((a,b)=>a[0]-b[0]).map(t=>t[2]).join('').trim()
  let a=line.replace(rx,'').trim().match(/^(?:\(([1-4A-D])\)|([A-D])\b|([+−-]?\d+(?:\.\d+)?))/)
  if(a)key[m[1]]=a[1]?('ABCD'[Number(a[1])-1]||a[1]):a[2]||a[3].replace('−','-')
 }
 let two=pages.slice(0,end).some(L=>L.some(([x,y,s])=>x>295&&rx.test(s.trim())))
 let topic='Section A',q
 for(let i=0;i<end;i++)for(let [x,r] of two?[[39,296],[300,557]]:[[16,579]]){
  let L=pages[i].filter(t=>t[0]>=x&&t[0]<r&&t[1]>34&&t[1]<778&&t[2].trim())
  let events=[]
  for(let [xx,y,s] of L){s=s.trim();let m=rx.exec(s)
   if(m)events.push([Math.max(34,y-17.5),m[1]])
   else if(/^(SECTION\s+[A-Z]|LAST \d+ RUNS)$/i.test(s)){
    let name=L.filter(t=>t[0]>xx&&Math.abs(t[1]-y)<2&&!rx.test(t[2])).map(t=>t[2]).join('').split('—')[0].trim()||s
    if(!qs.length)topic=name
    events.push([y-15,null,name])
   }}
  let start=34;events.sort((a,b)=>a[0]-b[0]);events.push([778])
  for(let [y,n,name] of events){
   if(q&&y>start+1){let txt=L.filter(t=>t[1]>=start&&t[1]<y).map(t=>t[2]).join(' ')
    if(txt||y-start>45){q.parts.push([i,x,start,r,y]);q.hf||=/\bHF\b/.test(txt);if(/numerical value/i.test(txt))q.type='num'}}
   if(n){let answer=key[n]||'';q={id:n,answer,topic,parts:[],type:answer&&!/^[A-D]$/.test(answer)?'num':'mcq',hf:false};qs.push(q)}
   else if(name){topic=name;q=null}
   start=y
  }
 }
 if(!qs.length||qs.length>500||qs.some((q,i)=>+q.id!==i+1||!q.parts.length)||Object.keys(key).length&&Math.max(...Object.keys(key).map(Number))!==qs.length)throw Error('Numbering could not be verified. Enter a question count in Manual mode.')
 return qs
}
