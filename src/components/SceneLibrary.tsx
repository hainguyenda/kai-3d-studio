import {useState} from 'react'
import {defaults as base,scenes47,scenes45,portable,transfer,readBank,type Scope,type Template} from '@/lib/sceneBank'
import {actions,stages} from '@/lib/motion'
import type {Beat} from '@/lib/types'
const key='kai.motion.library.v43'
const encode=(items:Template[])=>JSON.stringify({version:'kai-scenes-1',items})
export default function SceneLibrary({extended,enhanced,beat,index,save,duration}:{extended:boolean,enhanced:boolean,beat:Beat,index:number,save:(b:Beat)=>void,duration:number}){
 const defaults=extended?scenes47.concat(scenes45,base):enhanced?scenes45.concat(base):base
 const [bank,update]=useState<Template[]>(()=>{try{return readBank(localStorage.getItem(key)||'')}catch{return []}})
 const [id,select]=useState(enhanced?0:10),[scope,mode]=useState<Scope>('all'),[msg,say]=useState('')
 const [undo,record]=useState<{before:Beat,after:Beat}>()
 const all=defaults.concat(bank),item=all[id]||defaults[0],m=item.motion
 function commit(items:Template[],i:number,message:string){
  if(items.length>250)return say('Tối đa 250 mẫu. Hãy xuất kho rồi xóa bớt mẫu.')
  try{localStorage.setItem(key,encode(items))}catch{return say('Trình duyệt không lưu được. Kiểm tra dung lượng hoặc quyền lưu trữ.')}
  update(items);select(i);say(message)
 }
 function add(){
  if(!beat.motion)return
  const name=prompt('Tên mẫu dùng chung',stages[beat.motion.set]+' · '+(bank.length+1))?.trim()
  if(!name)return
  if(name.length>60)return say('Tên mẫu tối đa 60 ký tự.')
  commit([...bank,{name,motion:portable(beat.motion)}],all.length,'Đã lưu trên trình duyệt này.')
 }
 function apply(){
  const motion=beat.motion?transfer(beat.motion,m,scope):portable(m)
  const after={...beat,motion,previewSeconds:beat.previewSeconds??duration}
  record({before:beat,after});save(after);say('Đã áp dụng cho cảnh '+(index+1))
 }
 function download(){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([encode(bank)],{type:'application/json'}))
  a.download='Kai-Scenes.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 async function upload(file:File){
  try{
   if(file.size>5000000)throw Error()
   const items=readBank(await file.text())
   const fresh=items.filter(i=>!bank.some(b=>JSON.stringify(i)===JSON.stringify(b)))
   if(!fresh.length)return say('Không có mẫu mới.')
   commit(bank.concat(fresh),all.length,'Đã thêm '+fresh.length+' mẫu.')
  }catch{say('Kho không hợp lệ. Hãy chọn JSON đã lưu bằng Xuất kho.')}
 }
 return <div className="mt-3 border-t border-studio-line pt-3 space-y-2 text-xs">
  <div className="flex flex-wrap items-center gap-2">
   <strong className="text-cyan-300">THƯ VIỆN CẢNH · #{index+1}</strong>
   <select style={{width:"auto",maxWidth:"100%"}} className="input" aria-label="Mẫu cảnh" value={id} onChange={e=>{select(+e.target.value);say('')}}>
    {['Có sẵn','Của tôi'].map((name,i)=><optgroup key={name} label={name}>{all.map((v,j)=>(j<defaults.length)===(i===0)&&<option key={j} value={j}>{v.name}</option>)}</optgroup>)}
   </select>
   <select style={{width:"auto"}} className="input" aria-label="Phần áp dụng" value={beat.motion?scope:'all'} disabled={!beat.motion} onChange={e=>mode(e.target.value as Scope)}>
    <option value="all">Toàn bộ mẫu</option><option value="set">Chỉ bối cảnh</option><option value="actions">Chỉ diễn xuất</option><option value="camera">Chỉ camera</option>{enhanced&&<option value="cast">Đạo cụ, bạn và trọng lực</option>}
   </select>
   <button className="btn" onClick={apply}>Áp dụng</button>
   <button className="btn-ghost" disabled={undo?.after!==beat} onClick={()=>{if(undo){save(undo.before);record(undefined);say('Đã hoàn tác.')}}}>Hoàn tác</button>
   <button className="btn-ghost ml-auto" disabled={!beat.motion} onClick={add}>+ Lưu cảnh vào kho</button>
   <button className="btn-ghost" onClick={download} disabled={!bank.length}>Xuất kho ({bank.length})</button>
   <label className="btn-ghost cursor-pointer">Nhập kho<input hidden type="file" accept=".json" onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);e.target.value=''}}/></label>
   {id>=defaults.length&&<button className="btn-ghost" onClick={()=>{if(confirm('Xóa mẫu '+item.name+' khỏi kho?'))commit(bank.filter((_,i)=>i+defaults.length!==id),0,'Đã xóa mẫu.')}}>Xóa mẫu</button>}
  </div>
  <div className="flex flex-wrap gap-x-4 gap-y-1 text-studio-muted">
   <span className="text-cyan-200">{stages[m.set]} · {m.actions.map(a=>actions[a.pose]).join(' → ')} · {m.camera.length} mốc máy</span>
   <span>Giữ lời thoại, giọng và thời lượng. Xuất kho trước khi đổi link hoặc máy.</span>
   <span role="status" className="text-orange-300">{msg}</span>
  </div>
 </div>
}
