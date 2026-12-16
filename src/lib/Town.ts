import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {smooth,type Motion} from './motion'

const {PI,sin,cos}=Math
const blue='#172943',cream='#fff1ce',coal='#15182d'
function group(parent:T.Object3D,x=0,y=0,z=0){
 const o=new T.Group();parent.add(o);o.position.set(x,y,z);return o
}
function mesh(parent:T.Object3D,geo:T.BufferGeometry,color:string,x:number,y:number,z:number){
 const m=color.startsWith('!')?new T.MeshBasicMaterial({color:color.slice(1),toneMapped:false}):new T.MeshStandardMaterial({color,roughness:.76})
 const obj=new T.Mesh(geo,m);obj.position.set(x,y,z);parent.add(obj);return obj
}
function block(p:T.Object3D,c:string,x:number,y:number,z:number,w:number,h:number,d:number,r=0){
 return mesh(p,r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d),c,x,y,z)
}
function ball(p:T.Object3D,c:string,x:number,y:number,z:number,w:number,h=w,d=w){
 const o=mesh(p,new T.SphereGeometry(1,14,10),c,x,y,z);o.scale.set(w,h,d);return o
}
function tex(width:number,height:number,draw:(g:CanvasRenderingContext2D)=>void){
 const el=document.createElement('canvas');el.width=width;el.height=height
 draw(el.getContext('2d')!);const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;return map
}
function plane(o:T.Object3D,map:T.Texture,x:number,y:number,z:number,w:number,h:number){
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}));m.position.set(x,y,z);o.add(m);return m
}
export function dog(p:T.Group){
 const root=group(p),orange='#da7432',fur='#fff0ce'
 ball(root,orange,0,.45,0,.255,.25,.423)
 ball(root,fur,0,.43,.21,.224,.229,.242)
 const legs:T.Group[]=[]
 for(const i of [-1,1])for(const j of [-1,1]){
  const leg=group(root,i*.146,.405,j*.223);legs.push(leg)
  ball(leg,orange,0,-.14,0,.083,.195,.094)
  ball(leg,fur,0,-.312,.02,.09,.093,.108)
 }
 const head=group(root,0,.73,.34)
 ball(head,orange,0,0,0,.31,.292,.262)
 for(const i of [-1,1]){
  const ear=mesh(head,new T.ConeGeometry(.132,.28,4),orange,.19*i,.27,0);ear.rotation.z=-i*.24
  mesh(head,new T.ConeGeometry(.078,.16,4),'#f3b697',.19*i,.255,.067).rotation.z=-i*.24
  ball(head,fur,i*.12,-.1,.15,.151,.13,.115)
  ball(head,coal,.123*i,.045,.228,.032,.042,.024)
  ball(head,'!#ffffff',.123*i-.008,.06,.25,.01)
  ball(head,fur,.123*i,.122,.207,.046,.018,.017)
 }
 ball(head,fur,0,-.1,.24,.132,.115,.105)
 ball(head,coal,0,-.047,.333,.064,.043,.036)
 ball(head,'#ed7376',0,-.21,.29,.051,.058,.022)
 ball(root,'#cf3143',0,.54,.294,.246,.065,.2)
 ball(root,'#ffce5c',0,.49,.49,.05)
 const tail=group(root,0,.51,-.32)
 mesh(tail,new T.TorusGeometry(.16,.068,8,20,4.5),orange,0,.16,-.055).rotation.y=PI/2
 ball(tail,fur,0,.296,-.14,.075)
 return (time:number,pace?:number,attention=0)=>{
  const q=pace===undefined?smooth((time-3)/2.65):1-pace,wait=smooth((time-6)/.8)
  root.position.set(2.65-1.62*q+.68*smooth((time-8)/2),.019*Math.abs(sin(11*time))*(1-q),2.9+2.48*q)
  root.rotation.y=-.65-1.43*q+2.05*smooth((time-7.4)/1.8)
  head.rotation.x=-.51*q+.043*sin(3*time)-.35*attention;head.rotation.z=.26*wait*sin(2.5*time)
  tail.rotation.z=.55*sin(time*13);tail.rotation.y=.46*sin(13*time)
  legs.forEach((v,i)=>v.rotation.x=sin(time*11)*.56*(i===1||i===2?1:-1)*(1-q))
  return root
 }
}
export function walker(p:T.Group,i:number){
 const root=group(p),coat=['#edab38','#bc4659','#4084b4','#74b2a4','#967ac8','#f3cd9e'][i%6]
 const skin=['#eab68d','#f6cea2','#c38f71'][i%3],hair=['#392430','#211c2b','#62362d','#635669'][i%4]
 const body=group(root),head=group(body,0,1.53,0)
 block(body,coat,0,.94,0,.56,.7,.4,.15)
 ball(head,skin,0,0,0,.33,.335,.31)
 ball(head,hair,0,.146,-.05,.354,.243,.327)
 if(i%3===0)ball(head,hair,0,.226,-.32,.146)
 if(i%3===1){ball(head,coat,0,.215,0,.35,.19,.324);ball(head,coat,0,.17,.25,.305,.028,.202)}
 const legs:T.Group[]=[],arms:T.Group[]=[]
 for(const s of [-1,1]){
  ball(head,coal,s*.122,-.012,.29,.025,.041,.016)
  ball(head,skin,s*.316,-.04,0,.06,.073,.048)
  const leg=group(body,s*.13,.66,0);legs.push(leg)
  block(leg,blue,0,-.26,0,.203,.56,.233,.07)
  block(leg,cream,0,-.568,.039,.216,.175,.331,.069)
  const arm=group(body,s*.341,1.18,0);arms.push(arm)
  block(arm,coat,0,-.19,0,.16,.49,.19,.067)
  ball(arm,skin,0,-.45,0,.085,.1,.086)
 }
 ball(head,'#984840',0,-.124,.29,.045,.013,.012)
 if(i%2)block(body,'#493249',0,1,-.215,.49,.57,.23,.086)
 root.scale.setScalar(.77+(i%5)*.034)
 return {root,update:(time:number,speed:number,attention:number)=>{
  const phase=time*6.6+i*3
  body.position.y=.046*speed*Math.abs(sin(phase))
  head.rotation.x=-.49*attention
  head.rotation.y=sin(i*7+time)*.18+attention*.29
  for(let n=0;n<2;n++){
   const a=(n?1:-1)*sin(phase)*speed
   legs[n].rotation.x=.46*a;arms[n].rotation.x=-.42*a
   arms[n].rotation.z=n===1&&i%3===1?attention*(2.1+.25*sin(6*time)):0
  }
 }}
}
function car(p:T.Group,i:number){
 const root=group(p),c=['#ffab2e','#eaebfa','#d95037','#75b7bf'][i%4]
 block(root,c,0,.56,0,3.85,.71,1.64,.19)
 block(root,blue,-.14,1.04,0,2.39,.73,1.43,.26)
 block(root,c,-.14,1.37,0,2,.125,1.34,.059)
 for(const s of [-1,1]){
  block(root,c,-.12,1.1,.72*s,.124,.5,.036)
  block(root,'!#fff5be',1.92,.615,s*.51,.057,.19,.41,.03)
  block(root,'!#ff4e38',-1.92,.62,s*.51,.052,.21,.4)
  for(const r of [-1,1]){
   const wheel=mesh(root,new T.CylinderGeometry(.319,.319,.18,18),coal,1.22*r,.32,.763*s)
   wheel.rotation.x=PI/2
   ball(root,'#a0abba',1.22*r,.32,.862*s,.178,.178,.02)
  }
 }
 return root
}
export class Town{
 readonly scene=new T.Scene()
 private maps=new Set<T.Texture>()
 private loop:((t:number,d:number,m:Motion)=>void)[]=[]
 private people=group(this.scene)
 private traffic=group(this.scene)
 private pet=group(this.scene)
 private foliage=group(this.scene)
 private district=new T.Group()
 private lift=new T.Group()
 private sky:T.Mesh
 private moon:T.Group
 private shade:T.Texture
 constructor(lunar:T.Texture){
  const sc=this.scene
  sc.background=new T.Color('#172449')
  sc.fog=new T.FogExp2('#756693',.024)
  const ambient=new T.HemisphereLight('#a7bfff','#ffb795',1.24)
  const key=new T.DirectionalLight('#ffcc9c',2.25);key.position.set(-7,6,2)
  const rim=new T.DirectionalLight('#82cfff',2.4);rim.position.set(2,3,-5)
  sc.add(ambient,key,rim)
  let seed=1742
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const grad=tex(1536,768,g=>{
   const a=g.createLinearGradient(0,145,0,440)
   a.addColorStop(0,'#081633');a.addColorStop(.42,'#283f83');a.addColorStop(.67,'#805d99');a.addColorStop(.81,'#ed957e');a.addColorStop(.88,'#9d7794');a.addColorStop(1,'#384373')
   g.fillStyle=a;g.fillRect(0,0,1536,768)
   for(let i=0;i<1300;i++){g.fillStyle='rgba(255,246,214,'+rand()*.7+')';g.fillRect(rand()*1536,rand()*326,rand()*1.5,1)}
  });this.maps.add(grad)
  this.sky=new T.Mesh(new T.SphereGeometry(280,48,32),new T.MeshBasicMaterial({side:T.BackSide,map:grad,fog:false,toneMapped:false}));sc.add(this.sky)
  this.moon=group(sc,-4,48,90)
  this.moon.add(new T.Mesh(new T.SphereGeometry(9.4,48,32),new T.MeshStandardMaterial({map:lunar,emissive:'#c8bc91',emissiveMap:lunar,emissiveIntensity:.84,fog:false})))
  const soft=tex(128,128,g=>{
   const a=g.createRadialGradient(64,64,0,64,64,64)
   a.addColorStop(0,'white');a.addColorStop(.33,'#ffffffaa');a.addColorStop(1,'#ffffff00');g.fillStyle=a;g.fillRect(0,0,128,128)
  });this.maps.add(soft);this.shade=soft
  const glow=(o:T.Object3D,x:number,y:number,z:number,w:number,h:number,c:string,opacity:number)=>{
   const s=new T.Sprite(new T.SpriteMaterial({color:c,map:soft,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false}))
   s.scale.set(w,h,1);s.position.set(x,y,z);o.add(s);return s
  }
  glow(this.moon,0,0,0,30,30,'#ffcf82',.57)
  const fixed=group(sc)
  block(fixed,'#363b58',0,-.133,11,160,.22,8)
  for(const z of [-12,34])block(fixed,'#757791',0,-.14,z,142,.255,40)
  for(let i=-40;i<=40;i++){
   if(Math.abs(i)>1)block(fixed,'#f3cc90',i*2,.001,11,1.12,.01,.062)
   for(const z of [8,14])block(fixed,'#e4dada',i*2,-.006,z,2,.018,.08)
   block(fixed,'#50566c',i*2,-.005,7.6,1.965,.021,.24)
   block(fixed,'#50566c',i*2,-.005,14.4,1.965,.021,.24)
  }
  for(let i=0;i<11;i++)block(fixed,'#f6e8d4',0,.002,8.24+i*.55,4.4,.017,.272)
  for(const x of [-3.95,3.95])block(fixed,'#e6e9ed',x,-.004,11,.15,.017,5.85)
  for(const z of [1,2,3,4,5,6,7,15,16,17,18,19,20,21,22,23])block(fixed,'#56596e',0,-.006,z,22,.014,.023)
  for(let x=-10;x<11;x++)block(fixed,'#56596e',x,-.006,3.4,.021,.014,8.3)
  const neon=(o:T.Group,label:string,c:string,x:number,y:number,z:number,w:number,h:number)=>{
   const map=tex(512,112,g=>{
    g.fillStyle=c;g.fillRect(0,0,512,112);g.fillStyle='#fff4d2';g.font='bold 70px sans-serif';g.textAlign='center';g.fillText(label,256,80,470)
   });this.maps.add(map);plane(o,map,x,y,z,w,h)
  }
  const labels=['KAI MART','BAKERY','COFFEE','花屋','LUNA','BOOKS','パン工房']
  for(const side of [-1,1]){
   for(let i=-6;i<=6;i++){
    if(i===0)continue
    const b=group(sc,i*6,0,side===1?-1.95:19.95);b.rotation.y=side===1?0:PI
    const h=6+Math.floor(rand()*6)*2.7
    const facade=['#445478','#865b6a','#425469','#465378','#675d85'][Math.floor(rand()*5)]
    block(b,facade,0,h/2,-3,5.92,h,6)
    block(b,blue,0,3.9,.09,6,.16,.34)
    block(b,blue,0,h,-3,6,.25,6.08)
    block(b,'#31405e',0,h+.65,-2,2,1.3,2)
    const sign=Math.abs(i+side*2)%7
    neon(b,labels[sign],['#147370','#be6432','#753c52','#b1455d','#3866a3','#2d537e','#9b4b28'][sign],0,3.27,.106,5.53,.91)
    for(let j=0;j<5;j++){
     block(b,'!'+['#fac784','#ffeca6','#9ccdda','#ffdab2'][sign%4],(j-2)*1.085,1.47,.07,1.012,2.45,.08)
     block(b,'#57677e',(j-2)*1.085,.79,.126,.98,.075,.045)
     if(j!==2){
      for(let row=0;row<2;row++){
       block(b,'#62445a',(j-2)*1.085,.96+row*.43,.14,.92,.062,.039)
       for(let k=-2;k<=2;k++){
        const decor=['#97543f','#42929b','#fb9354','#946076'][(j+row+k+4)%4]
        block(b,decor,(j-2)*1.085+.17*k,1.09+row*.43,.155,.128,.21,.047)
       }
      }
     }else block(b,blue,0,1.38,.133,.036,1.86,.046)
     block(b,'#57677e',(j-2)*1.085,2.27,.126,.98,.045,.045)
    }
    for(let y=4.9;y<h-.5;y+=2.22)for(let j=-2;j<=2;j++){
     const lit=rand()>.42
     block(b,lit?['!#ffe2a3','!#ffd492','!#fff2de','!#b9ddff'][Math.floor(rand()*4)]:'#182441',j*1.12,y,.04,.81,1.17,.08)
     if(lit)block(b,'#58556b',j*1.12,y,.092,.045,1.19,.032)
    }
    const shopLight=this.pool(sc,i*6,side===1?-.2:18.8,6.6,3.7,'#ffbc6d',.39)
    shopLight.position.y=.006
   }
  }
  // Kai's front porch with a sliding door.
  block(fixed,'#91604b',0,1.95,-1.72,6,4,.45)
  for(let i=-14;i<=14;i++)block(fixed,'#673e36',i*.2,1.95,-1.472,.036,4,.046)
  block(fixed,blue,0,3.35,-1.03,6.5,.21,1.82)
  block(fixed,'!#ffd390',0,1.5,-1.35,1.9,3,.2)
  const door=group(sc,0,0,-1.14)
  block(door,'#5a3430',0,1.5,0,1.95,3,.18)
  for(let j=-3;j<=3;j++)block(door,'!#fdcb86',j*.23,1.91,.098,.108,1.87,.016)
  block(door,'#ffd289',.75,1.18,.142,.055,.5,.091)
  this.loop.push(t=>{door.position.x=-1.94*(1-smooth((t-.92)/1.35))})
  for(const s of [-1,1]){
   block(fixed,'#482738',s*1.17,1.6,-1.05,.18,3.2,.45)
   block(fixed,'!#ffd480',s*1.54,2.34,-1,.24,.62,.22)
   glow(sc,s*1.54,2.3,-.82,1.8,2.8,'#ff9e54',.5)
   block(fixed,'#ae5843',s*2,.32,-.55,.64,.67,.64)
   for(let k=0;k<9;k++)ball(sc,'#389068',s*2+.26*cos(k*2),.85+rand()*.5,-.55+.23*sin(2*k),.24,.41,.23)
  }
  this.pool(sc,0,.1,4.6,4.9,'#ffb045',.49)
  for(let i=0;i<55;i++){
   const x=(rand()-.5)*98,z=25+rand()*23,h=6+rand()*17
   if(Math.abs(x)<7)continue
   block(fixed,'#343553',x,h/2,z,4,h,4)
   for(let y=3;y<h-.5;y+=1.98)for(let j=-1;j<=1;j++)if(rand()>.29)block(fixed,'!#f9d49c',x+j,y,z-2.04,.66,.94,.08)
  }
  // Buildings beyond the tracks recede into the evening haze.
  block(fixed,'#333958',0,-.38,0,240,.21,240)
  for(const side of [-1,1])for(let i=0;i<96;i++){
   const x=rand()*134-67,h=4+rand()*19,z=side*(18+rand()*52)+5
   if(side===1&&z<48)continue
   block(fixed,'#353656',x,h/2,z,4,h,4)
   for(let k=0;k<9;k++)block(fixed,'!#ffdeb1',x+(k%3-1)*1.1,h-1-Math.floor(k/3)*1.54,z-side*2.025,.65,.82,.035)
  }
  // Street lighting, the crossing signal and moving shadows.
  for(const z of [7.27,14.73])for(const x of [-18,-10,-3.15,3.15,10,18]){
   const s=z>11?-1:1
   block(fixed,blue,x,2.54,z,.105,5.12,.105)
   block(fixed,blue,x,5.04,z+s*.51,.12,.14,1.15)
   block(fixed,'!#fff3d5',x,4.98,z+s*1.02,.44,.09,.49)
   glow(sc,x,4.98,z+s,2,1.48,'#ffd699',.67)
   this.pool(sc,x,z+s*.8,5,6,'#ffb876',.31)
   if(Math.abs(x)<4){
    block(fixed,coal,x,2.67,z,.56,1.03,.36)
    const red=ball(sc,'!#ff3546',x,2.88,z-s*.206,.191,.191,.063)
    const green=ball(sc,'!#40ffb2',x,2.45,z-s*.206,.191,.191,.063)
    const halo=glow(sc,x,2.88,z-s*.29,1.23,1.23,'#ff2026',.74)
    this.loop.push(t=>{
     const go=t>=12
     red.material.color.set(go?'#53283b':'#ff2638')
     green.material.color.set(go?'#49ffaf':'#1a463c')
     halo.position.y=go?2.45:2.88;halo.material.color.set(go?'#1cff9d':'#ff2222')
    })
   }
  }
  for(const x of [-20,-13,-7,-4.42,4.42,7,13,20])for(const z of [3,16.71]){
   const tree=group(sc,x,0,z)
   block(tree,'#534249',0,1.36,0,.225,2.7,.22)
   block(tree,'#393950',0,.25,0,1.31,.52,1.26)
   const crown=group(tree,0,1.72,0)
   for(let j=0;j<7;j++)mesh(crown,new T.DodecahedronGeometry(.89+rand()*.27,0),['#19726e','#236863','#4d9969','#357564'][j%4],cos(2*j)*.61,.78+rand()*1.23,sin(2*j)*.6)
   this.loop.push((t,d,m)=>{crown.rotation.z=m.life?.wind===false?0:.055*sin(t*2+x)})
  }
  // Elevated commuter train behind the crossing.
  block(fixed,'#323550',0,4.51,28,130,.78,3.3)
  for(const x of [-18,-8,8,18])block(fixed,'#5b5972',x,2.25,28,1.3,4.5,2.6)
  for(const x of [-1,1])block(fixed,'#96a7c5',0,5,28+x,130,.16,.14)
  const train=group(this.traffic,0,5.13,28)
  for(let j=0;j<5;j++){
   const x=j*9.6
   block(train,'#c7d2dc',x,1.34,0,9.44,2.54,2.4,.22)
   block(train,'#ee613a',x,.72,-1.21,9.28,.23,.044)
   for(let k=-3;k<=3;k++)block(train,'!#ffe6ad',x+k*1.23,1.62,-1.215,1.01,.94,.044)
   block(train,'#586480',x,2.66,0,6,.31,1.37)
  }
  this.loop.push(t=>{train.position.x=12.5*(t-20.7)-14})
  for(let i=0;i<8;i++){
   const obj=car(this.traffic,i),s=i%2?-1:1
   obj.rotation.y=s===1?0:PI
   const front=group(obj,1.91,0,0)
   for(const n of [-1,1])glow(front,.08,.59,n*.52,1.21,.68,'#fff0c0',.54)
   this.pool(obj,2.63,0,3.3,1.71,'#fff3c5',.39)
   this.pool(obj,0,0,5.05,2.29,'#0b1020',.95)
   this.loop.push(t=>{
    const pass=10.94-Math.floor(i/2)*2.83-(i%2)*.63
    const x=(t-pass)*6.9
    obj.position.set(x*s,0,11-1.4*s);obj.visible=Math.abs(x)<37
   })
  }
  for(let i=0;i<4;i++){
   const obj=car(this.traffic,i+1),s=i%2?-1:1
   obj.rotation.y=s===1?0:PI
   this.pool(obj,0,0,5.05,2.29,'#0b1020',.95)
   this.loop.push(t=>{
    const v=Math.max(0,13.1-t)
    const stop=v<2?1.5*v*v:6*(v-1)
    obj.position.set(-s*(5.95+Math.floor(i/2)*5+stop),0,11-1.4*s);obj.visible=stop<40
   })
  }
  for(let i=0;i<16;i++){
   const {root,update}=walker(this.people,i)
   this.pool(root,0,0,1.33,.73,'#0d1329',.98)
   const dir=i%2===0?1:-1
   this.loop.push((t,d,m)=>{
    root.visible=i<(m.life?.crowd??16)
    if(i<8){
     const delay=.13+Math.floor(i/4)*.96+(i%4)*.19
     const elapsed=Math.max(0,t-12-delay)
     root.position.set(-dir*(1.07+(i%4>=2?.88:0)),0,11+dir*(-4.1-Math.floor(i/4)*1.04+elapsed*1.2))
     root.rotation.y=dir===1?0:PI
     update(elapsed,smooth(elapsed*4),smooth((t-19.8)/1.2))
     root.position.x+=dir*(i%4>=2?-.8:.14)*smooth((t-18)/1.5)
     if(t>18.2){
       root.position.z-=dir*1.2*(t-18.2)
       root.position.x-=dir*1.07*(t-18.2)
       root.rotation.y-=PI/2*smooth((t-18)/.6)
     }
    }else{
     const side=i%4<2?1:-1
     const travel=Math.min(t,20)
     root.position.set(dir*(travel-10)+(i-12)*3.3,0,11+side*(5.83+(i%2)*.89))
     root.rotation.y=dir*PI/2
     update(travel,1-smooth(t-19),smooth(t-19))
     const x=root.position.x
     root.position.x=(i%2===0?1:-1)*(3.2+Math.abs(x)*.8)
     root.rotation.y=dir*Math.sign(x||.01)*(i%2===0?1:-1)*PI/2
    }
   })
  }
  const puppy=dog(this.pet)
  const shadow=this.pool(this.pet,0,0,1.1,1.18,'#0d1022',.9)
  this.loop.push(t=>{const r=puppy(t);shadow.position.x=r.position.x;shadow.position.z=r.position.z})
  for(let i=0;i<24;i++){
   const leaf=mesh(this.foliage,new T.OctahedronGeometry(.055),'#f4ab49',0,0,0)
   leaf.scale.set(1.55,.23,.7)
   this.loop.push(t=>{
    const phase=(t*.18+i*.163)%1
    leaf.position.set(-4.1+phase*8+sin(t*2+i)*.38,.1+3.6*(1-phase),1+(i*7.71)%18)
    leaf.rotation.set(t*4+i,t*3,i+t)
   })
  }
  // The whole ground plane can descend below a fixed observation platform.
  const district=this.district
  for(const o of [...sc.children])if(!(o instanceof T.Light)&&o!==this.sky&&o!==this.moon)district.add(o)
  sc.add(district,this.lift)
  block(this.lift,'#223654',0,-.106,0,3.92,.21,3.97,.055)
  for(const s of [-1,1]){
   block(this.lift,'!#ffbf48',1.92*s,0,0,.075,.043,3.93)
   block(this.lift,'!#71e3ff',0,-.089,1.984*s,3.8,.058,.012)
   for(let j=-3;j<=3;j++)block(this.lift,'#91c8d9',1.63*s,.004,j*.51,.184,.012,.035)
   for(let j=-1;j<=1;j++)glow(this.lift,s*1.91,0,j*1.86,.96,.82,'#ffad4e',.65)
  }
  // Combine all stationary rectangular pieces by material.
  const boxSets=new Map<string,T.Mesh[]>()
  sc.updateMatrixWorld(true)
  sc.traverse(obj=>{
   if(!(obj instanceof T.Mesh)||obj.geometry.type!=='BoxGeometry'||obj.parent===door)return
   if(obj.parent!==fixed&&obj.parent?.parent!==district)return
   if(obj.parent===this.traffic||obj.parent===this.people||obj.parent===this.pet)return
   const key=obj.material.type+obj.material.color.getHexString()
   if(!boxSets.has(key))boxSets.set(key,[])
   boxSets.get(key)!.push(obj)
  })
  for(const pieces of boxSets.values()){
   if(pieces.length<3)continue
   const batch=new T.InstancedMesh(new T.BoxGeometry(),pieces[0].material,pieces.length)
   pieces.forEach((obj,i)=>{
    const {width,height,depth}=(obj.geometry as T.BoxGeometry).parameters
    batch.setMatrixAt(i,obj.matrixWorld.clone().scale(new T.Vector3(width,height,depth)))
    obj.removeFromParent();obj.geometry.dispose()
    if(i)(obj.material as T.Material).dispose()
   })
   district.add(batch)
  }
 }
 private pool(p:T.Object3D,x:number,z:number,w:number,h:number,c:string,a:number){
  const lit=c.startsWith('#f')
  const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:this.shade,color:c,transparent:true,opacity:a,depthWrite:false,blending:lit?T.AdditiveBlending:T.NormalBlending}))
  o.rotation.x=-PI/2;o.position.set(x,.019,z);p.add(o);return o
 }
 update(t:number,d:number,m:Motion){
  const rise=m.life?.lift?smooth((t-m.life.clock)/4.4):0
  this.district.position.y=-rise*45
  this.lift.visible=!!m.life?.lift
  this.lift.position.set(0,.01,d)
  this.people.visible=m.life?.crowd!==0
  this.traffic.visible=m.life?.vehicles!==false
  this.pet.visible=m.life?.dog!==false&&m.partner!=='dog'
  this.foliage.visible=m.life?.wind!==false
  this.moon.position.z=90+d;this.sky.position.z=d;this.sky.position.y=rise*80
  for(const run of this.loop)run(t,d,m)
 }
 dispose(){
  this.scene.traverse(o=>{if(o instanceof T.InstancedMesh)o.dispose()
   if(o instanceof T.Mesh||o instanceof T.Sprite){o.geometry.dispose();o.material.dispose()}})
  this.maps.forEach(t=>t.dispose())
 }
}
