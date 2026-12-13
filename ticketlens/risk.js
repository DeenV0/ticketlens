// Estimate P(duration > target | duration > current age) in normalized SLA time.
function slaQueue(snapshot, visible, targets, separate=false){
 const history=new Map()
 const group=r=>separate?r.priority:'all'
 for(const r of snapshot){
  if(r.status!=='closed'||!Object.hasOwn(targets,r.priority))continue
  const key=group(r)
  if(!history.has(key))history.set(key,[])
  history.get(key).push(r.minutes/targets[r.priority])
 }
 function above(xs,x){
  let lo=0,hi=xs.length
  while(lo<hi){
   const mid=(lo+hi)>>>1
   if(xs[mid]<=x)lo=mid+1
   else hi=mid
  }
  return xs.length-lo
 }
 for(const xs of history.values())xs.sort((a,b)=>a-b)
 const queue=[]
 let overdue=0,unknown=0
 for(const r of visible){
  if(r.status!=='open')continue
  if(!Object.hasOwn(targets,r.priority)||!Number.isFinite(r.age_minutes)){unknown++;continue}
  const limit=targets[r.priority],left=limit-r.age_minutes
  if(left<0){overdue++;continue}
  const xs=history.get(group(r))||[]
  const used=r.age_minutes/limit,n=above(xs,used),misses=above(xs,1)
  queue.push({r,left,used,n,misses,risk:n>=30?misses/n:null})
 }
 queue.sort((a,b)=>a.left-b.left||a.r.id.localeCompare(b.r.id))
 return {queue,overdue,unknown}
}
if(typeof module!=='undefined')module.exports={slaQueue}
