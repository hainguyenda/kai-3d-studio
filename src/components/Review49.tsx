import {useState,useMemo} from 'react'
import {audit,signature} from '@/lib/quality48'
import {direct49,intent,recipes} from '@/lib/direct49'
import {validate} from './ScriptPanel'
import {rigs} from '@/lib/cinema'
import type {Episode,Timeline} from '@/lib/types'
export default function Review49({ep,tl,save,seek}:{ep:Episode,tl:Timeline,save:(e:Episode)=>void,seek:(i:number)=>void}){
 const [past,setPast]=useState<string[]>([]),[message,say]=useState('')
 const [undo,setUndo]=useState<{before:Episode,after:string}>()
 const report=useMemo(()=>audit(ep,tl,past),[ep,tl,past])
 const canUndo=undo&&undo.after===JSON.stringify(ep)
 function run(repair:boolean){
  const next=direct49(ep,past,repair)
  try{validate(next)}catch{say('Hãy kiểm tra JSON trước khi dựng.');return}
  const changed=next.beats.filter((b,i)=>JSON.stringify(b)!==JSON.stringify(ep.beats[i])).length
  if(!changed)return say('Không có cảnh V4 cần thay đổi tự động.')
  const result=audit(next,tl,past)
  if(repair&&result.score<report.score)return say('Giữ bản hiện tại vì phương án thử có điểm thấp hơn.')
  setUndo({before:ep,after:JSON.stringify(next)});save(next)
  say('Đã chỉnh '+changed+' cảnh · '+report.score+' → '+result.score+'/100')
 }
 async function compare(file:File){
  try{const ref=JSON.parse(await file.text());validate(ref);setPast((ref as Episode).beats.map(b=>signature(b).key));say('Đối chiếu với '+ref.title)}
  catch{say('Không đọc được tập đối chiếu. Chọn JSON kịch bản.')}
 }
 return <div className="rounded-xl p-3 mb-3 space-y-2" style={{background:'linear-gradient(115deg,#0e3135,#171b2c)'}}>
 <div className="flex flex-wrap items-center gap-2">
 <strong className="text-cyan-200">KỸ THUẬT · {report.score}/100</strong>
 <span className="text-xs mr-auto">15 giây đầu · {report.views} kiểu góc quay</span>
 <button className="btn" onClick={()=>run(false)}>Đạo diễn cả tập</button>
 <button className="btn-ghost" onClick={()=>run(true)}>Giảm lặp</button>
 <button className="btn-ghost" disabled={!canUndo} onClick={()=>{if(undo){save(undo.before);setUndo(undefined);say('Đã khôi phục cả tập.')}}}>Hoàn tác cả tập</button>
 <label className="btn-ghost cursor-pointer">So với tập cũ<input type="file" hidden accept=".json" onChange={e=>{const f=e.target.files?.[0];if(f)void compare(f);e.target.value=''}}/></label>
 {past.length>0&&<button onClick={()=>{setPast([]);say('')}}>Bỏ đối chiếu</button>}
 </div>
 <div className="text-xs text-orange-200" role="status">{message}</div>
 <details className="text-xs"><summary className="cursor-pointer">Xem {report.notes.length} lưu ý và cách dựng từng cảnh</summary>
 <p className="py-2 text-studio-muted">Điểm dựa trên mức lặp, nhịp, đạo cụ và lời đọc. Chỉ dẫn JSON được ưu tiên trước từ khóa Việt–Nhật. Bấm một dòng để xem cảnh.</p>
 <div className="max-h-52 overflow-auto">{ep.beats.map((b,i)=><button key={b.id} className="block w-full text-left py-1" onClick={()=>seek(i)}>#{i+1} · {b.lock49?'Đã khóa':b.motion?recipes[intent(b)][0]+' · '+rigs[b.motion.cinema?.rig??'base']:'Cảnh cũ · giữ nguyên'} <span className="text-orange-300">{report.notes.filter(x=>x.i===i).map(x=>x.label).join(' · ')}</span></button>)}</div>
 </details></div>
}
