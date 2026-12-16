import {validate,review} from '@/components/ScriptPanel'
import {aspectOf,type Episode,type Timeline} from '@/lib/types'
import {buildTimeline} from '@/lib/timeline'
import {buildChapters} from '@/lib/chapters'
import {audit,signature} from '@/lib/quality48'
import {direct49} from '@/lib/direct49'
import {applyReadings} from '@/lib/readings'
import {synthLocal} from '@/lib/localVoice'
import {decodeAudio} from '@/lib/audio'
import {startPlayback} from '@/lib/exporter'
import type {StudioEngine} from '@/lib/engine'
import {speechFor,keepSpeech,type Config,type Item} from './storage'
import type {Files} from './pack'
import moon from '../../../tap-thu/Moon-V46.json'
import worlds from '../../../tap-thu/Worlds-V47.json'

export const defaults:Config={size:640,voice:'off',speed:1,speaker:13,credit:'青山龍星',repair:false,sub:true}
export function makeItem(input:unknown,source:string):Item{
 const ep=structuredClone(input) as Episode
 validate(ep)
 if(ep.beats.some(b=>b.imageOverlay?.src&&!/^data:image\/(png|jpeg|webp);base64,/i.test(b.imageOverlay.src)))throw Error('Ảnh phải nhúng trực tiếp trong JSON (PNG, JPG hoặc WebP).')
 if(ep.beats.some(b=>b.previewSeconds!=null&&(!Number.isFinite(b.previewSeconds)||b.previewSeconds<=0||b.previewSeconds>600)))throw Error('Thời lượng cảnh không hợp lệ.')
 if(ep.thumbnailText!=null&&typeof ep.thumbnailText!=='string')throw Error('Chữ trên ảnh bìa không hợp lệ.')
 if(ep.title_vi!==undefined&&typeof ep.title_vi!=='string')throw Error('Tên tiếng Việt không hợp lệ.')
 return {id:crypto.randomUUID(),ep,source,state:'waiting'}
}
export function samples(){
 const list=[
  ['月まで歩ける？','Đi bộ lên Mặt Trăng',moon.beats[8],'16:9','月への道が現れた！','Con đường lên Mặt Trăng hiện ra!','月'],
  ['火星の探査車','Xe thám hiểm Sao Hỏa',worlds.beats[1],'9:16','あっ、探査車だ！','Kìa, xe thám hiểm!','火星'],
  ['海の中の小さな旅','Lặn giữa rạn san hô',worlds.beats[3],'16:9','魚がいっぱい！','Nhiều cá quá!','海']
 ] as const
 return list.map(([title,title_vi,beat,aspect,ja_narration,vi_note,tag],i)=>makeItem({
  title,title_vi,aspect,thumbnailText:title,beats:[{...beat,soundEffects:beat.soundEffects?.map(v=>({...v,at:Math.min(1.65,v.at)})),id:'demo_'+i,ja_narration,vi_note,previewSeconds:2.5}],
  youtube:{titles:[title],description:ja_narration+'\n\n#もしも検証ラボ #'+tag,description_vi:vi_note,tags:['もしも検証ラボ',tag,'3Dアニメ']}
 },'Mẫu '+(i+1)))
}
export const profile=(c:Config)=> (c.size===640?'360p · 12 fps':c.size===1280?'720p · 30 fps':'1080p · 30 fps')+' · '+(c.voice==='off'?'Không lời':c.voice==='local'?'VOICEVOX':c.voice.includes('Keita')?'Keita':'Nanami')
const stamp=(t:number)=>new Date(Math.round(1000*t)).toISOString().slice(11,23).replace('.',',')
function subs(ep:Episode,tl:Timeline,vi=false){
 return ep.beats.map((b,i)=>[i+1,stamp(tl.starts[i])+' --> '+stamp(tl.starts[i]+tl.durs[i]),vi?b.vi_note:b.ja_narration].join('\r\n')).join('\r\n\r\n')+'\r\n'
}
function posting(ep:Episode,tl:Timeline,c:Config){
 const y=ep.youtube as (Episode['youtube'] & {description_vi?:string})|undefined
 return ['タイトル',y?.titles.join('\n')||ep.title,'','Tiêu đề tiếng Việt',ep.title_vi||'Chưa có bản dịch','',
 '概要欄',y?.description||ep.beats.map(b=>b.ja_narration).join('\n'),buildChapters(ep,tl),
 c.voice==='local'?'VOICEVOX:'+c.credit:'','',y?.description_vi?'Mô tả tiếng Việt':'Ghi chú tiếng Việt theo cảnh',
 y?.description_vi||ep.beats.map(b=>b.vi_note).join('\n'),'','タグ',y?.tags.join(', ')||''].join('\n')
}
export function assess(ep:Episode,prior:string[],tl=buildTimeline(ep,[])){
 const a=audit(ep,tl,prior)
 return {score:a.score,notes:[...a.notes.map(x=>'#'+(x.i+1)+' '+x.label),...review(ep,tl)]}
}
export const historyOf=(items:Item[])=>items.flatMap(x=>x.stats?.shots??x.ep.beats.map(b=>signature(b).key))
export function plan(ep:Episode,c:Config,history:string[]){
 if(!c.repair)return ep
 const next=direct49(ep,history,true)
 validate(next)
 return assess(next,history).score>=assess(ep,history).score?next:ep
}
async function speech(text:string,c:Config,secret:string,stop:AbortSignal){
 if(c.voice==='local')return synthLocal('http://127.0.0.1:50021',c.speaker,text,c.speed)
 if(location.protocol==='file:')throw Error('Giọng Edge cần mở bản web. Bản tải về hỗ trợ VOICEVOX.')
 const res=await fetch('/api/tts',{method:'POST',headers:{'Content-Type':'application/json',...(secret?{'x-studio-password':secret}:{})},
 body:JSON.stringify({text,voice:c.voice,rate:c.speed}),signal:AbortSignal.any([stop,AbortSignal.timeout(65000)])})
 if(!res.ok)throw Error((await res.json().catch(()=>null))?.error||'Lỗi giọng Nhật '+res.status)
 return res.arrayBuffer()
}
export async function produce(db:IDBDatabase,engine:StudioEngine,item:Item,c:Config,history:string[],secret:string,stop:AbortSignal,progress:(n:number,msg:string)=>void){
 const ep=plan(item.ep,c,history)
 const perBeat:(AudioBuffer|undefined)[]=[],spoken=c.voice!=='off'
 const check=()=>{if(stop.aborted)throw Error('Đã dừng')}
 for(const [i,b] of ep.beats.entries()){
  check()
  if(!spoken||!b.ja_narration.trim()){perBeat.push(undefined);continue}
  progress(.27*i/ep.beats.length,'Tạo giọng '+(i+1)+'/'+ep.beats.length)
  const key=item.id+'/'+[c.voice,c.speaker,c.speed,i].join('/')
  try{
   const cache=await speechFor(db,key)
   const data=cache??await speech(applyReadings(b.ja_narration,ep.readings),c,secret,stop)
   check()
   perBeat.push(await decodeAudio(data))
   if(!cache)await keepSpeech(db,key,data)
  }catch(e){throw Error('Giọng cảnh '+(i+1)+' · '+(e instanceof Error?e.message:String(e)))}
 }
 check()
 const tl=buildTimeline(ep,perBeat.map(v=>v?.duration))
 const report=assess(ep,history,tl)
 if(!Number.isFinite(tl.total)||tl.total<=0)throw Error('Thời lượng không hợp lệ.')
 const aspect=aspectOf(ep)
 engine.setResolution(c.size,aspect)
 progress(spoken?.28:.01,'Chuẩn bị khung hình')
 const handle=await startPlayback(engine,ep,tl,{perBeat,sfx:true,bgmVolume:0},{
  record:true,fps:c.size===640?12:30,showHud:true,showSubs:c.sub,onTime:t=>{
   const ratio=Math.max(0,Math.min(1,t/tl.total))
   progress((spoken?.28:0)+(spoken?.69:.97)*ratio,'Xuất video · '+Math.round(ratio*100)+'%')
  }})
 if(stop.aborted)handle.stop()
 stop.addEventListener('abort',handle.stop,{once:true})
 let video:Blob|null
 try{video=await handle.done}finally{stop.removeEventListener('abort',handle.stop)}
 check()
 if(!video?.size)throw Error('Video trống. Thử lại bằng Chrome hoặc Edge.')
 progress(.98,'Lưu bộ nội dung')
 engine.setResolution(c.size===640?640:1920,aspect)
 engine.renderAt(ep,tl,tl.starts[0]+tl.durs[0]*.44,{showHud:false,showSubs:false})
 engine.compositor.thumbnailText(ep.thumbnailText||ep.title)
 const cover=await new Promise<Blob>((resolve,reject)=>engine.out.toBlob(b=>b?resolve(b):reject(Error('Lỗi tạo ảnh bìa')),'image/jpeg',.92))
 const format=handle.mime.includes('mp4')?'mp4':'webm'
 const text=(s:string)=>new Blob(['\ufeff',s],{type:'text/plain;charset=utf-8'})
 const files:Files={['video.'+format]:video,'thumbnail.jpg':cover,'ja.srt':text(subs(ep,tl)),'vi.srt':text(subs(ep,tl,true)),
  'youtube.txt':text(posting(ep,tl,c)),'episode.json':new Blob([JSON.stringify(ep,null,2)],{type:'application/json'}),
  'review.txt':text([profile(c),report.score+'/100',...report.notes].join('\n'))}
 check()
 return {files,stats:{length:tl.total,bytes:video.size,format,setting:profile(c),score:report.score,shots:ep.beats.map(b=>signature(b).key)}}
}
