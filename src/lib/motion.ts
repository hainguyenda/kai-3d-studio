import {validCinema,type Cinema} from './cinema'
import {worlds} from './director'
import {worlds47} from './worlds47'
export const stages={town:'Phố lúc chạng vạng',skyway:'Cầu không gian',...worlds,...worlds47}
// All cue times are fractions of spoken beat duration, so dubbing preserves cuts.
export const tools45={none:'Tay không',ball:'Bóng cam',parcel:'Hộp quà',phone:'Điện thoại',water:'Bình nước'}
export const partners={none:'Một mình',dog:'Pochi',friend:'Bạn đội mũ',guide:'Hướng dẫn viên'}
export const actions={jump:'Bật nhảy',toss:'Tung và bắt',show:'Đưa lên xem',bow:'Cúi chào',point:'Chỉ hướng',wave:'Vẫy chào',greet:'Chào cún',scan:'Nhìn hai phía',stand:'Đứng thở',walk:'Bước đi',run:'Chạy',watch:'Nhìn đồng hồ',look:'Ngước nhìn',brace:'Lấy đà',tired:'Đuối sức',startle:'Giật mình',kneel:'Khuỵu gối',cheer:'Ăn mừng'}
export type Action=keyof typeof actions
export type CameraKey={at:number,angle:number,radius:number,height:number,aim:number,pan?:number,fov?:number,cut?:boolean}
export interface Motion {
  cinema?:Cinema
  prop?:keyof typeof tools45
  partner?:keyof typeof partners
  gravity?:number
  side?:1|-1
  natural?:boolean
  focus?:number
  wrist?:[number,number]
  set:keyof typeof stages
  life?:{rate?:number,clock:number,lift?:boolean,crowd?:number,dog?:boolean,vehicles?:boolean,wind?:boolean}
  start:number
  actions:{at:number,pose:Action}[]
  camera:CameraKey[]
  build?:boolean
  readout?:'clock'|'distance'|'progress'|'goal'|'steps'
  from?:number
  to?:number
}
export function checkMotion(m:Motion){
 if(!m||typeof m.set!=='string'||!Object.prototype.hasOwnProperty.call(stages,m.set)||!Number.isFinite(m.start)||Math.abs(m.start)>10000)return 'V4 · điểm xuất phát'
 if(m.cinema!==undefined&&!validCinema(m.cinema))return 'V4.6 · thông số máy quay'
 if((m.prop!==undefined&&!Object.keys(tools45).includes(m.prop))||(m.partner!==undefined&&!Object.keys(partners).includes(m.partner))||(m.gravity!==undefined&&![1.62,3.71,9.81].includes(m.gravity))||(m.side!==undefined&&m.side!==1&&m.side!==-1))return 'V4.5 · đạo cụ, bạn đồng hành hoặc trọng lực'
 if(m.life?.rate!==undefined&&![0,.25,.5,1,2].includes(m.life.rate))return 'V4.3 · tốc độ nền'
 if(m.life!==undefined&&(!m.life||!Number.isFinite(m.life.clock)||!Number.isInteger(m.life.crowd??16)||(m.life.crowd??16)<0||(m.life.crowd??16)>16||[m.life.vehicles,m.life.wind,m.life.dog,m.life.lift].some(v=>v!==undefined&&typeof v!=='boolean')))return "V4.2 · kiểm tra bối cảnh"
 if(m.natural!=null&&typeof m.natural!=="boolean")return "V4.1 · chuyển động"
 if(m.focus!=null&&(!Number.isFinite(m.focus)||m.focus<0||m.focus>10))return "V4.1 · độ mờ"
 if(m.wrist!=null&&(!Array.isArray(m.wrist)||m.wrist.length!==2||!m.wrist.every(Number.isFinite)||m.wrist[0]<0||m.wrist[1]>1||m.wrist[0]>=m.wrist[1]))return "V4.1 · cận đồng hồ"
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
 if(!kind||(m.natural&&m.wrist&&q>=m.wrist[0]&&q<m.wrist[1]))return
 const n=mix(m.from??0,m.to??0,smooth(q/(kind==='progress'?.34:kind==='distance'?.48:.8)))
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
// Symmetric speed ramps preserve travel and make random seeking deterministic.
export function dynamics(m:Motion,q:number,duration:number){
 const speed=(p:Action)=>p==='walk'?1.18:p==='run'?2.35:0
 const keys=m.actions
 let d=m.start,velocity=speed(keys[0].pose),acceleration=0
 d+=velocity*q*duration
 const weights:Partial<Record<Action,number>>={[keys[0].pose]:1}
 let pose=keys[0].pose,pulse=0
 for(let i=1;i<keys.length;i++){
  const a=keys[i-1],b=keys[i],next=keys[i+1]?.at??1
  const half=Math.max(.00001,Math.min(.265,(b.at-a.at)*duration*.49,(next-b.at)*duration*.49))
  const dt=(q-b.at)*duration
  if(dt < -half)break
  const x=clamp((dt+half)/(2*half)),v=speed(b.pose)-speed(a.pose),s=smooth(x)
  d+=v*(dt>=half?dt:2*half*x*x*x*(1-.5*x))
  velocity+=v*s
  acceleration+=v*3*x*(1-x)/half
  weights[a.pose]=(weights[a.pose]??0)-s
  weights[b.pose]=(weights[b.pose]??0)+s
  if(dt>=0){
   pose=b.pose
   pulse=Math.sin(dt*15)*Math.exp(-dt*5)*(b.pose==='startle'?1:b.pose==='kneel'?-.7:.25)
  }
 }
 return {d,velocity,acceleration,pulse,pose,weight:(a:Action)=>weights[a]??0}
}

// Shape-preserving Hermite interpolation. No tangent is shared across a cut.
export function tracking(keys:CameraKey[],q:number){
 let i=0
 while(keys[i+1]?.at<=q+.000001)i++
 const a=keys[i],b=keys[i+1]
 if(!b||b.cut)return lens(keys,q)
 const interval=b.at-a.at,u=clamp((q-a.at)/interval)
 function value(key:'angle'|'radius'|'height'|'aim'|'fov'|'pan'){
  const read=(k:CameraKey)=>k[key]??(key==='fov'?40:0)
  const slope=(l:CameraKey,r:CameraKey)=>(read(r)-read(l))/(r.at-l.at)
  const tangent=(j:number)=>{
   const p=keys[j-1],k=keys[j],n=keys[j+1]
   if(!p||!n||k.cut||n.cut)return 0
   const left=slope(p,k),right=slope(k,n)
   return left*right<=0?0:2*left*right/(left+right)
  }
  return mix(read(a),read(b),smooth(u))+interval*u*(1-u)*((1-u)*tangent(i)-u*tangent(i+1))
 }
 return {angle:value('angle')*Math.PI/180,radius:value('radius'),height:value('height'),aim:value('aim'),pan:value('pan'),fov:value('fov')}
}

// A cue reserves time for anticipation and landing. Cap launch speed on short cues.
export function stunt(m:Motion,q:number,duration:number){
 const i=m.actions.reduce((j,k,n)=>q>=k.at?n:j,0)
 const a=m.actions[i],span=((m.actions[i+1]?.at??1)-a.at)*duration
 const local=(q-a.at)*duration, toss=a.pose==='toss', jump=a.pose==='jump'
 const g=m.gravity??9.81, peak=toss?.86:.46
 const flight=Math.min(span*.64,Math.sqrt(8*peak/g))
 const prep=Math.min(.39,span*.18),elapsed=local-prep
 const air=Math.min(flight,Math.max(0,elapsed))
 const y=(toss||jump)?.5*g*air*(flight-air):0
 const bend=Math.sin(Math.PI*clamp(local/prep))+.8*Math.sin(Math.PI*clamp((elapsed-flight)/prep))
 return {jump:jump?y:0,throwY:toss?y:0,bend:jump?bend:0,hand:toss?bend:0,spin:toss?air/flight*2*Math.PI:0}
}
