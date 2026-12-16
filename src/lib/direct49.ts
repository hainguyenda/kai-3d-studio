import {signature} from './quality48'
import {neutral,type Cinema} from './cinema'
import type {Beat,Episode} from './types'
import type {Action} from './motion'
export const recipes={
 shock:['Bất ngờ',/まさか|えっ|なんと|嘘|giật mình|bất ngờ|chỉ được|hả,/i,'startle','punch','push','shocked'],
 danger:['Khẩn cấp',/逃げ|危険|噴火|危ない|chạy mau|nguy hiểm|phun trào/i,'brace','shoulder','sweep','panic'],
 tired:['Kiệt sức',/疲れ|限界|足が|kiệt sức|mệt|cứng đờ/i,'tired','push','shoulder','sweating'],
 distance:['Quy mô',/距離|宇宙|キロ|遠い|khoảng cách|vũ trụ|km/i,'point','crane','orbit','curious'],
 time:['Thời gian',/時計|何時|歩数|đồng hồ|đếm bước/i,'watch','push','dolly','curious'],
 joy:['Vui mừng',/やった|着いた|tuyệt quá|đến nơi/i,'cheer','orbit','sweep','excited'],
 intro:['Chào mở đầu',/こんにちは|行ってきます|xin chào|con đi đây/i,'wave','sweep','push','excited'],
 explain:['Quan sát',/./,'scan','sweep','base','curious']
} as const
export type Intent=keyof typeof recipes
export function intent(b:Beat):Intent{
 if(b.intent49&&Object.hasOwnProperty.call(recipes,b.intent49))return b.intent49
 return (Object.keys(recipes) as Intent[]).find(k=>recipes[k][1].test(b.ja_narration+' '+b.vi_note))??'explain'
}
export function direct49(ep:Episode,previous:string[]=[],repair=false){
 const seen=new Set(previous),recent:string[]=[],acts:string[]=[]
 const beats=ep.beats.map((b,i)=>{
  const m=b.motion,s=signature(b)
  const duplicate=seen.has(s.key)||recent.slice(-2).length===2&&recent.slice(-2).every(v=>v===s.view)
  const repetitive=acts.length>=2&&acts.slice(-2).every(v=>v===s.act)
  let out=b
  if(m&&!b.lock49){
   const n=structuredClone(m),kind=intent(b),[, ,pose,rig,alt,emotion]=recipes[kind]
   const empty=n.actions.some(a=>a.pose==='toss')&&(!n.prop||n.prop==='none')
   if(empty)n.prop='ball'
   const simple=n.actions.every(a=>['stand','scan','look'].includes(a.pose))
   const long=(b.previewSeconds??0)>8&&n.actions.length===1
   if(!repair||duplicate||repetitive||long||empty||i===1&&recent[0]===s.view){
    const special=n.wrist||n.camera.some(k=>k.cut)||n.build||n.life?.lift
    if(!special){
     const candidates:Cinema['rig'][]=[rig,alt,'sweep','push','shoulder','base','orbit']
     for(const option of candidates){
      n.cinema={...neutral,...n.cinema,rig:option,power:option==='orbit'?30:45,cue:kind==='shock'?35:50}
      const x=signature({...b,motion:n})
      if(!seen.has(x.key)&&!recent.slice(-2).includes(x.view))break
     }
     if(duplicate||long||repetitive){
      const sign=i%2?1:-1,delta=[14,24,35,17,29][i%5]
      n.camera=n.camera.map(k=>({...k,angle:k.angle+sign*delta,radius:k.radius*(1.05+.09*(i%3))}))
      if(long)n.camera.push(...(n.camera.at(-1)!.at<.58?[{...n.camera[0],at:.58,angle:n.camera[0].angle-sign*36,cut:true}]:[]))
     }
     if(repetitive&&!simple&&n.actions.length>1&&n.actions.every(a=>['stand','scan','startle','look','wave','point'].includes(a.pose))){
      const variants:Action[]=['look','scan','stand','point']
      n.actions[n.actions.length-1].pose=variants[i%4]
     }
     if(simple&&(!repair||repetitive||duplicate||long)){
      const end:Action=kind==='tired'?'kneel':kind==='distance'?'look':i%2?'stand':'scan'
      n.actions=[{at:0,pose:kind==='shock'?'stand':pose},{at:kind==='shock'?.35:.58,pose:kind==='shock'?pose:end===pose?'look':end}]
     }
    }
    out={...b,motion:n,emotion:repair||kind==='explain'?b.emotion:emotion}
   }
  }
  const f=signature(out);seen.add(f.key);recent.push(f.view);acts.push(f.act)
  return out
 })
 return {...ep,beats}
}
