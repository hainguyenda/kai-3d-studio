import {worlds47} from './worlds47'
import {copyCinema} from './cinema'
import {checkMotion,stages,type Motion, type Action} from './motion'
export type Template={name:string,motion:Motion}
export type Scope='cast'|'all'|'set'|'actions'|'camera'
export function preset(set:Motion['set'],poses:Action[]=['stand','scan'],angle=18):Motion{
 return {set,start:0,natural:true,focus:2,actions:poses.map((pose,i)=>({pose,at:i/poses.length})),
  camera:[{at:0,angle:-angle,height:1.45,radius:4.7,aim:1.17},{at:1,angle,height:1.52,radius:3.3,aim:1.28}]}
}
export const defaults:Template[]=Object.entries(stages).filter(([id])=>!Object.prototype.hasOwnProperty.call(worlds47,id)).map(([id,name],i)=>{
 const poses:Action[][]=[['wave','walk'],['walk','run','look'],['watch','startle'],['scan','wave'],['look','watch','cheer'],['tired','look'],['scan','startle'],['look','cheer'],['brace','scan'],['startle','look']]
 const motion=preset(id as Motion['set'],poses[i],[22,65,11,-29,18,32,-12,24,9,-16][i])
 const [first,last]=motion.camera
 if(i===1){first.angle=87;last.angle=174;last.radius=6;last.height=2.1}
 if(i===2||i===6){last.radius=2.1;last.aim=1.52;last.cut=true;last.at=.54}
 if(i===3||i===7){first.radius=5.6;first.height=i===3?3.2:.65;last.radius=4}
 if(i===4){motion.wrist=[.415,.62];last.radius=4.3}
 if(i===5){first.height=.76;last.radius=2.65;last.aim=1.41}
 if(i===8){motion.life={clock:0,rate:.5};first.radius=2.65;last.radius=4.6}
 if(i===9){first.radius=2.4;first.aim=1.42;last.radius=5.8;last.height=.94}
 return {name,motion}
})
defaults.push({name:'Đứng hình giữa phố',motion:{...preset('town',['startle','scan','wave']),start:6.4,life:{clock:9.4,rate:0},camera:[{at:0,angle:172,radius:4,height:2,aim:1.12},{at:1,angle:125,radius:5,height:1.45,aim:1.15}]}},
 {name:'Cận cảnh phản ứng',motion:{...preset('science_lab',['scan','startle']),camera:[{at:0,angle:-12,radius:3.6,height:1.48,aim:1.25},{at:.5,angle:14,radius:1.85,height:1.62,aim:1.57,cut:true},{at:1,angle:4,radius:1.65,height:1.56,aim:1.57}]}})
// Whitelist transferable fields. Story, voice, counters and project identifiers stay in the episode.
export function portable(m:Motion):Motion{
 if(checkMotion(m))throw Error('Mẫu chuyển động không hợp lệ')
 const {set,start,natural,focus,build,life,wrist}=m
 return {set,start,natural,focus,cinema:copyCinema(m.cinema),gravity:m.gravity,prop:m.prop,partner:m.partner,side:m.side,build:!!build,wrist:wrist?[wrist[0],wrist[1]]:undefined,
 life:life?{clock:life.clock,rate:life.rate,lift:life.lift,wind:life.wind,crowd:life.crowd,dog:life.dog,vehicles:life.vehicles}:undefined,
 actions:m.actions.map(({at,pose})=>({at,pose})),
 camera:m.camera.map(({at,angle,height,aim,radius,fov,pan,cut})=>({at,angle,height,aim,radius,fov,pan,cut:!!cut}))}
}
export function transfer(target:Motion,source:Motion,scope:Scope):Motion{
 const s=portable(source)
 if(scope==='all')return {...target,...s}
 if(scope==='set')return {...target,set:s.set,start:s.start,life:s.life,build:s.build}
 if(scope==='cast')return {...target,prop:s.prop,partner:s.partner,side:s.side,gravity:s.gravity}
 if(scope==='camera')return {...target,camera:s.camera,focus:s.focus,cinema:s.cinema}
 return {...target,actions:s.actions,wrist:s.wrist,natural:s.natural}
}
export function readBank(raw:string):Template[]{
 const data=JSON.parse(raw)
 if(data?.version!=='kai-scenes-1'||!Array.isArray(data.items)||data.items.length>250)throw Error()
 return data.items.map((v:Template)=>{
  if(typeof v?.name!=='string'||!v.name.trim()||v.name.length>60)throw Error()
  return {name:v.name.trim(),motion:portable(v.motion)}
 })
}

export const scenes45:Template[]=[
 ['Tung bóng cùng Pochi','shibuya_crossing','toss','ball','dog',9.81],
 ['Thử nhảy trên Mặt Trăng','skyway','jump','none','none',1.62],
 ['Tra bản đồ cùng bạn','future_city','show','phone','friend',9.81],
 ['Trao lời cảm ơn','japanese_home','bow','parcel','guide',9.81],
 ['Chỉ đường đến ga','shinkansen','point','none','friend',9.81],
 ['Kiểm tra bình nước','town','show','water','dog',9.81]
].map(([name,set,pose,prop,partner,gravity])=>({name:String(name),motion:{
 ...preset(set as Motion['set'],[pose as Action]),prop:prop as Motion['prop'],partner:partner as Motion['partner'],gravity:Number(gravity),side:-1 as const,
 actions:[{at:0,pose:'stand' as const},{at:.14,pose:pose as Action},{at:.79,pose:pose==='jump'?'cheer' as const:pose==='bow'?'stand' as const:'scan' as const}],
 camera:[{at:0,angle:-9,radius:4.65,height:1.45,aim:1.14,pan:-.16},{at:1,angle:13,radius:4.05,height:1.23,aim:1.12,pan:-.12}]
}}))

export const scenes47:Template[]=Object.entries(worlds47).map(([key,name],i)=>{
 const set=key as Motion['set']
 const moves:Action[][]=[['stand','jump','cheer'],['walk','scan','point'],['look','wave','scan'],['scan','startle','look'],['walk','tired','wave'],['look','wave','scan'],['watch','point','look'],['scan','startle','brace']]
 const motion=preset(set,moves[i],0)
 const angle=[5,-11,6,-9,7,9,-12,-7][i]
 motion.gravity=i===0?1.62:i===1?3.71:9.81
 motion.life={clock:0,rate:1}
 motion.focus=1
 motion.actions[1].at=i===0?.13:.3;motion.actions[2].at=i===0?.8:.71
 motion.camera=[{at:0,angle,height:1.22,radius:5.35,aim:1.27,fov:46},{at:1,angle:-angle,height:1.54,radius:4.05,aim:1.28,fov:42}]
 motion.cinema={rig:(['push','shoulder','sweep','base','push','sweep','crane','punch'] as const)[i],power:[32,53,35,45,35,28,39,50][i],look:(['space','amber','space','clean','clean','amber','night','amber'] as const)[i],pull:'hold',cue:40,edge:26}
 if(i===4||i===5)motion.partner='dog'
 if(i===2)motion.partner='friend'
 return {name,motion}
})
// Expand a compact JSON cue once at import. Hand-authored tracks have priority.
export function expand47(m:Motion):Motion{
 if(!m||m.actions!==undefined&&m.camera!==undefined)return m
 const template=scenes47.concat(defaults).find(v=>v.motion.set===m.set)
 if(!template)return m
 return {...structuredClone(template.motion),...m}
}
