// All cue times are fractions of spoken beat duration, so dubbing preserves cuts.
export const actions={stand:'Đứng thở',walk:'Bước đi',run:'Chạy',watch:'Nhìn đồng hồ',look:'Ngước nhìn',brace:'Lấy đà',tired:'Đuối sức',startle:'Giật mình',kneel:'Khuỵu gối',cheer:'Ăn mừng'}
export type Action=keyof typeof actions
export type CameraKey={at:number,angle:number,radius:number,height:number,aim:number,pan?:number,fov?:number,cut?:boolean}
export interface Motion {
  set:'skyway'
  start:number
  actions:{at:number,pose:Action}[]
  camera:CameraKey[]
  build?:boolean
  readout?:'clock'|'distance'|'progress'|'goal'|'steps'
  from?:number
  to?:number
}
export function checkMotion(m:Motion){
 if(!m||m.set!=='skyway'||!Number.isFinite(m.start)||Math.abs(m.start)>10000)return 'V4 · điểm xuất phát'
 for(const keys of [m.actions,m.camera]){
  if(!Array.isArray(keys)||!keys.length||keys.length>80||keys[0]?.at!==0||keys.some((v,i)=>!v||!Number.isFinite(v.at)||v.at>1||(i>0&&v.at<=keys[i-1].at)))return 'V4 · mốc phải tăng dần từ 0 đến 1'
 }
 if(m.actions.some(k=>!Object.hasOwnProperty.call(actions,k.pose)))return 'V4 · động tác'
 if(m.camera.some(k=>![k.angle,k.height,k.aim,k.radius,k.fov??40,k.pan??0].every(Number.isFinite)||k.radius<.25||k.radius>200||(k.fov??40)<10||(k.fov??40)>100))return 'V4 · vị trí máy quay'
 if(![m.from??0,m.to??0].every(Number.isFinite)||!['clock','distance','progress','goal','steps',undefined].includes(m.readout))return 'V4 · chỉ số'
}
export const clamp=(v:number)=>Math.max(0,Math.min(1,v))
export const smooth=(v:number)=>clamp(v)**2*(3-2*clamp(v))
export const mix=(a:number,b:number,q:number)=>a+(b-a)*q
export function lens(keys:CameraKey[],q:number){
 let i=0
 while(keys[i+1]?.at<=q+.000001)i++
 const a=keys[i],b=keys[i+1]||a,t=b.cut||a===b?0:smooth((q-a.at)/(b.at-a.at))
 return {angle:mix(a.angle,b.angle,t)*Math.PI/180,radius:mix(a.radius,b.radius,t),height:mix(a.height,b.height,t),aim:mix(a.aim,b.aim,t),pan:mix(a.pan||0,b.pan||0,t),fov:mix(a.fov||40,b.fov||40,t)}
}
export function performanceAt(m:Motion,q:number,duration:number){
 let index=0,d=0
 for(let i=0;i<m.actions.length;i++){
  const {pose,at}=m.actions[i]
  if(at>q+.0000001)break
  index=i
  const end=m.actions[i+1]?.at??1
  d+=Math.max(0,Math.min(end,q)-at)*duration*(pose==='walk'?1.18:pose==='run'?2.35:0)
 }
 const key=m.actions[index],before=m.actions[index-1]??key
 const blend=index?smooth((q-key.at)/Math.min(.34/duration,((m.actions[index+1]?.at??1)-key.at)*.65)):1
 const weight=(a:Action)=>mix(+(before.pose===a),+(key.pose===a),blend)
 return {weight,pose:key.pose,d:m.start+d}
}
export function meter(g:CanvasRenderingContext2D,m:Motion,q:number){
 const kind=m.readout
 if(!kind)return
 const n=mix(m.from??0,m.to??0,smooth(q/(kind==='progress'?.46:kind==='distance'?.56:.8)))
 const labels={steps:'歩数計',goal:'月までの距離',clock:'経過時間',distance:'歩いた距離',progress:'月までの達成率'}
 const number={steps:'0 歩',goal:'384,400 km',clock:Math.floor(n)+' 時間 '+String(Math.floor(n*60)%60).padStart(2,'0')+' 分',distance:Math.round(n)+' km',progress:n.toFixed(3)+' %'}[kind]
 const p=g.canvas.width<g.canvas.height
 g.save()
 const unit=g.canvas.width/(p?1080:1920)
 g.scale(unit,unit);g.translate(p?62:64,p?166:63)
 const width=kind==='progress'?514:454
 g.fillStyle='#071426e8';g.beginPath();g.roundRect(0,0,width,kind==='progress'?216:172,20);g.fill()
 g.fillStyle='#ffb455';g.fillRect(0,23,6,119)
 g.fillStyle='#a1dceb';g.font='bold 32px sans-serif';g.fillText(labels[kind],33,54)
 g.font='900 62px sans-serif';g.fillStyle=kind==='progress'?'#ffbf54':'white';g.fillText(number,30,133,width-46)
 if(kind==='progress'){g.font='bold 31px sans-serif';g.fillStyle='#d6eafb';g.fillText('120 km  /  384,400 km',34,187)}
 g.restore()
}
