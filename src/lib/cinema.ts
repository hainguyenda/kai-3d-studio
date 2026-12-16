export const rigs={
 base:'Máy gốc',push:'Tiến gần Kai',orbit:'Vòng quanh Kai',crane:'Nâng cao mở cảnh',
 dolly:'Dolly zoom',shoulder:'Máy cầm tay',punch:'Nhấn phản ứng',sweep:'Lướt ngang'
}
export const pulls={hold:'Giữ nét Kai',near:'Nền → Kai',far:'Kai → nền',off:'Tắt mờ nền'}
export const looks={clean:'Màu gốc',amber:'Nắng ấm',night:'Đêm xanh',space:'Không gian'}
export type Cinema={
 rig:keyof typeof rigs
 pull:keyof typeof pulls
 look:keyof typeof looks
 power:number
 cue:number
 edge:number
}
export const neutral:Cinema={rig:'base',pull:'hold',look:'clean',power:70,cue:50,edge:0}
export function validCinema(v:Cinema){
 return !!v&&Object.keys(rigs).includes(v.rig)&&Object.keys(pulls).includes(v.pull)&&Object.keys(looks).includes(v.look)
  &&[v.power,v.cue,v.edge].every(n=>Number.isFinite(n)&&n>=0&&n<=100)
}
export function copyCinema(v?:Cinema){
 if(!v)return undefined
 const {rig,pull,look,power,cue,edge}=v
 return {rig,pull,look,power,cue,edge}
}
const ease=(x:number)=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
type View={angle:number,radius:number,aim:number,height:number,pan:number,fov:number}
// Pure camera offsets, evaluated from beat time for frame-accurate scrubbing and export.
export function cameraMove(base:View,v:Cinema|undefined,q:number,seconds:number,portrait:boolean,fixed:boolean){
 const a={...base,roll:0,rack:0}
 if(!v)return a
 const t=q*seconds,dt=(q-v.cue/100)*seconds,k=v.power/100,u=ease(q),s=2*u-1
 const transfer=ease(.5+dt/Math.min(1.1,seconds*.45))
 a.rack=v.pull==='near'?1-transfer:v.pull==='far'?transfer:0
 const wide=portrait?.62:1
 switch(v.rig){
  case 'push':{
   const z=u*k
   a.radius*=1-.39*z;a.aim+=(1.5-a.aim)*z*.75;a.pan*=1-.52*z
   break
  }
  case 'crane':
   a.height+=u*k*Math.min(5,base.radius*.92)
   a.radius*=1+u*k*.58;a.angle-=u*k*.32
   break
  case 'orbit':a.angle-=s*k*(fixed?.67:1.13);a.height+=Math.sin(q*Math.PI)*k*.38;break
  case 'dolly':{
   // Keep the subject's angular size while changing foreground/background perspective.
   const r0=fixed?Math.min(6,a.radius):a.radius
   const r=Math.min(fixed?6:250,r0*(1+.52*s*k))
   const scale=Math.max(.7/r0,Math.min(1.75,r/r0))
   const factor=portrait?1.15:1
   a.radius=r0*scale
   a.height=a.aim+(a.height-a.aim)*scale
   a.fov=Math.min(94,Math.max(10,Math.atan(Math.tan(base.fov*factor*Math.PI/360)/scale)*360/Math.PI/factor))
   break
  }
  case 'shoulder':
   a.roll=k*(.018*Math.sin(5*t)+.01*Math.sin(11.7*t))
   a.height+=k*(.05*Math.sin(t*8)+.027*Math.sin(t*16))
   a.pan+=k*wide*.07*Math.sin(t*4.7);a.angle+=k*.027*Math.sin(t*5.6);break
  case 'punch':{
   const kick=ease(1+dt/.16)*(1-ease((dt-.16)/.46))*k
   a.fov*=1-.32*kick;a.pan*=1-.58*kick
   a.aim+=(1.52-a.aim)*kick*.63
   a.roll=.033*kick*Math.sin(28*dt)
   break
  }
  case 'sweep':
   a.pan+=wide*s*k*Math.min(.7,a.radius*.15);a.angle-=s*k*.46
   a.roll=-.023*k*Math.sin(Math.PI*q);break
 }
 a.height=Math.max(.12,a.height)
 if(portrait){const margin=Math.max(0,a.radius*.14-.25);a.pan=Math.max(-margin,Math.min(margin,a.pan))}
 return a
}
// Grade the 3D image only. Numbers, labels and Japanese subtitles are composited afterwards.
export function finish(g:CanvasRenderingContext2D,w:number,h:number,v:Cinema){
 if(!v.edge&&v.look==='clean')return
 g.save()
 if(v.look!=='clean'){
  const tint=g.createLinearGradient(0,0,0,h)
  const c={amber:['#ffb45a','#ff7352'],night:['#4885ef','#173e85'],space:['#7376ea','#31ccdf']}[v.look]
  tint.addColorStop(0,c[0]);tint.addColorStop(1,c[1])
  g.globalCompositeOperation='soft-light';g.globalAlpha=.32;g.fillStyle=tint;g.fillRect(0,0,w,h)
 }
 if(v.edge){
  g.globalCompositeOperation='source-over';g.globalAlpha=v.edge/100
  g.scale(w,h)
  const grad=g.createRadialGradient(.5,.46,.21,.5,.46,.73)
  grad.addColorStop(0,'rgba(4,8,25,0)');grad.addColorStop(1,'rgba(4,8,25,.9)')
  g.fillStyle=grad;g.fillRect(0,0,1,1)
 }
 g.restore()
}
