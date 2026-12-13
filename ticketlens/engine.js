const config=typeof module==='undefined'?model:require('./model.js')
function simulate(){
  let seed=2026
  const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296)}
  const names=Object.keys(config.templates)
  return Array.from({length:config.size},(_,i)=>{
    const group=rand(100), category=names[[29,48,69,87].filter(v=>group>=v).length]
    const description=config.templates[category][i%10]+' · '+config.suffixes[rand(10)]
    const impact=rand(3),urgency=rand(3)
    let level=[4,4,3,3,3,2,2,2,1][impact*3+urgency]
    const noise=rand(100)
    if(noise<9)level=Math.max(1,Math.min(4,level+(noise<4?1:-1)))
    const priority='P'+level,agent='Agent '+String.fromCharCode(65+rand(8))
    const day=rand(90),age=(89-day)*1440+rand(1440)
    const duration=5+Math.floor((rand(1000)/1000)**2*config.limits[priority]*1.4)
    const status=rand(100)<(day>=75?17:3)||duration>age?'open':'closed'
    return {id:'TL-'+String(i+1).padStart(4,'0'),opened:new Date(Date.UTC(2026,8,1+day)).toISOString().slice(0,10),
      description,category,priority,agent,status,minutes:status==='closed'?duration:'',age_minutes:status==='open'?age:'',impact,urgency}
  })
}
function predict(target,input){
  const m=config[target]
  const tokens=input.toLowerCase().replaceAll('đ','d').normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/[a-z0-9]{2,}/g)||[]
  const x=m.words.map((w,i)=>m.idf[i]*tokens.filter(v=>v===w).length)
  const norm=Math.hypot(...x)
  if(!norm)return []
  const p=m.weights.map((w,j)=>Math.exp(m.bias[j]+w.reduce((s,c,i)=>s+c*x[i]/norm,0)))
  const total=p.reduce((a,b)=>a+b,0)
  return m.labels.map((label,i)=>({label,value:p[i]/total})).sort((a,b)=>b.value-a.value)
}
function sla(r,limits){
  if(!Object.hasOwn(limits,r.priority))return 'unknown'
  if(r.status==='closed')return r.minutes<=limits[r.priority]?'met':'missed'
  return r.age_minutes===''?'unknown':r.age_minutes>limits[r.priority]?'overdue':'within'
}
function stats(rows,limits){
  const times=rows.filter(r=>r.status==='closed').map(r=>r.minutes).sort((a,b)=>a-b)
  const n=times.length,counts={met:0,missed:0,overdue:0,within:0,unknown:0}
  for(const r of rows)counts[sla(r,limits)]++
  return {total:rows.length,open:rows.length-n,closed:n,median:n?(times[Math.floor(n/2)]+times[Math.floor((n-1)/2)])/2:null,
    mean:n?times.reduce((a,b)=>a+b,0)/n:null,rate:counts.met+counts.missed?counts.met/(counts.met+counts.missed):null,...counts}
}
function groupBy(rows,k){
  const groups=new Map()
  for(const r of rows){
    const name=r[k]||'—'
    if(!groups.has(name))groups.set(name,[])
    groups.get(name).push(r)
  }
  return [...groups].sort((a,b)=>b[1].length-a[1].length)
}
function parseCSV(text){
  const list=[]
  let quoted=false,row=[],field='',closed=false
  text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')+'\n'
  for(let i=0;i<text.length;i++){
    const x=text[i]
    if(quoted){
      if(x!=='"')field+=x
      else if(text[i+1]==='"'){field+='"';i++}
      else{quoted=false;closed=true}
    }else if(x===','||x==='\n'){
      row.push(field.trim());field='';closed=false
      if(row.length>50)throw Error('CSV')
      if(x==='\n'){
        if(row.length>1||row[0])list.push(row)
        row=[]
        if(list.length>20001)throw Error('Limit')
      }
    }else if(x==='"'&&!field&&!closed)quoted=true
    else if(closed||x==='"')throw Error('CSV')
    else field+=x
  }
  const keys=list.shift()||[],seen=new Set()
  if(quoted||!list.length||new Set(keys).size!==keys.length||!['id','category','minutes','status'].every(k=>keys.includes(k)))throw Error('CSV')
  return list.map((a,i)=>{
    const get=k=>a[keys.indexOf(k)]??''
    const [id,category,status,minutes,age,priority,opened,agent,description]=['id','category','status','minutes','age_minutes','priority','opened','agent','description'].map(get)
    const valid=x=>/^\d{1,8}$/.test(x)
    if(a.length!==keys.length||!id||seen.has(id)||!category||
       (status==='closed'?!valid(minutes):status!=='open'||minutes!=='')||
       (age&&!valid(age))||(priority&&!/^P[1-4]$/.test(priority))||
       (opened&&(!/^\d{4}-\d\d-\d\d$/.test(opened)||!Number.isFinite(Date.parse(opened))||new Date(opened).toISOString().slice(0,10)!==opened)))throw Error('#'+(i+2))
    seen.add(id)
    return {id,category,status,minutes:minutes===''?'':+minutes,age_minutes:age===''?'':+age,priority,opened,agent,description}
  })
}
if(typeof module!=='undefined')module.exports={simulate,predict,stats,sla,parseCSV,groupBy}
