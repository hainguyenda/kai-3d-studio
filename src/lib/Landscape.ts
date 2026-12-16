import * as T from 'three'
import {earthAssets} from './earthAssets'
import type {World47} from './worlds47'
const {sin,cos,PI}=Math
const palette:Record<World47,string[]>={
 lunar_outpost:['#050922','#1c3159','#8993ac'],mars_valley:['#ad4763','#ffcd8f','#c4613a'],
 orbital_deck:['#01051a','#142753','#263956'],coral_reef:['#39d9ef','#034577','#dbc49c'],
 snow_forest:['#5778b2','#ffdcce','#d7edff'],sunset_coast:['#654bb2','#ff9865','#edb36f'],
 city_roof:['#110f3b','#e06c87','#364262'],lava_field:['#260f35','#e45239','#483543']
}
// Static scenery is batched per primitive. Animation depends only on the local clock.
export class Landscape{
 root=new T.Group()
 private ticks:((t:number)=>void)[]=[]
 private sky:T.Texture
 private dead=false
 constructor(public id:World47){
  const root=this.root,[top,horizon,floor]=palette[id],moon=id==='lunar_outpost',mars=id==='mars_valley',orbit=id==='orbital_deck',reef=id==='coral_reef',snow=id==='snow_forest',sea=id==='sunset_coast',city=id==='city_roof',lava=id==='lava_field'
  let seed=1757
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const canvas=document.createElement('canvas');canvas.width=4;canvas.height=512
  const ctx=canvas.getContext('2d')!,gradient=ctx.createLinearGradient(0,0,0,512)
  gradient.addColorStop(.25,top);gradient.addColorStop(.515,horizon);gradient.addColorStop(1,floor)
  ctx.fillStyle=gradient;ctx.fillRect(0,0,4,512)
  this.sky=new T.CanvasTexture(canvas);this.sky.colorSpace=T.SRGBColorSpace
  root.add(new T.Mesh(new T.SphereGeometry(90,48,32),new T.MeshBasicMaterial({map:this.sky,side:T.BackSide,fog:false})))
  const sun=new T.DirectionalLight(sea||mars||lava?'#ffd1a8':'#fff6ea',2.25)
  sun.position.set(5,7,4)
  const rim=new T.DirectionalLight(reef?'#57efff':lava?'#ff5726':'#a7dfff',2.9);rim.position.set(-3,4,-6)
  root.add(sun,rim,new T.HemisphereLight('#edf5ff',lava?'#ee643f':'#9a9cc9',1.68))
  const geo={box:new T.BoxGeometry(),rock:new T.DodecahedronGeometry(1),cone:new T.ConeGeometry(1,1,9),ball:new T.SphereGeometry(1,16,12),rod:new T.CylinderGeometry(1,1,1,12)}
  type Shape=keyof typeof geo
  const batches=new Map<string,{shape:Shape,lit:boolean,parts:[T.Matrix4,T.Color][]}>()
  const place=(shape:Shape,c:string,x:number,y:number,z:number,w:number,h:number,d:number,angle=0,tilt=0)=>{
   const lit=c[0]==='!',key=shape+lit
   let b=batches.get(key)
   if(!b)batches.set(key,b={shape,lit,parts:[]})
   const o=new T.Object3D();o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,angle,tilt);o.updateMatrix()
   b.parts.push([o.matrix,new T.Color(lit?c.slice(1):c)])
  }
  const box=place.bind(null,'box'),ball=place.bind(null,'ball'),rock=place.bind(null,'rock'),rod=place.bind(null,'rod')
  const group=(x:number,y:number,z:number)=>{const o=new T.Group();root.add(o);o.position.set(x,y,z);return o}
  function mesh(p:T.Group,g:T.BufferGeometry,c:string,x=0,y=0,z=0){
   const o=new T.Mesh(g,c[0]==='!'?new T.MeshBasicMaterial({color:c.slice(1)}):new T.MeshStandardMaterial({color:c}))
   o.position.set(x,y,z);p.add(o);return o
  }
  const tick=(f:(t:number)=>void)=>this.ticks.push(f)
  if(moon||city||orbit){
   const xyz=[]
   for(let i=0;i<1100;i++)xyz.push((rand()-.5)*100,rand()*39-6,-36-rand()*11)
   root.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(xyz,3)),new T.PointsMaterial({color:'#fcfdff',size:.075})))
  }
  if(moon||orbit){
   const earth=mesh(root,new T.SphereGeometry(orbit?6:2.7,48,32),'#4e95d6',orbit?-3:5,orbit?1:5.6,-18)
   const assets=earthAssets()
   assets.onLoad(()=>{if(!this.dead&&assets.day){earth.material.map=assets.day;earth.material.color.setScalar(1);earth.material.needsUpdate=true}})
   tick(t=>earth.rotation.y=3.6+t*.041)
  }
  if(mars||sea||city)ball('!#fff1ac',sea?5:-6,sea?2.8:5,-23,sea?2.9:2,sea?2.9:2,1)
  if(!orbit&&!city)box(floor,0,-.23,sea?8:0,90,.44,sea?22:90)
  if(moon||mars||lava||snow||sea){
   for(let i=0;i<32;i++){
    const x=i*1.7-26,h=(sea?1:2)+rand()*(mars?6:3)
    if(sea&&Math.abs(x)<11)continue
    rock(sea?'#7b5279':moon?'#606782':mars?'#9d4939':snow?'#b3c7ed':'#511f33',x,-.5,-16-rand()*9,2+rand()*4,h,4,rand())
   }
   for(let i=0;i<130;i++){
    const x=rand()*26-13,z=rand()*14-12,r=.07+rand()*.46
    if((z>-2&&Math.abs(x)<2)||sea&&z<-2.7)continue
    rock(snow?'#a8c2de':mars?'#83352c':moon?'#666e86':sea?'#c38064':'#241d37',x,0,z,r,r*.72,r*.91,x)
   }
  }
  if(moon){
   for(const s of [-1,1]){
    const x=s*3.7,z=-5.3
    if(s<0){
     ball('#e7ebfb',x,.06,z,2.1,1.9,2.1)
     rod('#46516c',x,.41,z,2.13,.82,2.13)
     for(let j=-3;j<=3;j++)box('!#70edff',x+sin(j*.41)*2.12,.52,z+cos(j*.41)*2.12,.54,.25,.06,j*.41)
     box('#ea682b',x,.65,z+2.1,1,1.3,.35);box('#20345a',x,.58,z+2.3,.67,1.16,.12)
     rod('#c9d9fb',x,2.24,z,.04,1.15,.04);ball('!#ff4845',x,2.82,z,.09,.09,.09)
    }else{
     rod('#b7bed2',x,1,z,.105,2,.105)
     const dish=group(x,2,z)
     mesh(dish,new T.SphereGeometry(1,24,10,0,2*PI,PI/2,PI/2),'#dbebff').scale.y=.42
     mesh(dish,new T.CylinderGeometry(.04,.04,1),'#a6b3c7',0,.1)
     mesh(dish,new T.SphereGeometry(.12),'!#ec6037',0,.61)
     tick(t=>dish.rotation.set(.7,.8*sin(.67*t),.4))
    }
   }
  }
  if(mars){
    for(const s of [-1,1])for(let i=0;i<6;i++)rod(i%2?'#a44433':'#dc7750',s*8,.5+i,-11,3.6-i*.31,1,3.4-i*.3)
    const rover=group(0,.55,-3.2)
    mesh(rover,new T.BoxGeometry(1.3,.48,.83),'#f6ded4')
    mesh(rover,new T.BoxGeometry(.09,.74,.1),'#364158',.31,.42)
    mesh(rover,new T.BoxGeometry(.38,.2,.29),'#192c48',.31,.8)
    for(const x of [-.52,0,.52])for(const z of [-.45,.45])mesh(rover,new T.CylinderGeometry(.24,.24,.19,16),'#313246',x,-.31,z).rotation.x=PI/2
    tick(t=>rover.position.x=4.4*sin(.49*t-1.6))
    for(let i=0;i<4;i++){
     const x=2.3+i*.95
     box('#25365c',x,1.05,-4,.9,1.06,.1)
     for(let j=-2;j<=2;j++)box('#69a3cf',x+j*.18,1.05,-3.94,.018,1,.016)
     rod('#695047',x,.31,-4,.045,.63,.045)
    }
  }
  if(orbit||city){
   box(floor,0,-.15,2,32,.29,10)
   for(let i=-11;i<=11;i++)box('#101e32',i,-.003,2,.017,.005,10)
   for(let i=-2;i<=5;i++)box('#101e32',0,-.003,i,30,.005,.017)
   for(const x of [-1,1])box('!#79e4ff',x*1.72,0,0,.044,.01,6)
   box('#263449',0,1.05,-2.75,30,.075,.07)
   for(let j=-8;j<=8;j++)rod('#1a2743',j*1.8,.5,-2.75,.042,1,.042)
  }
  if(orbit){
   for(let i=-4;i<=4;i++){
    box('#617596',i*4+2,2.6,-3.2,.34,5.2,.44)
    box('!#95eeff',i*4+2,2.5,-2.97,.046,3.9,.022)
   }
   box('#465069',0,4.6,-2.9,36,.55,1)
   for(let j=0;j<2;j++){
    const sat=group(0,0,-7-j*2)
    mesh(sat,new T.BoxGeometry(.67,.66,.58),'#ffc252')
    for(let s of [-1,1]){
     mesh(sat,new T.BoxGeometry(1.46,.64,.09),'#327dc3',s*1.12)
     for(let i=0;i<5;i++)mesh(sat,new T.BoxGeometry(.021,.64,.01),'!#acd9ff',s*(.41+i*.35),0,.05)
    }
    tick(t=>{sat.position.set(6*sin(t*.26+j*PI+1),2.8+.78*sin(t*.4+j*3),-8-j*3);sat.rotation.z=t*.14+j})
   }
  }
  if(city){
   for(let i=0;i<39;i++){
    const x=(i%13-6)*3.65,z=-8-Math.floor(i/13)*6,h=rand()*8-1
    box(i%2?'#202d54':'#394163',x,h-7,z,3.1,14,3)
    for(let row=0;row<12;row++)for(let j=-2;j<=2;j++)if(rand()<.53)
     box(rand()<.6?'!#ffdda6':'!#78cdff',x+j*.55,h-.4-row*.63,z+1.52,.31,.31,.025)
   }
   for(const s of [-1,1]){
    box('#ea5944',4.2+s*.52,3.7,-6,.12,8,.12,0,s*.12)
    for(let j=0;j<12;j++)box('!#ff885c',4.2,j*.62,-6,2-j*.15,.07,.16)
   }
   box('!#fff4ce',4.2,4.15,-6,1.46,.44,.7)
   const beacon=mesh(root,new T.SphereGeometry(.14),'!#ff5249',4.2,7.88,-6)
   tick(t=>beacon.scale.setScalar(.73+.48*sin(t*5)))
   box('#273047',0,-.17,-5.1,35,.34,2.65)
   box('!#86cde9',0,-.085,-3.76,35,.055,.045)
   for(let i=-7;i<=7;i++){
    box('#e5e0cc',i*1.7,.009,-5.12,.98,.01,.068)
    box('#223150',i*3,-2,-5,.53,3.6,1)
   }
   for(let j=0;j<5;j++){
    const cab=group(0,.36,j%2?-4.55:-5.69)
    mesh(cab,new T.BoxGeometry(1.32,.5,.55),j%2?'#e7faff':'#ffd54f')
    mesh(cab,new T.BoxGeometry(.8,.23,.57),'!#53dcff',0,.22)
    for(const side of [-1,1])mesh(cab,new T.CylinderGeometry(.17,.17,.68,12),'#171d30',side*.4,-.19).rotation.x=PI/2
    tick(t=>cab.position.x=((t*3+j*4)%20-10)*(j%2?1:-1))
   }
  }
  if(reef){
   for(let i=0;i<38;i++){
    const x=(rand()-.5)*22,z=-3-rand()*9,h=rand()*2+.35
    rock('#35768b',x,.18,z,1,.58,1)
    const color=['#ff605b','#9482ee','#ffc14e','#39d4a6'][i%4]
    for(let j=-2;j<=2;j++){
     rod(color,x+.16*j,h*.5,z,.074,h,.074,0,-j*.21)
     ball(color,x+j*.16+sin(j*.21)*h*.5,h*.5+cos(j*.21)*h*.5,z,.09,.1,.09)
    }
   }
   for(let j=0;j<14;j++){
    const fish=group(0,0,0),color=j%2?'#ff9938':'#37d8e9',dir=j%3?1:-1
    mesh(fish,new T.SphereGeometry(1,16,10),color).scale.set(.42,.225,.14)
    mesh(fish,new T.SphereGeometry(1,12,8),'#fff8db').scale.set(.105,.235,.147)
    const tail=mesh(fish,new T.ConeGeometry(.215,.33,3),color,-.46)
    for(const s of [-1,1])mesh(fish,new T.SphereGeometry(.039),'#142337',.248,.04,s*.108)
    tail.rotation.z=-PI/2;fish.rotation.y=dir===1?0:PI
    tick(t=>{fish.position.set(dir*((t*1.23+j*3.17)%16-8),1+j%5*.58+.22*sin(t*2+j),-2.3-j%4*1.7);tail.rotation.y=.6*sin(t*12+j)})
   }
  }
  if(snow){
   for(let j=0;j<43;j++){
    const x=(j%2?1:-1)*(2+rand()*12),z=-2-rand()*15,h=3+rand()*5
    if(x<0&&x>-5.3&&z>-8)continue
    rod('#674b48',x,h*.21,z,.17,h*.43,.17)
    for(let k=0;k<3;k++){
     const r=h*(.24-k*.044)
     place('cone','#1c5f69',x,h*(.36+k*.23),z,r,.46*h,r)
     place('cone','#e9fbff',x,h*(.41+k*.23),z,r*.92,.43*h,r*.92)
    }
   }
   box('#8d4743',-2.8,1,-6,3.5,2,2)
   box('#543247',-2.8,.8,-4.96,.82,1.6,.07)
   box('#713c44',-3.96,2.6,-6,.45,1.58,.5)
   ball('#f3fcff',-3.96,3.39,-6,.31,.11,.35)
   for(const s of [-1,1]){
    box('#edfaff',-2.8+s*.96,2.55,-6,2.41,.22,2.7,0,-s*.55)
    box('!#ffda78',-2.8+s,1.1,-4.98,.65,.71,.05)
   }
  }
  if(sea){
   box('#278da6',0,-.19,-18,90,.3,31)
   for(let i=0;i<78;i++){
    const w=mesh(root,new T.BoxGeometry(rand()*1.7+.3,.024,.088),i%3?'!#a2e6e6':'!#ffce87')
    const x=rand()*32-16,z=-3-rand()*14
    tick(t=>w.position.set(x+.43*sin(i+t),-.02,z+.4*sin(.95*t+i)))
   }
   for(const s of [-1,1]){
    const x=s*3.4
    rod('#844336',x,1.7,-2,.18,3.6,.18,0,-s*.16)
    for(let i=0;i<10;i++){
     const a=i*.628
     ball(i%2?'#187858':'#369762',x+.28*s+cos(a),3.53+.21*sin(i*3),-2+sin(a),1.47,.175,.36,-a,-.23)
    }
    for(let j=-1;j<=1;j++)ball('#693627',x+s*.28+j*.2,3.25,-1.9,.16,.2,.16)
   }
   const sail=group(-2,.01,-8)
   mesh(sail,new T.CylinderGeometry(1,.71,.34,8),'#be5642').scale.z=.5
   mesh(sail,new T.ConeGeometry(.65,1.85,3),'#ffe5b9',0,1.11).scale.z=.14
   tick(t=>{sail.position.x=-3.4+1.6*sin(t*.38);sail.rotation.z=.1*sin(2*t)})
  }
  if(lava){
   rod('#351e37',-3,2.3,-10,1.25,4.6,1.25)
   mesh(root,new T.CylinderGeometry(1.25,6.5,5,14),'#532734',-3,2.5,-10)
   ball('!#ffae37',-3,5,-10,1.27,.23,1.27)
   for(let j=0;j<19;j++){
    const x=-3+rand()*2-1,z=-10+rand()-.5,r=.065+rand()*.145
    const spark=mesh(root,new T.IcosahedronGeometry(r),'!#ffbd32')
    tick(t=>{const f=(t*.63+j*.132)%1;spark.position.set(x+(j%2?1:-1)*2.4*f,5+f*(8+j%7)-17*f*f,z);spark.rotation.x=t*4})
   }
   for(let i=0;i<90;i++)box(i%3?'!#ff5422':'!#ffaa22',rand()*16-8,.008,-2-rand()*6,rand()*1.9,.014,.13,rand()*2)
   const hot=new T.PointLight('#ff6225',13,9);hot.position.set(-2,1,-3);root.add(hot);tick(t=>hot.intensity=14+4*sin(t*7))
  }
  if(snow||reef||lava||mars){
   const count=snow?380:140,attr=new T.BufferAttribute(new Float32Array(count*3),3)
   const p=new T.Points(new T.BufferGeometry().setAttribute('position',attr),new T.PointsMaterial({size:reef?.066:.045,color:lava?'#ffb237':mars?'#ffcb87':'#dcfbff',transparent:true,opacity:.77}))
   root.add(p);p.frustumCulled=false
   tick(t=>{
    for(let i=0;i<count;i++){
     const q=(i*.618+t*(.11+.01*(i%5)))%1
     attr.setXYZ(i,((i*3.73+(mars?t*2:0))%18-9)+.35*sin(i+t),mars?1.6*q:6*(snow?1-q:q),-(i*.47%10)-.33)
    }
    attr.needsUpdate=true
   })
  }
  const used=new Set<Shape>()
  for(const {shape,lit,parts} of batches.values()){
   used.add(shape)
   const m=new T.InstancedMesh(geo[shape],lit?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.85}),parts.length)
   parts.forEach(([matrix,c],i)=>{m.setMatrixAt(i,matrix);m.setColorAt(i,c)})
   root.add(m)
  }
  for(const [k,v] of Object.entries(geo))if(!used.has(k as Shape))v.dispose()
 }
 apply(scene:T.Scene){
  if(this.id==='coral_reef')scene.fog=new T.FogExp2('#0c88ab',.067)
  if(this.id==='snow_forest')scene.fog=new T.FogExp2('#d2e3f4',.039)
 }
 animateBackground(t:number){this.ticks.forEach(f=>f(t))}
 dispose(){
  this.dead=true
  const geo=new Set<T.BufferGeometry>()
  this.root.traverse(o=>{
   if(o instanceof T.InstancedMesh)o.dispose()
   if(o instanceof T.Mesh||o instanceof T.Points){geo.add(o.geometry);o.material.dispose()}
  })
  geo.forEach(g=>g.dispose());this.sky.dispose()
 }
}
