const $=q=>document.querySelector(q)
let vi=(new URLSearchParams(location.search).get('lang')||document.documentElement.lang)==='vi'
const t=(en,v)=>vi?v:en
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const fmt=v=>v==null?'—':v.toLocaleString(vi?'vi-VN':'en-US',{maximumFractionDigits:1})
const pct=v=>v==null?'—':fmt(v*100)+'%'
const mins=v=>v==null?'—':fmt(v)+' '+t('min','phút')
const icons=['M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M3 5h18v14H3zM7 10h10M7 14h6','M16 21v-2a6 6 0 0 0-12 0v2M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M18 5a3 3 0 0 1 0 6M19 15q3 1 3 6','M10 2l2 7 7 2-7 2-2 7-2-7-7-2 7-2zM19 15v6m-3-3h6','M3 3v18h18M8 16v-5m5 5V5m5 11V8']
icons.push('M12 3a9 9 0 1 0 9 9 9 9 0 0 0-9-9M12 7v5l4 2')
const tabs=()=>vi?['Tổng quan','Ticket','Nhân viên','Phân loại ML','So sánh mô hình','Nguy cơ SLA']:['Overview','Tickets','Agents','ML triage','Model comparison','SLA risk']
const fields=()=>({category:t('Category','Danh mục'),priority:t('Priority','Ưu tiên'),status:t('Status','Trạng thái'),agent:t('Agent','Nhân viên'),sla:'SLA'})
const statuses=()=>({open:t('Open','Đang mở'),closed:t('Closed','Đã đóng'),met:t('Met','Đạt'),missed:t('Missed','Trễ hạn'),overdue:t('Overdue','Quá hạn'),within:t('Within target','Trong hạn'),unknown:t('Unavailable','Chưa có')})
const label=k=>Object.hasOwn(statuses(),k)?statuses()[k]:k
let rows=simulate(),fileName='',limits={...model.limits},page=0,offset=0,filters={},search='',target='category',method='Logistic Regression',order='total'
let form={text:'Máy in không nhận lệnh',impact:1,urgency:1},classified=false
const source=()=>fileName||t('Synthetic sample · 5,000 tickets','Mẫu mô phỏng · 5.000 ticket')
const files=['id','opened','description','category','priority','agent','status','minutes','age_minutes','impact','urgency']
function table(head,rows,raw=false){
 return '<div class="scroll" tabindex="0" role="region" aria-label="'+t('Scrollable table','Bảng có thể cuộn')+'"><table><thead><tr>'+head.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+(raw?x:esc(x))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
function dropdown(id,items,value,title){
 return `<select id="${id}" aria-label="${esc(title)}">${items.map(([k,v])=>`<option value="${esc(k)}" ${String(value)===String(k)?'selected':''}>${esc(v)}</option>`).join('')}</select>`
}
function bars(data,total){
 return data.map(([name,n])=>`<div class="bars"><b title="${esc(name)}">${esc(name)}</b><div class="track"><div style="width:${100*n/(total||1)}%"></div></div>${fmt(n)}</div>`).join('')
}
const searchTerms=new WeakMap()
function current(){
 const criteria=Object.entries(filters).filter(([,v])=>v)
 const q=search.toLowerCase()
 if(!criteria.length&&!q)return rows
 return rows.filter(r=>{
  for(const [k,v] of criteria)if((k==='sla'?sla(r,limits):r[k])!==v)return false
  if(!q)return true
  if(!searchTerms.has(r))searchTerms.set(r,(r.id+' '+r.description).toLowerCase())
  return searchTerms.get(r).includes(q)
 })
}
function topStats(s){
 const items=[[t('Total tickets','Tổng ticket'),fmt(s.total),t('Closed','Đã đóng')+' · '+fmt(s.closed)],
 [t('Open tickets','Chưa xử lý xong'),fmt(s.open),t('Overdue','Quá hạn')+' · '+fmt(s.overdue)],
 [t('Median resolution','Trung vị xử lý'),mins(s.median),t('Mean','Trung bình')+' · '+mins(s.mean)],
 [t('SLA compliance','Tỷ lệ đạt SLA'),pct(s.rate),fmt(s.met)+' / '+fmt(s.met+s.missed)+' '+t('eligible','đủ dữ liệu')]]
 return '<div class="metrics">'+items.map(([a,b,c])=>`<div class="metric"><p>${a}</p><strong>${b}</strong><span class="tag">${c}</span></div>`).join('')+'</div>'
}
function chart(data){
 const days=groupBy(data.filter(r=>r.opened),'opened').sort(([a],[b])=>a.localeCompare(b))
 if(!days.length)return '<p>'+t('No opening dates supplied.','Không có ngày mở ticket.')+'</p>'
 const step=Math.ceil(days.length/30),points=[]
 for(let i=0;i<days.length;i+=step){
  const chunk=days.slice(i,i+step),tickets=chunk.flatMap(x=>x[1])
  points.push([chunk[0][0],tickets.length,tickets.filter(r=>r.status==='closed').length])
 }
 const high=Math.max(...points.map(x=>x[1])),dx=530/points.length
 return `<div class="legend"><span>${t('Opened','Đã mở')}</span><span>${t('Now closed','Hiện đã đóng')}</span></div><div class="graph"><svg class="chart" viewBox="0 0 590 232" role="img" aria-label="Ticket volume">
 ${[0,.25,.5,.75,1].map(n=>`<path d="M41 ${195-178*n}H577" stroke="#e3ebf3"/><text x="36" y="${199-178*n}" text-anchor="end" fill="#546782" font-size="12">${Math.round(high*n)}</text>`).join('')}
 ${points.map(([day,total,closed],i)=>`<g><title>${day} · ${closed}/${total}</title>${[total,closed].map((v,j)=>`<rect x="${45+dx*(i+.08+j*.41)}" y="${195-v/high*178}" width="${dx*.37}" height="${v/high*178}" rx="2" fill="${j?'#7580db':'#088477'}"/>`).join('')}${i%Math.ceil(points.length/5)===0?`<text x="${45+i*dx}" y="218" font-size="12" fill="#546782">${day.slice(5)}</text>`:''}</g>`).join('')}</svg></div>
 <p>${days[0][0]} – ${days.at(-1)[0]} · ${step} ${t('active dates per group, by opening date','ngày có ticket mỗi nhóm, theo ngày mở')}</p>`
}
const teamHead=()=>[fields().agent,t('Total','Tổng'),label('open'),label('closed'),t('Median (min)','Trung vị (phút)'),t('Mean (min)','TB (phút)'),label('overdue'),'SLA %']
function grouped(data,field){
 return groupBy(data,field).map(([name,list])=>({name,...stats(list,limits)})).sort((a,b)=>(b[order]??-1)-(a[order]??-1)).map(r=>[r.name,r.total,r.open,r.closed,r.median,r.mean==null?'—':+r.mean.toFixed(1),r.overdue,r.rate==null?'—':+(100*r.rate).toFixed(1)])
}
function deadlines(data){
 const queue=data.filter(r=>r.status==='open'&&sla(r,limits)!=='unknown')
  .map(r=>({r,left:limits[r.priority]-r.age_minutes}))
  .filter(x=>x.left<=60)
  .sort((a,b)=>a.left-b.left||a.r.priority.localeCompare(b.r.priority))
 const head=['ID',fields().priority,fields().agent,fields().category,'SLA']
 const entries=queue.slice(0,10).map(({r,left})=>[r.id,r.priority,r.agent||'—',r.category,
  left<0?label('overdue')+' · '+mins(-left):left===0?t('Due now','Đến hạn'):t('Left','Còn')+' · '+mins(left)])
 return `<div class="box" id="deadlines"><h2>${t('Open tickets due within 60 min or overdue','Ticket đang mở quá hạn hoặc còn tối đa 60 phút')} · ${queue.length}</h2>
 <p>${t('Up to 10 earliest deadlines in the filtered snapshot.','Tối đa 10 hạn xử lý sớm nhất theo bộ lọc tại thời điểm chụp dữ liệu.')}</p>
 ${entries.length?table(head,entries):t('No matching deadlines.','Không có hạn xử lý phù hợp.')}</div>`
}
function overview(data,printing=false){
 const p=grouped(data,'priority')
 return (printing?'':'<button class="primary" id="openRisk">'+t("Review SLA risk →","Xem nguy cơ SLA →")+'</button>')+deadlines(data)+`<div class="split"><div class="box"><h2>${t('Ticket volume','Lượng ticket')}</h2>${chart(data)}</div>
 <div class="box"><h2>${t('Top categories','Nhóm phổ biến')}</h2>${bars(groupBy(data,'category').slice(0,7).map(([k,v])=>[k,v.length]),data.length)}</div></div>
 <div class="box"><h2>${t('Resolution by priority','Xử lý theo mức ưu tiên')}</h2>${table([fields().priority,...teamHead().slice(1)],p)}</div>`
}
function tickets(data){
 const show=(x,k)=>`<span class="badge ${['missed','overdue','P1'].includes(k)?'red':['met','closed'].includes(k)?'green':''}">${esc(x)}</span>`
 return `<div class="box">${table(['ID',t('Opened','Ngày mở'),t('Description','Mô tả'),fields().category,fields().agent,fields().priority,fields().status,t('Elapsed (min)','Thời gian (phút)'),'SLA'],data.slice(offset,offset+20).map(r=>[esc(r.id),esc(r.opened),esc(r.description),esc(r.category),esc(r.agent),show(r.priority||'—',r.priority),show(label(r.status),r.status),fmt(r.status==='closed'?r.minutes:r.age_minutes===''?null:r.age_minutes),show(label(sla(r,limits)),sla(r,limits))]),true)}
 <div class="row foot"><p>${offset+1}–${Math.min(offset+20,data.length)} / ${data.length}</p><div class="actions"><button id="prev" ${offset===0?'disabled':''}>${t('Previous','Trước')}</button><button id="next" ${offset+20>=data.length?'disabled':''}>${t('Next','Tiếp')}</button></div></div></div>`
}
function agents(data){
 return `<div class="box"><div class="row"><h2>${t('Workload by agent','Khối lượng theo nhân viên')}</h2>${dropdown('sort',[['total',t('Total','Tổng')],['open',label('open')],['median',t('Median','Trung vị')],['rate','SLA %']],order,'Sort')}</div>
 <p>${t('Use alongside case complexity and workload. These figures alone cannot establish performance.','Cần xét thêm độ khó và khối lượng công việc khi đọc các chỉ số này.')}</p>${table(teamHead(),grouped(data,'agent'))}</div>`
}
function triage(){
 return `<div class="split equal"><form class="box" id="predict"><h2>${t('Describe the issue','Mô tả sự cố')}</h2><p>${t('Use Vietnamese or English. Omit private information.','Dùng tiếng Việt hoặc Anh. Không nhập thông tin riêng tư.')}</p>
 <textarea required maxlength="1500" aria-label="Description">${esc(form.text)}</textarea><div class="actions">
 ${['impact','urgency'].map((k,i)=>{
 const values=i?(vi?['Có thể chờ','Khó làm việc','Ngừng việc']:['Can wait','Disrupted','Work stopped']):(vi?['Một người','Một nhóm','Toàn công ty']:['One person','Team','Organization'])
 return `<label>${i?t('Urgency','Khẩn cấp'):t('Impact','Phạm vi')}${dropdown(k,values.map((x,j)=>[j,x]),form[k],k)}</label>`}).join('')}</div>
 <button class="primary space">${t('Predict','Dự đoán')}</button></form><div class="box" id="output"></div></div>
 <p>${t('Logistic Regression trained on synthetic data. Category uses description only. Priority uses impact and urgency only. Scores are uncalibrated. Verify before routing.','Logistic Regression học từ dữ liệu mô phỏng. Phân loại dùng mô tả. Ưu tiên chỉ dùng phạm vi và độ khẩn cấp. Điểm chưa hiệu chuẩn. Cần kiểm tra trước khi phân công.')}</p>`
}
function inference(){
 const output=$('#output')
 if(!classified){output.innerHTML='<h2>'+t('Suggested routing','Gợi ý phân loại')+'</h2><p>'+t('Submit the issue to see category and priority scores.','Nhấn Dự đoán để xem điểm từng nhóm và mức ưu tiên.')+'</p>';return}
 const a=predict('category',form.text),p=predict('priority','impact'+form.impact+' urgency'+form.urgency)
 const show=(scores,title)=>`<h3>${title}</h3><div class="prediction">${scores[0]?.value>=.45?esc(scores[0].label):t('Needs review','Cần xem xét')}</div>${bars(scores.map(x=>[x.label,Math.round(x.value*100)]),100)}`
 const explain=(scores,key,input)=>{
  if(!scores.length)return ''
  const m=model[key],winner=m.labels.indexOf(scores[0].label),runner=m.labels.indexOf(scores[1].label)
  const tokens=input.toLowerCase().replaceAll('đ','d').normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/[a-z0-9]{2,}/g)||[]
  const words=m.words.map((w,i)=>[w,m.idf[i]*tokens.filter(x=>x===w).length*(m.weights[winner][i]-m.weights[runner][i])]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,4)
  return words.length?'<p>'+t('Signals favoring ','Tín hiệu nghiêng về ')+esc(scores[0].label)+t(' over ',' so với ')+esc(scores[1].label)+' · '+words.map(x=>esc(x[0])).join(', ')+'</p>':''
 }
 output.innerHTML=show(a,fields().category+' (%)')+explain(a,'category',form.text)+show(p,fields().priority+' (%)')+explain(p,'priority','impact'+form.impact+' urgency'+form.urgency)
}
function compare(){
 const m=config[target],matrix=m.scores[method].matrix
 return `<div class="box space"><div class="row"><h2>${t('Holdout results','Kết quả trên tập kiểm tra')}</h2>${dropdown('target',[['category',fields().category],['priority',fields().priority]],target,'Target')}</div>
 <p>${t('4,000 training and 1,000 test tickets. Description templates are held out. Priority rules are shared across both sets. All scores below are synthetic and do not evaluate your imported data.','4.000 ticket huấn luyện và 1.000 ticket kiểm tra. Tách mẫu mô tả giữa hai tập. Quy tắc sinh ưu tiên dùng chung. Chỉ số chỉ áp dụng cho dữ liệu mô phỏng, không đánh giá tệp nhập.')}</p>
 ${table([t('Model','Mô hình'),'Accuracy','Precision · macro','Recall · macro','F1 · macro'],Object.entries(m.scores).map(([k,s])=>[k,...[s.accuracy,s.precision,s.recall,s.f1].map(pct)]))}</div>
 <div class="box"><div class="row"><h2>${t('Confusion matrix','Ma trận nhầm lẫn')}</h2>${dropdown('method',Object.keys(m.scores).map(k=>[k,k]),method,'Model')}</div>
 <p>${t('Rows are actual classes. Columns are predictions.','Hàng là nhãn thực tế. Cột là dự đoán.')}</p>
 <div class="confusion">${table(['',...m.labels],matrix.map((r,i)=>[m.labels[i],...r.map(n=>`<div style="padding:8px;background:rgba(43,190,169,${n/Math.max(...r,1)*.55})">${n}</div>`)]),true)}</div></div>`
}

let separate=false,riskOffset=0
function riskView(data){
 const {queue,overdue,unknown}=slaQueue(rows,data,limits,separate)
 const scored=queue.filter(x=>x.risk!==null)
 const cards=[[t('Within target','Trong hạn'),queue.length,t('Open tickets','Ticket đang mở')],
 [t('Due within 60 min','Còn tối đa 60 phút'),queue.filter(x=>x.left<=60).length,t('Including due now','Gồm cả đến hạn ngay')],
 [label('overdue'),overdue,t('Already late','Đã trễ hạn')],
 [t('Unscored','Chưa ước tính'),unknown+queue.length-scored.length,t('Missing data or small sample','Thiếu dữ liệu hoặc mẫu nhỏ')]]
 const heading=['ID',fields().priority,t('Time left','Thời gian còn'),t('SLA used','Đã dùng'),t('Historical misses','Trễ trong mẫu'),t('Estimated risk','Nguy cơ ước tính')]
 const focus=queue.find(x=>x.risk!==null)
 if(riskOffset>=queue.length)riskOffset=0
 const cells=queue.slice(riskOffset,riskOffset+15).map(x=>[esc(x.r.id),x.r.priority,mins(x.left),
  '<div class="slaUsage"><span style="width:'+x.used*100+'%"></span></div>'+pct(x.used),fmt(x.misses)+' / '+fmt(x.n),
  x.risk===null?'—':'<b class="estimate">'+pct(x.risk)+'</b>'])
 const bench=t('Synthetic benchmark','Đối chiếu trên mẫu mô phỏng')
 return '<div class="metrics">'+cards.map(([a,b,c])=>'<div class="metric"><p>'+a+'</p><strong>'+fmt(b)+'</strong><span class="tag">'+c+'</span></div>').join('')+'</div>'+
 `<section class="box" id="queue"><div class="row"><h2>${t('Review by deadline','Xem theo hạn xử lý')}</h2>
 ${dropdown('pool',[['all',t('All priorities','Mọi mức ưu tiên')],['same',t('Same priority','Cùng mức ưu tiên')]],separate?'same':'all',t('Reference group','Nhóm đối chiếu'))}</div>
 <p>${t('Filters apply to open tickets. The reference group uses all eligible closed tickets in this file. A dash means fewer than 30 comparable cases.','Bộ lọc áp dụng cho ticket mở. Nhóm đối chiếu lấy từ toàn bộ ticket đã đóng đủ dữ liệu trong tệp. Dấu gạch ngang nghĩa là có dưới 30 trường hợp tương tự.')}</p>
 ${cells.length?table(heading,cells,true):'<p>'+t('No open tickets within target. Check filters, priority and age_minutes.','Không có ticket mở trong hạn. Kiểm tra bộ lọc, ưu tiên và age_minutes.')+'</p>'}
 ${queue.length>15?`<div class="actions space"><button id="riskPrev" ${!riskOffset?'disabled':''}>${t('Previous','Trước')}</button>${riskOffset+1}–${Math.min(queue.length,riskOffset+15)} / ${queue.length}<button id="riskNext" ${riskOffset+15>=queue.length?'disabled':''}>${t('Next','Tiếp')}</button></div>`:''}
 </section><div class="split"><section class="box explanation"><h2>${t('How to read the estimate','Cách đọc ước tính')}</h2>
 ${focus?`<strong>${esc(focus.r.id)} · ${pct(focus.risk)}</strong><p>${t('Of','Trong')} ${fmt(focus.n)} ${t('closed tickets that used more than','ticket đã đóng dùng hơn')} ${pct(focus.used)} ${t('of their target,','thời hạn,')} ${fmt(focus.misses)} ${t('missed the deadline.','ticket trễ hạn.')}</p>`:''}
 <p>${t('This estimate excludes unresolved outcomes and may understate risk. Check the deadline and business impact before acting.','Ước tính bỏ qua hồ sơ chưa có kết quả nên có thể thấp hơn thực tế. Xem hạn và mức ảnh hưởng trước khi xử lý.')}</p></section>
 <section class="box"><h2>${bench}</h2><p>${t('At half the SLA window, 239 of 621 test cases later missed their deadline. Lower Brier scores indicate smaller probability errors.','Tại mốc 50% thời hạn, 239 trong 621 trường hợp kiểm thử sau đó trễ hạn. Điểm Brier càng thấp thì sai số xác suất càng nhỏ.')}</p>
 ${table([t('Method','Phương pháp'),'Brier'],[[t('Pooled','Gộp nhóm'),'0.23679'],[t('By priority','Theo ưu tiên'),'0.23929'],['Logistic regression','0.23924']])}
 <a class="benchLink" href="https://github.com/DeenV0/ticketlens/blob/main/SLA.md">${t('Method and limitations','Phương pháp và giới hạn')} ↗</a></section></div>`
}

let filterFrame
function draw(){
 cancelAnimationFrame(filterFrame)
 const box=$('#content')
 if(page===3){
  box.innerHTML=triage();inference()
  $('#predict').oninput=()=>{classified=false;form={text:$('textarea').value,impact:$('#impact').value,urgency:$('#urgency').value};inference()}
  $('#predict').onsubmit=e=>{e.preventDefault();classified=true;inference()}
  return
 }
 if(page===4){
  box.innerHTML=compare()
  $('#target').onchange=e=>{target=e.target.value;draw()}
  $('#method').onchange=e=>{method=e.target.value;draw()}
  return
 }
 if(page===5){
  $('#excel').disabled=false
  box.innerHTML=riskView(current())
  $('#pool').onchange=e=>{separate=e.target.value==='same';riskOffset=0;draw()}
  if($('#riskNext')){
   $('#riskNext').onclick=()=>{riskOffset+=15;draw()}
   $('#riskPrev').onclick=()=>{riskOffset-=15;draw()}
  }
  return
 }
 const data=current(),s=stats(data,limits)
 $('#excel').disabled=$('#pdf').disabled=!data.length
 if(!data.length){box.innerHTML='<p class="space">'+t('No matches. Reset filters.','Không có kết quả. Hãy đặt lại bộ lọc.')+'</p>';return}
 box.innerHTML=topStats(s)+[overview,tickets,agents][page](data)+`<p class="foot">${t('SLA uses elapsed minutes, including weekends. Compliance counts closed tickets with a priority only. Missing priority or open age is excluded.','SLA tính phút liên tục, kể cả cuối tuần. Tỷ lệ đạt chỉ xét ticket đã đóng có ưu tiên. Không suy đoán khi thiếu ưu tiên hoặc tuổi ticket.')} · ${label('unknown')}: ${s.unknown}</p>`
 if(page===0)$('#openRisk').onclick=()=>{page=5;riskOffset=0;render()}
 if(page===1){
  $('#prev').onclick=()=>{offset-=20;draw()}
  $('#next').onclick=()=>{offset+=20;draw()}
 }
 if(page===2)$('#sort').onchange=e=>{order=e.target.value;draw()}
}
function reset(){
 filters={};search='';offset=0;riskOffset=0;render()
}
function render(){
 document.documentElement.lang=vi?'vi':'en'
 $('#lang').textContent=vi?'EN':'VI'
 $('#source').textContent=page===3||page===4?t('Synthetic models · 2026','Mô hình thử nghiệm · 2026'):source()
 $('h1').textContent=tabs()[page]
 $('nav').innerHTML=tabs().map((x,i)=>`<button data-page="${i}" class="${i===page?'on':''}"><svg viewBox="0 0 24 24"><path d="${icons[i]}"/></svg>${x}</button>`).join('')
 document.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>{page=+b.dataset.page;offset=0;riskOffset=0;render()})
 $('#import').textContent=t('Import CSV','Nhập CSV')
 $('#excel').hidden=page===3||page===4;$('#pdf').hidden=page>2
 $('#inputs').innerHTML=''
 if(page<3||page===5){
  $('#inputs').innerHTML=`<div class="filters">${Object.entries(fields()).map(([k,title])=>{
   const options=k==='sla'?['met','missed','overdue','within','unknown']:[...new Set(rows.map(r=>r[k]).filter(Boolean))].sort()
   return dropdown(k,[['',title],...options.map(x=>[x,k==='status'||k==='sla'?label(x):x])],filters[k],title)
  }).join('')}<input type="search" id="search" aria-label="${t('Search by ID or description','Tìm theo mã hoặc mô tả')}" placeholder="${t('ID or description','Mã hoặc mô tả')}" value="${esc(search)}"><button id="reset">${t('Reset','Đặt lại')}</button></div>
  <details><summary>${t('SLA targets & data options','Ngưỡng SLA và dữ liệu')}</summary><form class="actions space" id="limits">
  ${Object.entries(limits).map(([k,v])=>`<label>${k} <input required type="number" min="1" max="999999" step="1" value="${v}" name="${k}"></label>`).join('')}
  <button>${t('Apply minutes','Áp dụng phút')}</button></form>
  <p>${t('CSV up to 5 MB or 20,000 rows. Unique ID per ticket. Open rows need blank minutes. Closed rows need whole minutes. Imported files replace the sample locally until reload.','CSV tối đa 5 MB và 20.000 dòng. Mỗi mã một dòng. Ticket open để trống minutes, closed nhập số phút nguyên. Tệp nhập thay thế mẫu trong trình duyệt cho đến khi tải lại.')}</p>
  <p>id, category, status, minutes · ${t('Optional','Tùy chọn')}: priority (P1–P4), age_minutes, opened (YYYY-MM-DD), agent, description</p>
  <div class="actions"><button id="demo">${t('Use sample','Dùng dữ liệu mẫu')}</button><button id="sample">${t('Sample CSV','Tải CSV mẫu')}</button></div></details>`
  $('.filters').oninput=e=>{
   if(e.target.id==='search')search=e.target.value
   else filters[e.target.id]=e.target.value
   offset=0;riskOffset=0;cancelAnimationFrame(filterFrame);filterFrame=requestAnimationFrame(draw)
  }
  $('#limits').onsubmit=e=>{e.preventDefault();for(const [k,v] of new FormData(e.target))limits[k]=+v;offset=0;riskOffset=0;draw()}
  $('#reset').onclick=reset
  $('#demo').onclick=()=>{fileName='';rows=simulate();$('#error').textContent='';reset()}
  $('#sample').onclick=()=>{
   const lines=simulate().map(r=>files.map(k=>'"'+String(r[k]).replaceAll('"','""')+'"').join(','))
   download('ticketlens-synthetic.csv',new Blob(['\uFEFF'+files.join(',')+'\r\n'+lines.join('\r\n')],{type:'text/csv'}))
  }
 }
 draw()
}
function download(name,blob){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),2500)
}
function scope(){
 return [source(),...Object.entries(filters).filter(([,v])=>v).map(([k,v])=>k+'='+v),search,...Object.entries(limits).map(([k,v])=>k+' ≤ '+v+' min')].filter(Boolean).join(' · ')
}
$('#excel').onclick=()=>{
 if(page===5){
  const {queue,overdue,unknown}=slaQueue(rows,current(),limits,separate)
  download('TicketLens-SLA.xlsx',workbook({
   Scope:[['Source',scope()],['Reference',separate?'Same priority':'All priorities'],['Already overdue',overdue],['Missing age or priority',unknown],['Note','Closed history only. Risk is blank below 30 comparable outcomes.']],
   Queue:[['ID','Priority','Remaining minutes','SLA consumed (%)','Misses','Reference size','Risk (%)'],...queue.map(x=>[x.r.id,x.r.priority,x.left,Math.round(1000*x.used)/10,x.misses,x.n,x.risk==null?'':Math.round(1000*x.risk)/10])]
  }))
  return
 }
 const data=current(),s=stats(data,limits)
 download('TicketLens.xlsx',workbook({
  Summary:[['TicketLens',source()],['Scope',scope()],...Object.entries(s)],
  Tickets:[[...files,'sla'],...data.map(r=>[...files.map(k=>r[k]),sla(r,limits)])],
  Agents:[teamHead(),...grouped(data,'agent')],
  Categories:[[fields().category,...teamHead().slice(1)],...grouped(data,'category')]
 }))
}
$('#pdf').onclick=()=>{
 const data=current()
 $('#print').innerHTML='<h1>TicketLens</h1><p>'+esc(scope())+'</p>'+topStats(stats(data,limits))+overview(data,true)+'<h2>'+tabs()[2]+'</h2>'+table(teamHead(),grouped(data,'agent'))
 window.print()
}
$('#lang').onclick=()=>{vi=!vi;render()}
$('#import').onclick=()=>$('#file').click()
$('#file').onchange=async e=>{
 const f=e.target.files[0];e.target.value=''
 if(!f)return
 try{
  if(f.size>5000000)throw Error('5 MB')
  const parsed=parseCSV(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()))
  rows=parsed;fileName=f.name;page=0;$('#error').textContent='';$('#print').replaceChildren();reset()
 }catch(err){$('#error').textContent=t('Unable to import. Check CSV columns, IDs and durations. ','Không thể nhập. Kiểm tra cột, mã và thời gian. ')+err.message}
}
render()
