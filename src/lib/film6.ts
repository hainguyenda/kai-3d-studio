import type {PerspectiveCamera} from 'three'
export interface Reel {
 shots:{at:number;end:number;label:string;from:number[];to:number[];ease:'smooth'|'linear'|'out';speed?:number}[]
 overlays:{at:number;end:number;kind:'text'|'card'|'meter';x:number;y:number;size:number;text:string;accent?:boolean;center?:boolean;label?:string;from?:number;to?:number;span?:number;unit?:string;bar?:boolean}[]
}
export function checkReel(r:Reel,len:number){
 if(!Array.isArray(r.shots)||!r.shots.length||r.shots.length>600||!Array.isArray(r.overlays)||r.overlays.length>1000)return 'Thiếu hoặc quá nhiều mốc V6'
 const ok=(v:number)=>Number.isFinite(v)&&Math.abs(v)<=1e7
 for(const [i,s] of r.shots.entries()){
 if(!s||!ok(s.at)||!ok(s.end)||s.at!==(i?r.shots[i-1].end:0)||s.end<=s.at||s.end>len||typeof s.label!=='string'||!['linear','out','smooth'].includes(s.ease)||!ok(s.speed??1)||(s.speed??1)<=0||[s.from,s.to].some(a=>!Array.isArray(a)||a.length!==8||!a.every(ok)||a[6]<12||a[6]>100))return 'Kiểm tra góc máy '+(i+1)
 }
 if(r.shots[r.shots.length-1].end!==len)return 'Đường máy chưa khớp thời lượng'
 for(const v of r.overlays)if(!v||![v.at,v.end,v.x,v.y,v.size].every(ok)||v.size<8||v.size>200||v.at<0||v.end>len||v.end<=v.at||typeof v.text!=='string'||!['text','card','meter'].includes(v.kind)||v.kind==='meter'&&(![v.from!,v.to!,v.span!].every(ok)||v.span!<=0))return 'Kiểm tra chữ và bộ đếm V6'
}
const cap=(x:number)=>Math.max(0,Math.min(x,1))
const out=(x:number)=>1-(1-cap(x))**3
export function filmCamera(c:PerspectiveCamera,r:Reel,t:number,d:number){
 const s=r.shots.find(a=>a.end>t)??r.shots[r.shots.length-1]
 const p=cap((t-s.at)/(s.end-s.at)*(s.speed??1))
 const k=s.ease==='linear'?p:s.ease==='smooth'?p*p*(3-2*p):1-Math.exp(-p*4.86)
 const [x,y,z,tx,ty,tz,fov,roll]=s.from.map((n,i)=>n+(s.to[i]-n)*k)
 c.up.set(0,1,0);c.position.set(x,y,d+z);c.lookAt(tx,ty,d+tz);c.fov=fov;c.rotateZ(roll);c.updateProjectionMatrix()
}
export function filmText(g:CanvasRenderingContext2D,r:Reel,t:number,W:number,H:number){
 g.save();g.scale(W/1280,H/720)
 const ink='#071327',gold='#ffce51',mint='#78f6ec'
 function text(s:string,x:number,y:number,size:number,color:string,center=false,sw=0){
  g.textAlign=center?'center':'left';g.textBaseline='middle';g.font='900 '+size+'px "Noto Sans JP","Yu Gothic","Meiryo",sans-serif'
  g.lineJoin='round';g.strokeStyle=ink;g.lineWidth=sw*2
  if(sw)g.strokeText(s,x,y);g.fillStyle=color;g.fillText(s,x,y)
 }
 for(const v of r.overlays){
  if(t<v.at||t>=v.end)continue
  const {kind,size,accent,label}=v
  const age=t-v.at,x=v.x+(kind==='card'?540*(1-out(age/.25)):0),y=v.y
  if(kind==='text')text(v.text,x,y,size,accent?gold:'#fffef5',v.center,v.center?6:3)
  if(kind==='card'){
   g.fillStyle=accent?'#fff3d8':'#f6fcff';g.beginPath();g.roundRect(x,y,470,label?177:102,23);g.fill()
   if(label){g.fillStyle='#ff9069';g.beginPath();g.arc(x+52,y+54,27,0,Math.PI*2);g.fill();text(label[0],x+52,y+54,26,ink,true);text(label,x+94,y+54,27,ink)}
   text(v.text,x+29,y+(label?119:52),size,ink)
  }
  if(kind==='meter'){
   const p=cap(age/v.span!),n=Math.round(v.from!+(v.to!-v.from!)*(v.bar?Math.floor(p*24)/24:out(p)))
   if(!v.bar){g.fillStyle='rgba(6,18,43,.92)';g.beginPath();g.roundRect(x-25,y-124,490,220,24);g.fill()}
   text(v.text,x,y-73,33,mint)
   text(n.toLocaleString('en-US')+(v.unit??''),x,y+10,size,v.bar?'#fff':gold)
   if(v.bar){g.fillStyle='#343d58';g.fillRect(x,y+86,345,9);g.fillStyle=gold;g.fillRect(x,y+86,345*p,9);text((label??'').replace('{h}',String(Math.floor(p*24))),x,y+145,34,gold)}
  }
 }
 g.restore()
}
