'use client'
import {useEffect,useMemo,useRef,useState} from 'react'
import type {StudioEngine} from '@/lib/engine'
import {buildTimeline} from '@/lib/timeline'
import {aspectOf} from '@/lib/types'
import {getAudioContext} from '@/lib/audio'
import {assess,defaults,historyOf,makeItem,produce,profile,samples} from './batch'
import {commit,filesFor,openStore,restore,type Config,type Item,type Queue} from './storage'
import {download,zip,type Files} from './pack'
import './studio.css'

const errorText=(e:unknown)=>e instanceof Error?e.message:String(e)
const num=(i:number)=>String(i+1).padStart(2,'0')
const formatTime=(t:number)=>t<60?(Math.round(t*10)/10).toLocaleString('vi-VN')+' giây':Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
const baseName=(item:Item,i:number)=>num(i)+'-'+item.ep.title.replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,56)
const labels={waiting:'Chờ xuất',done:'Hoàn tất',failed:'Có lỗi'}

export default function BatchPage(){
 const canvas=useRef<HTMLCanvasElement>(null),db=useRef<IDBDatabase|null>(null),engine=useRef<StudioEngine|null>(null)
 const cancel=useRef<AbortController|null>(null),pause=useRef(false)
 const [ready,setReady]=useState(false),[stored,setStored]=useState(false)
 const [queue,setQueue]=useState<Queue>({items:[],config:defaults})
 const {items,config}=queue
 const [selected,select]=useState(''),[secret,password]=useState('')
 const [notice,say]=useState(''),[busy,work]=useState(''),[running,run]=useState(false)
 const [active,mark]=useState(''),[progress,tick]=useState({n:0,msg:''})
 const [previews,thumbnails]=useState<Record<string,string>>({})
 const [movie,play]=useState({id:'',url:''})
 const [fileMode,offline]=useState(false)
 const [waitingPause,pausing]=useState(false)
 const file=useRef<HTMLInputElement>(null)
 const current=items.find(j=>j.id===selected)??items[0]
 const done=items.filter(j=>j.state==='done'),pending=items.filter(j=>j.state==='waiting'),errors=items.length-done.length-pending.length
 const locked=!!busy||running||!stored
 const index=items.indexOf(current)
 const tl=current?buildTimeline(current.ep,[]):null
 const report=useMemo(()=>current?assess(current.ep,historyOf(items.slice(0,index))):undefined,[items,current,index])
 useEffect(()=>{
  play({id:'',url:''})
  if(!current||current.state!=='done'||running||!db.current)return
  let live=true,url=''
  void filesFor(db.current,current.id).then(bundle=>{
   if(!live||!bundle)return
   const video=bundle['video.'+current.stats?.format]
   if(video){url=URL.createObjectURL(video);play({id:current.id,url})}
  }).catch(e=>{if(live)say(errorText(e))})
  return ()=>{live=false;if(url)URL.revokeObjectURL(url)}
 },[current,running])
 const showMovie=!!movie.url&&movie.id===current?.id&&!running

 useEffect(()=>{
  let live=true,release=()=>{}
  document.title='Kai 3D Studio 5.0 · Sản xuất hàng loạt'
  offline(location.protocol==='file:')
  const init=async()=>{
   const storage=await openStore()
   if(!live){storage.close();return}
   db.current=storage
   let saved=await restore(storage)
   if(!live)return
   if(!saved){
    saved={items:samples(),config:defaults}
    await commit(storage,saved)
   }
   setQueue(saved);setStored(true)
   try{
    const {StudioEngine}=await import('@/lib/engine')
    if(!live||!canvas.current)return
    const eng=new StudioEngine(canvas.current,640)
    engine.current=eng;eng.setCharacter('nv2');await eng.ready
    if(live)setReady(true)
   }catch(e){say('Không mở được WebGL. Bật tăng tốc đồ họa rồi tải lại. '+errorText(e))}
  }
  const start=async()=>{
   if(navigator.locks){
    await navigator.locks.request('kai-v5-queue',{ifAvailable:true},async lock=>{
     if(!live)return
     if(!lock){say('Hàng đợi đang mở ở tab khác. Đóng tab đó rồi tải lại trang này.');return}
     const hold=new Promise<void>(r=>{release=r})
     await init();await hold
    })
   }else await init()
  }
  const timer=setTimeout(()=>void start().catch(e=>say('Không thể mở kho trên máy. '+errorText(e))),0)
  return ()=>{live=false;clearTimeout(timer);release();cancel.current?.abort();db.current?.close();engine.current?.dispose()}
 },[])
 useEffect(()=>{
  if(!ready||running||!current||!engine.current)return
  const eng=engine.current
  const draw=(item:Item)=>{
   const t=buildTimeline(item.ep,[])
   eng.setResolution(640,aspectOf(item.ep))
   eng.renderAt(item.ep,t,t.starts[0]+t.durs[0]*.43,{showSubs:false,showHud:false})
  }
  try{
   draw(current)
   const todo=items.filter(it=>!previews[it.id]).slice(0,4)
   if(todo.length){
    const id=setTimeout(()=>{
     try{
      const fresh:Record<string,string>={}
      for(const it of todo){
       draw(it)
       const c=document.createElement('canvas');c.width=160;c.height=90
       const ctx=c.getContext('2d')!,w=eng.out.width,h=eng.out.height
       const scale=Math.max(c.width/w,c.height/h)
       ctx.drawImage(eng.out,(160-w*scale)/2,(90-h*scale)/2,w*scale,h*scale)
       fresh[it.id]=c.toDataURL('image/jpeg',.8)
      }
      thumbnails(p=>({...p,...fresh}))
     }catch(e){say(errorText(e))}finally{draw(current)}
    },160)
    return ()=>clearTimeout(id)
   }
  }catch(e){say('Lỗi xem trước · '+errorText(e))}
 },[ready,running,current,items,previews])
 useEffect(()=>{
  if(!running)return
  const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=''}
  window.addEventListener('beforeunload',warn)
  return ()=>window.removeEventListener('beforeunload',warn)
 },[running])
 async function update(next:Queue,drop:string[]=[]){
  await commit(db.current!,next,drop);setQueue(next)
 }
 async function task(label:string,f:()=>Promise<void>){
  if(locked)return
  work(label);say('')
  try{await f()}catch(e){say(errorText(e))}finally{work('')}
 }
 function configure(p:Partial<Config>){void task('Lưu cấu hình',()=>update({items,config:{...config,...p}}))}
 function add(files:File[]){
  void task('Đọc kịch bản',async()=>{
   const incoming:Item[]=[],bad:string[]=[]
   for(const f of files){
    try{
     const parsed=JSON.parse((await f.text()).replace(/^\uFEFF/,''))
     const list=Array.isArray(parsed)?parsed:[parsed]
     if(!list.length)throw Error('Danh sách trống')
     for(const [i,ep] of list.entries()){
      try{incoming.push(makeItem(ep,f.name))}
      catch(e){bad.push(f.name+' #'+(i+1)+' · '+errorText(e))}
     }
    }catch(e){bad.push(f.name+' · '+errorText(e))}
   }
   if(incoming.length){
    const sampleOnly=items.length>0&&items.every(it=>it.state==='waiting'&&it.source.startsWith('Mẫu '))
    await update({items:[...(sampleOnly?[]:items),...incoming],config},sampleOnly?items.map(it=>it.id):[])
    select(incoming[0].id)
   }
   say(['Đã thêm '+incoming.length+' tập.',...bad].join('\n'))
  })
 }
 function move(i:number,j:number){
  const next=items.slice();next.splice(j,0,...next.splice(i,1))
  void task('Đổi thứ tự',()=>update({items:next,config}))
 }
 function remove(list:Item[]){
  if(!list.length||!confirm('Xóa '+list.length+' tập đã chọn, bao gồm giọng và kết quả lưu trong trình duyệt? File đã tải về vẫn được giữ.'))return
  void task('Xóa',()=>update({items:items.filter(it=>!list.includes(it)),config},list.map(it=>it.id)))
 }
 function reset(item:Item){
  void task('Xếp lại',async()=>{
   if(item.state==='done'&&!confirm('Đưa tập vào hàng đợi để xuất lại? Tải ZIP cũ trước nếu muốn giữ cả hai bản.'))return
   await update({items:items.map(it=>it===item?{...it,state:'waiting',stats:undefined,error:undefined}:it),config})
  })
 }
 async function saveFiles(list:Item[],onlyVideo=false){
  await task('Đang đóng gói…',async()=>{
   const bundle:Files={}
   for(const it of list){
    const found=await filesFor(db.current!,it.id)
    if(!found)throw Error('Thiếu tệp kết quả. Hãy xuất lại tập này.')
    const dir=baseName(it,items.indexOf(it))
    for(const [k,b] of Object.entries(found)){
     if(onlyVideo&&k.startsWith('video.')){download(b,dir+k.slice(5));return}
     bundle[dir+'/'+k]=b
    }
   }
   download(await zip(bundle),(list.length===1?baseName(list[0],items.indexOf(list[0])):'Kai-V5-'+list.length+'-tap')+'.zip')
  })
 }
 async function start(){
  const storage=db.current,eng=engine.current
  if(locked||!pending.length||!ready||!storage||!eng)return
  const ctl=new AbortController();cancel.current=ctl;pause.current=false;pausing(false)
  run(true);say('')
  let next=items.slice(),ok=0,failed=0
  try{
   await getAudioContext().resume()
   for(const it of pending){
    if(ctl.signal.aborted||pause.current)break
    const i=next.indexOf(it)
    select(it.id);mark(it.id);tick({n:0,msg:'Rà soát kịch bản'})
    try{
     const result=await produce(storage,eng,it,config,historyOf(next.slice(0,i)),secret,ctl.signal,(n,msg)=>tick({n,msg}))
     if(ctl.signal.aborted)break
     const copy=next.slice()
     copy[i]={...it,state:'done',stats:result.stats}
     await commit(storage,{items:copy,config},[],{id:it.id,files:result.files})
     next=copy;ok++
    }catch(e){
     if(ctl.signal.aborted)break
     next=next.slice()
     next[i]={...it,state:'failed',error:errorText(e)}
     await commit(storage,{items:next,config});failed++
    }
    setQueue({items:next,config})
   }
   say((ctl.signal.aborted||pause.current?'Đã dừng. ':'Đã chạy hết hàng chờ. ')+ok+' tập mới hoàn tất'+(failed?' · '+failed+' tập lỗi. Bấm Thử lại để xếp lại.':'.'))
  }catch(e){say('Tạm dừng · '+errorText(e))}
  finally{run(false);mark('');cancel.current=null;pausing(false)}
 }
 const count=items.length
 return <main className="k5">
  <header><div className="brand"><i>▶</i> Kai 3D Studio <b>5.0</b></div>
   <span className="store">{stored?'Tự lưu trên máy':'Đang mở kho…'}</span>
   {!fileMode&&<a href="/v49" target="_blank" rel="noopener">Dựng từng tập ↗</a>}
  </header>
  <div className="top"><div><h1>Sản xuất hàng loạt</h1>
   <p>{count} tập · {pending.length} đang chờ · {done.length} hoàn tất{errors?' · '+errors+' lỗi':''}</p></div>
   <div className="tools">
    <button disabled={locked} onClick={()=>void task('Nạp mẫu',async()=>{const demo=samples();await update({items:[...items,...demo],config});select(demo[0].id)})}>+ 3 tập mẫu</button>
    <input hidden type="file" multiple accept=".json,application/json" ref={file} onChange={e=>{add(Array.from(e.target.files??[]));e.target.value=''}}/>
    <button className="primary" disabled={locked} onClick={()=>file.current?.click()}>+ Nhập nhiều JSON</button>
   </div>
  </div>
  {notice&&<div className="notice" role="status">{notice}</div>}
  <div className="layout">
   <section>
    <div className="panel5" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!locked)add(Array.from(e.dataTransfer.files))}}>
     <div className="line bar"><h2>Hàng đợi</h2><button className="link" disabled={locked||!count} onClick={()=>remove(items)}>Xóa tất cả</button></div>
     {items.length>0&&items.every(it=>it.source.startsWith('Mẫu ')&&it.state==='waiting')&&<div className="hint">Nhập JSON để thay lô mẫu đang chờ, hoặc bấm Bắt đầu để thử ngay.</div>}
     {!count&&<button className="empty" disabled={locked} onClick={()=>file.current?.click()}>Kéo JSON vào đây hoặc bấm để chọn tệp</button>}
     <div className="jobs">{items.map((it,i)=><div className={'job '+(current===it?'chosen':'')} key={it.id}>
      <button className="pick" disabled={running} onClick={()=>select(it.id)}>
       <span className="num">{num(i)}</span>
       {previews[it.id]?<img alt="" src={previews[it.id]}/>:<span className="blank">▶</span>}
       <span className="titles"><strong>{it.ep.title_vi||it.ep.title}</strong><small>{it.ep.title}</small>
       <small>{aspectOf(it.ep)} · {it.ep.beats.length} cảnh · {formatTime(it.stats?.length??buildTimeline(it.ep,[]).total)}{it.stats?' · '+it.stats.setting:''}</small></span>
      </button>
      <div className="actions"><span className={'state '+it.state}>{active===it.id?progress.msg:labels[it.state]}</span>
       {it.state==='done'&&<button disabled={locked} onClick={()=>void saveFiles([it])}>ZIP ↓</button>}
       {it.state==='failed'&&<button disabled={locked} onClick={()=>reset(it)}>Thử lại</button>}
       <button disabled={locked||!i} aria-label={'Đưa lên '+num(i)} onClick={()=>move(i,i-1)}>↑</button>
       <button disabled={locked||i===count-1} aria-label={'Đưa xuống '+num(i)} onClick={()=>move(i,i+1)}>↓</button>
       <button aria-label={'Xóa tập '+num(i)} disabled={locked} onClick={()=>remove([it])}>×</button>
      </div>
      {it.error&&<p className="error">{it.error}</p>}
      {active===it.id&&<progress max={1} value={progress.n}/>}
     </div>)}</div>
     <div className="line foot"><span>{busy||'Video · ảnh bìa · SRT Nhật và Việt · JSON · thông tin đăng · báo cáo'}</span>
     <button disabled={!done.length||locked} onClick={()=>void saveFiles(done)}>Tải ZIP ({done.length}) ↓</button></div>
    </div>
    <div className="panel5 config">
     <h2>Cài đặt cho các tập đang chờ</h2>
     <fieldset disabled={locked}>
      <label>Chất lượng<select value={config.size} onChange={e=>configure({size:+e.target.value})}>
       <option value="640">Thử nhanh · 360p / 12 fps</option><option value="1280">HD · 720p / 30 fps</option><option value="1920">Full HD · 1080p / 30 fps</option></select></label>
      <label>Giọng Nhật<select value={config.voice} onChange={e=>configure({voice:e.target.value})}>
       <option value="off">Không tạo giọng</option><option disabled={fileMode} value="ja-JP-KeitaNeural">Edge · Keita</option><option disabled={fileMode} value="ja-JP-NanamiNeural">Edge · Nanami</option><option value="local">VOICEVOX trên máy</option></select></label>
      {config.voice!=='off'&&<label>Tốc độ đọc<select value={config.speed} onChange={e=>configure({speed:+e.target.value})}>{[.85,1,1.1,1.2].map(v=><option key={v} value={v}>{v}×</option>)}</select></label>}
      {config.voice==='local'?<><label>ID giọng VOICEVOX<input type="number" min={0} defaultValue={config.speaker} onBlur={e=>configure({speaker:Math.max(0,Math.floor(+e.target.value))})}/></label>
       <label>Tên nhân vật ghi nguồn<input defaultValue={config.credit} onBlur={e=>configure({credit:e.target.value.trim()})}/></label></>:config.voice!=='off'&&<label>Mật khẩu studio (nếu có)<input type="password" autoComplete="off" value={secret} onChange={e=>password(e.target.value)}/></label>}
      <label className="check"><input type="checkbox" checked={config.repair} onChange={e=>configure({repair:e.target.checked})}/>Giảm lặp giữa các tập</label>
      <label className="check"><input type="checkbox" checked={config.sub} onChange={e=>configure({sub:e.target.checked})}/>Hiện phụ đề Nhật trên video</label>
     </fieldset>
     <p>{config.voice==='local'?'Mở VOICEVOX ở cổng 50021 và kiểm tra tên khớp ID. ':config.voice==='off'?'Video sẽ không có lời đọc. ':'Lời Nhật được gửi đến dịch vụ giọng Edge. '}Giữ tab mở khi xuất. Nếu tải lại, tập dở sẽ xuất lại từ đầu và dùng lại giọng đã lưu.</p>
     {running?<div className="tools"><button disabled={waitingPause} onClick={()=>{pause.current=true;pausing(true)}}>{waitingPause?'Sẽ dừng sau tập này':'Dừng sau tập này'}</button><button onClick={()=>cancel.current?.abort()}>Dừng ngay</button></div>:
     <button className="primary start" disabled={locked||!pending.length||!ready||config.voice==='local'&&!config.credit} onClick={()=>void start()}>{!ready?'Đang tải 3D…':pending.length?'▶ Bắt đầu · '+pending.length+' tập':'Không còn tập chờ'}</button>}
    </div>
   </section>
   <aside className="panel5">
    <div className="line bar"><h2>{running?'Đang xử lý':showMovie?'Video đã xuất':'Xem trước'} {current?'· '+num(index):''}</h2><span>{current&&aspectOf(current.ep)}</span></div>
    <div className="screen"><canvas ref={canvas} hidden={!current||showMovie}/>{showMovie&&<video aria-label="Video đã xuất" src={movie.url} controls playsInline preload="metadata"/>}{!current&&'Chọn tập để xem trước'}</div>
    {current&&<div className="detail">
     <h2>{current.ep.title_vi||current.ep.title}</h2><p>{current.ep.title} · {current.source}</p>
     <div className="line"><b className="score">{current.stats?.score??report?.score}/100 kỹ thuật</b><span>{current.stats? (current.stats.bytes/1e6).toFixed(1)+' MB':profile(config)}</span></div>
     <details><summary>Rà soát đầu vào · {report?.notes.length} lưu ý</summary>{report?.notes.map((note,i)=><p key={i}>{note}</p>)}</details>
     {current.state==='done'&&<div className="tools"><button className="primary" disabled={locked} onClick={()=>void saveFiles([current],true)}>Tải {current.stats?.format.toUpperCase()} ↓</button><button disabled={locked} onClick={()=>reset(current)}>Xếp lại</button></div>}
     <button className="link" disabled={locked} onClick={()=>download(new Blob([JSON.stringify(current.ep,null,2)],{type:'application/json'}),baseName(current,index)+'.json')}>Tải JSON đầu vào ↓</button>
    </div>}
   </aside>
  </div>
 </main>
}
