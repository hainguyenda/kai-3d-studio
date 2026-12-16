import {rigs,looks,pulls,neutral,type Cinema} from '@/lib/cinema'

type Props={value?:Cinema,save:(v?:Cinema)=>void,disabled:boolean,original:boolean,compare:(on:boolean)=>void,jump:(q:number)=>void}
export default function CinemaPanel({value,save,disabled,original,compare,jump}:Props){
 const v=value??neutral
 function patch(p:Partial<Cinema>){compare(false);save({...v,...p})}
 const timed=v.rig==='punch'||v.pull==='near'||v.pull==='far'
 return <fieldset disabled={disabled} className="rounded-xl border border-studio-line p-3 space-y-2 text-xs" style={{background:'linear-gradient(110deg,#102531,#141621)'}}>
  <div className="flex items-center gap-2 flex-wrap">
   <b className="text-cyan-300 mr-auto">MÁY QUAY · V4.6</b>
   <button aria-pressed={original} className={original?'btn':'btn-ghost'} onClick={()=>compare(true)}>A · Gốc</button>
   <button aria-pressed={!original} className={!original?'btn':'btn-ghost'} onClick={()=>compare(false)}>B · Điện ảnh</button>
   <button className="btn-ghost" disabled={!value} onClick={()=>{compare(false);save()}}>Gỡ hiệu ứng</button>
  </div>
  <div className="grid grid-cols-3 gap-2">
   {([['rig','Đường máy',rigs],['pull','Lấy nét',pulls],['look','Tông màu',looks]] as const).map(([key,title,options])=>
    <label key={key}>{title}<select className="input" aria-label={title} value={v[key]} onChange={e=>patch({[key]:e.target.value})}>
     {Object.entries(options).map(([id,name])=><option key={id} value={id}>{name}</option>)}
    </select></label>)}
  </div>
  <div className="grid grid-cols-3 gap-2">
   {([['power','Cường độ'],['edge','Tối viền'],['cue','Mốc nhấn']] as const).map(([key,title])=>
    <label key={key} className={key==='cue'&&!timed||key==='power'&&v.rig==='base'?'opacity-50':''}>
     {title} · {v[key]}%<input className="block w-full accent-orange-400" type="range" aria-label={title}
       disabled={key==='cue'&&!timed||key==='power'&&v.rig==='base'} min={0} max={100} value={v[key]} onChange={e=>patch({[key]:+e.target.value})}/>
    </label>)}
  </div>
  <div className="flex items-center gap-3 text-studio-muted">
   {timed&&<button className="text-cyan-300" onClick={()=>jump(v.cue/100)}>Tới mốc nhấn</button>}
   <span>{original?'Đang xem bản gốc toàn tập. Khi xuất video, app luôn dùng bản B.':value?'Hiệu ứng lưu theo cảnh. Mốc nhấn điều khiển chuyển nét và nhấn phản ứng.':'Chọn đường máy hoặc tông màu để tạo bản B.'}</span>
  </div>
 </fieldset>
}
