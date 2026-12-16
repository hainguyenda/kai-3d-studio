import type {Episode,Beat,Timeline} from './types'
export function signature(b:Beat){
 const m=b.motion,k=m?.camera[0]
 const view=k?[Math.round(k.angle/35),Math.round(k.radius),Math.round(k.height),m?.cinema?.rig??'base',!!m?.wrist].join('/'):b.cameraPreset
 const act=m?m.actions.map(a=>a.pose).join('/'):b.characterAction
 const set=m?.set??b.scene
 return {view,act,set,key:JSON.stringify([set,act,view,m?.partner,m?.prop])}
}
export function audit(ep:Episode,tl:Timeline,history:string[]=[]){
 const shots=ep.beats.map(signature),old=new Set(history)
 const notes:{i:number,label:string,cost:number}[]=[]
 const add=(i:number,label:string,cost:number)=>notes.push({i,label,cost})
 const opening=shots.filter((s,i)=>tl.starts[i]<15)
 if(tl.total>=12&&new Set(opening.map(s=>s.view)).size<2)add(0,'15 giây đầu ít đổi góc',9)
 shots.forEach((s,i)=>{
  const prev=shots.slice(Math.max(i-4,0),i),b=ep.beats[i],m=b.motion
  if(prev.some(p=>p.key===s.key))add(i,'Lặp bố cục và động tác',8)
  else if(prev.length>=2&&prev.slice(-2).every(p=>p.view===s.view))add(i,'Ba góc máy liên tiếp giống nhau',5)
  if(prev.length>=2&&prev.slice(-2).every(p=>p.act===s.act))add(i,'Lặp chuỗi động tác',4)
  if(old.has(s.key))add(i,'Giống cảnh trong tập đối chiếu',4)
  if(tl.durs[i]>8&&(m?.actions.length??1)<2&&!m?.camera.some(k=>k.cut))add(i,'Cảnh dài, ít thay đổi',6)
  if(m?.actions.some(a=>a.pose==='toss')&&(!m.prop||m.prop==='none'))add(i,'Tung đồ vật khi tay trống',6)
  if([...b.ja_narration].length/Math.max(.1,tl.durs[i])>9)add(i,'Lời Nhật dày so với thời lượng',3)
 })
 const loss=notes.reduce((n,x)=>n+x.cost,0)
 return {notes,score:Math.max(0,100-Math.round(loss* Math.min(1,16/shots.length))),views:new Set(opening.map(s=>s.view)).size}
}
