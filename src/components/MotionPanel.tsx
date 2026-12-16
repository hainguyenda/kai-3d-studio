import {isWorld47} from '@/lib/worlds47'
import {stages,actions,checkMotion,type Motion,type Action} from '@/lib/motion'
import {useState} from 'react'

type Props={library:boolean,motion:Motion,save:(v:Motion)=>void,jump:(q:number)=>void,disabled:boolean,progress:number}
export default function MotionPanel({library,motion:m,save,jump,disabled,progress}:Props){
 const [warning,report]=useState('')
 function edit(f:(v:Motion)=>void){
  const v=structuredClone(m);f(v)
  if(!v.actions.some(k=>k.pose==='watch'))delete v.wrist
  const problem=checkMotion(v);report(problem||'')
  if(!problem)save(v)
 }
 const units=[['angle','Góc xoay',-360,360,1],['radius','Khoảng cách',.25,70,.05],['height','Độ cao',.1,32,.05],['aim','Tầm nhìn',0,15,.05],['pan','Lệch ngang',-5,5,.05],['fov','Góc rộng',15,90,1]] as const
 const index=m.camera.reduce((r,c,i)=>c.at<=progress+.0001?i:r,0)
 const lens=m.camera[index]
 function insert(track:'actions'|'camera'){
  edit(v=>{
   const list=v[track],at=Math.round(progress*1000)/1000
   if(list.some(k=>Math.abs(k.at-at)<.001))return
   const next=list.findIndex(k=>k.at>at),i=next<0?list.length:next
   if(track==='actions')v.actions.splice(i,0,{...v.actions[i-1],at});else v.camera.splice(i,0,{...v.camera[i-1],at,cut:false})
  })
 }
 return <fieldset disabled={disabled} className="panel space-y-3 text-xs">
  <div className="flex justify-between"><b className="text-orange-400">CHUYỂN ĐỘNG · {stages[m.set].toUpperCase()}</b><span>{Math.round(progress*100)}% cảnh</span></div>
  <div className="flex flex-wrap items-center gap-2">
  <label className="flex items-center gap-2">Bối cảnh
   <select aria-label="Bối cảnh chuyển động" className="input w-auto" value={m.set} onChange={e=>edit(v=>{
    v.set=e.target.value as Motion['set']
    if(library){
     v.start=0;delete v.life;delete v.build
    }
    if(v.set==="town"&&!v.life)v.life={clock:0,crowd:16}
   })}>{Object.entries(stages).filter(([key])=>library||key==="town"||key==="skyway").map(([key,name])=><option key={key} value={key}>{name}</option>)}</select>
  </label>
  {library&&<label>Vị trí Kai <input className="input w-20" type="number" step={.1} value={m.start} onChange={e=>edit(v=>{v.start=+e.target.value})}/></label>}
  {library&&(isWorld47(m.set)||["town","shinkansen","human_body","dinosaur_world","future_city"].includes(m.set))&&<label>Tốc độ nền <select className="input w-auto" value={m.life?.rate??1} onChange={e=>edit(v=>{v.life={clock:0,...v.life,rate:+e.target.value}})}>
    {[0,.25,.5,1,2].map(r=><option key={r} value={r}>{r?r+"×":"Đứng hình"}</option>)}</select></label>}
  {m.set==="town"&&<label>Giây bắt đầu trong phố <input className="input w-20" type="number" min={0} max={60} step={.1} value={m.life?.clock??0} onChange={e=>edit(v=>{v.life={...v.life,clock:Number(e.target.value)}})}/></label>}
  {m.set==="town"&&<label><input type="checkbox" checked={!!m.life?.lift} onChange={e=>edit(v=>{v.life={clock:0,...v.life,lift:e.target.checked}})}/> Bệ nâng</label>}
  {library&&m.set!=="town"&&m.set!=="skyway"&&<span className="text-studio-muted">Sân khấu nhỏ · Kai dừng ở mép sàn, góc máy sau lưng chuyển về phía trước.</span>}
  {m.natural&&<div className="flex w-full flex-wrap gap-3 items-center mb-2">
    <label className="flex items-center gap-2">Mờ nền <input className="accent-orange-400" type="range" min="0" max="10" value={m.focus??4} onChange={e=>edit(v=>{v.focus=Number(e.target.value)})}/>{m.focus??4}/10</label>
    {m.actions.some(k=>k.pose==='watch')&&<label className="flex gap-1"><input type="checkbox" checked={!!m.wrist} onChange={e=>edit(v=>{
      if(!e.target.checked){delete v.wrist;return}
      const i=v.actions.findIndex(a=>a.pose==='watch'),a=v.actions[i].at,b=v.actions[i+1]?.at??1
      v.wrist=[a+.28*(b-a),a+.92*(b-a)]
    })}/> Cận đồng hồ</label>}
    {m.wrist&&<button className="text-cyan-300" onClick={()=>jump((m.wrist![0]+m.wrist![1])*.5)}>Xem mặt đồng hồ</button>}
  </div>}
  {m.actions.map((k,i)=><div className="flex rounded-md bg-slate-800 p-1" key={i}>
   <button className="px-1 text-cyan-300" onClick={()=>jump(k.at)}>{Math.round(k.at*100)}%</button>
   <select aria-label={'Động tác '+(i+1)} className="bg-slate-800 text-sm px-1 py-1" style={{height:32,minWidth:100}} value={k.pose} onChange={e=>edit(v=>{v.actions[i].pose=e.target.value as Action})}>{Object.entries(actions).map(([id,title])=><option className="bg-slate-900" key={id} value={id}>{title}</option>)}</select>
   {i>0&&<button className="px-1" aria-label="Xoá động tác" onClick={()=>edit(v=>v.actions.splice(i,1))}>×</button>}
  </div>)}
  <button className="btn-ghost text-xs" onClick={()=>insert('actions')}>+ Động tác</button></div>
  <div className="flex flex-wrap items-center gap-2"><span>Máy quay</span>
   {m.camera.map((k,i)=><button key={i} onClick={()=>jump(k.at)} className={i===index?'btn':'btn-ghost'}>{k.cut?'✂ ':''}{Math.round(k.at*100)}%</button>)}
   <button className="btn-ghost" onClick={()=>insert('camera')}>+ Mốc</button>
   {index>0&&<><label><input type="checkbox" checked={!!lens.cut} onChange={e=>edit(v=>{v.camera[index].cut=e.target.checked})}/> Cắt thẳng</label><button onClick={()=>edit(v=>v.camera.splice(index,1))}>Xoá mốc</button></>}
  </div>
  <div className="grid grid-cols-2 gap-x-5 gap-y-2 md:grid-cols-3">{units.map(([key,title,min,max,step])=>{
   const value=lens[key]??(key==='fov'?40:0)
   return <label key={key}>{title} <span className="float-right text-orange-300">{value}</span>
   <input className="block w-full accent-orange-400" type="range" value={value} min={min} max={max} step={step} onChange={e=>edit(v=>{v.camera[index][key]=Number(e.target.value)})}/></label>
  })}</div>
  <p className="text-studio-muted">Kéo thanh thời gian, rồi thêm động tác hoặc mốc máy quay. Bấm vào phần trăm để xem vị trí đã đặt. Mốc tự co giãn theo giọng đọc.</p>
  {warning&&<p role="alert">{warning}</p>}
 </fieldset>
}
