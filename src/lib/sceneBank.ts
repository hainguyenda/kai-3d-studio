import {checkMotion,stages,type Motion, type Action} from './motion'
export type Template={name:string,motion:Motion}
export type Scope='all'|'set'|'actions'|'camera'
export function preset(set:Motion['set'],poses:Action[]=['stand','scan'],angle=18):Motion{
 return {set,start:0,natural:true,focus:2,actions:poses.map((pose,i)=>({pose,at:i/poses.length})),
  camera:[{at:0,angle:-angle,height:1.45,radius:4.7,aim:1.17},{at:1,angle,height:1.52,radius:3.3,aim:1.28}]}
}
export const defaults:Template[]=Object.entries(stages).map(([id,name],i)=>{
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
 return {set,start,natural,focus,build:!!build,wrist:wrist?[wrist[0],wrist[1]]:undefined,
 life:life?{clock:life.clock,rate:life.rate,lift:life.lift,wind:life.wind,crowd:life.crowd,dog:life.dog,vehicles:life.vehicles}:undefined,
 actions:m.actions.map(({at,pose})=>({at,pose})),
 camera:m.camera.map(({at,angle,height,aim,radius,fov,pan,cut})=>({at,angle,height,aim,radius,fov,pan,cut:!!cut}))}
}
export function transfer(target:Motion,source:Motion,scope:Scope):Motion{
 const s=portable(source)
 if(scope==='all')return {...target,...s}
 if(scope==='set')return {...target,set:s.set,start:s.start,life:s.life,build:s.build}
 if(scope==='camera')return {...target,camera:s.camera,focus:s.focus}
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
