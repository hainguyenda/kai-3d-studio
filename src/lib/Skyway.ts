import {filmCamera} from "./film6"
import {cameraMove} from './cinema'
import {isWorld47} from './worlds47'
import {Landscape} from './Landscape'
import {Town} from './Town'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {CharacterPrefab2} from './scenes/CharacterPrefab2'
import {moonGlobeTexture} from './scenes/NewScenes'
import {earthAssets} from './earthAssets'
import {FocusPass} from './focus'
import {Cast} from './Cast'
import {stunt,tracking,dynamics,type Motion,lens,performanceAt,smooth,clamp} from './motion'
import type {FrameCtx} from './types'

const {PI,sin,cos}=Math
function texture(size:number,paint:(g:CanvasRenderingContext2D)=>void){
 const c=document.createElement('canvas');c.width=c.height=size
 paint(c.getContext('2d')!)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
}
function box(parent:T.Object3D,xyz:number[],size:number[],color:string,r=.02){
 const b=new T.Mesh(new RoundedBoxGeometry(size[0],size[1],size[2],2,r),new T.MeshStandardMaterial({color,roughness:.58}))
 b.position.set(xyz[0],xyz[1],xyz[2]);parent.add(b);return b
}
function hinge(parent:T.Object3D,offset:number,first:number){
 const lower=new T.Group();lower.position.y=-offset
 for(const part of parent.children.slice(first)){part.position.y+=offset;lower.add(part)}
 parent.add(lower);return lower
}
function glow(parent:T.Object3D,map:T.Texture,color:string,x:number,y:number,z:number,size:number,opacity:number){
 const o=new T.Sprite(new T.SpriteMaterial({map,color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}))
 o.position.set(x,y,z);o.scale.setScalar(size);parent.add(o);return o
}
import {SetPiece} from './stage2'
export class Skyway{
 private rooms=new Map<string,{scene:T.Scene,piece:SetPiece|Landscape}>()
 scene=new T.Scene()
 cam=new T.PerspectiveCamera(42,16/9,.025,1800)
 kai=new CharacterPrefab2()
 knees:T.Group[]=[]
 ankles:T.Group[]=[]
 elbows:T.Group[]=[]
 bag=new T.Group()
 deck=new T.Group()
 panels:T.Group[]=[]
 batches:{part:T.Object3D,batch:T.InstancedMesh}[]=[]
 matrix=new T.Matrix4()
 shadow=new T.Mesh()
 globe=new T.Group()
 moon=new T.Group()
 starfield=new T.Group()
 private maps:T.Texture[]=[]
 private cast?:Cast
 private town?:Town
 private lunarMap!:T.Texture
 private focus?:FocusPass
 private watch=new T.Group()
 private plainWatch=new T.Group()
 private dial=texture(512,()=>{})
 private lastDial=''
 private updateWatch(m:Motion,q:number){
  const progress=m.readout==='progress',distance=m.readout==='distance'
  const number=progress?(smooth(q/.34)*.031).toFixed(3):distance?Math.round(smooth(q/.48)*120).toString():'0'
  const label=progress?'PROGRESS':distance?'DISTANCE':'STEPS'
  const key=label+number
  if(this.lastDial===key)return
  this.lastDial=key
  const g=(this.dial.image as HTMLCanvasElement).getContext('2d')!
  g.fillStyle='#041129';g.fillRect(0,0,512,512)
  g.strokeStyle='#223557';g.lineWidth=20;g.beginPath();g.arc(256,254,225,0,2*PI);g.stroke()
  g.strokeStyle=progress?'#ffc14e':'#3fe4dd';g.lineCap='round'
  g.beginPath();g.arc(256,254,225,-PI*.5,PI*.95);g.stroke()
  g.textAlign='center';g.fillStyle='#98cde7';g.font='bold 41px sans-serif';g.fillText(label,256,155)
  g.fillStyle='white';g.font='900 138px sans-serif';g.fillText(number,256,305,390)
  g.font='bold 54px sans-serif';g.fillStyle=progress?'#ffbf47':'#54efda'
  g.fillText(progress?'%':distance?'km':'START',256,395)
  this.dial.needsUpdate=true
 }
 constructor(){
  const scene=this.scene,{legs,arms,body}=this.kai.joints
  scene.add(this.kai.root,this.deck,this.globe,this.moon,this.starfield)
  for(const leg of legs){
   const upper=leg.children[0] as T.Mesh
   upper.scale.y=.63;upper.position.y=-.185
   const knee=hinge(leg,.33,3),ankle=hinge(knee,.335,1)
   const shin=new T.Mesh(new T.CapsuleGeometry(.118,.18,6,18),upper.material)
   shin.position.y=-.13;knee.add(shin)
   this.knees.push(knee);this.ankles.push(ankle)
   for(let i=0;i<3;i++)box(ankle,[0,.093,.055+i*.045],[.15,.019,.018],'#9dc4cd',.008)
  }
  for(const arm of arms){
   const upper=arm.children[0] as T.Mesh
   upper.scale.y=.67;upper.position.y=-.16
   const elbow=hinge(arm,.27,1)
   const sleeve=new T.Mesh(new T.CapsuleGeometry(.081,.116,6,16),upper.material)
   sleeve.position.y=-.093;elbow.add(sleeve);this.elbows.push(elbow)
  }
  this.elbows[0].add(this.watch,this.plainWatch)
  box(this.plainWatch,[0,-.155,.066],[.16,.129,.058],'#132136')
  box(this.plainWatch,[0,-.155,.098],[.113,.078,.013],'#74fff9')
  this.watch.position.set(0,-.153,-.101)
  this.watch.rotation.set(0,PI,0)
  box(this.watch,[0,0,-.019],[.188,.172,.056],'#293952',.027)
  box(this.watch,[.096,.028,-.02],[.015,.04,.03],'#ff8035',.006)
  const display=new T.Mesh(new T.PlaneGeometry(.153,.15),new T.MeshBasicMaterial({map:this.dial,toneMapped:false}))
  display.position.z=.011;this.watch.add(display);this.maps.push(this.dial)
  body.add(this.bag);this.bag.position.set(0,1.09,-.304)
  box(this.bag,[0,0,0],[.62,.71,.29],'#bd3f23',.105)
  box(this.bag,[0,-.112,-.15],[.5,.315,.14],'#fa692e',.055)
  box(this.bag,[0,.17,-.127],[.56,.193,.128],'#fe873c',.054)
  for(const x of [-.165,.165])box(this.bag,[x,.06,-.194],[.052,.18,.033],'#253046')
  box(this.bag,[0,-.1,-.226],[.184,.06,.012],'#fff2cf')
  const soft=texture(128,g=>{
    const a=g.createRadialGradient(64,64,0,64,64,64);a.addColorStop(0,'white');a.addColorStop(.38,'#ffffff77');a.addColorStop(1,'#ffffff00');g.fillStyle=a;g.fillRect(0,0,128,128)
  })
  this.maps.push(soft)
  this.shadow=new T.Mesh(new T.PlaneGeometry(2.15,1.45),new T.MeshBasicMaterial({color:'#020819',map:soft,transparent:true,opacity:.94,depthWrite:false}))
  this.shadow.rotation.x=-PI/2;scene.add(this.shadow)
  let seed=618
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  for(let i=0;i<3;i++){
   const points=[]
   for(let j=0;j<4500/(i+1);j++){
    const p=new T.Vector3(rand()-.5,(rand()-.5)*(j%2?1:.32),rand()-.5).normalize().multiplyScalar(690)
    points.push(p.x,p.y,p.z)
   }
   const stars=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3)),new T.PointsMaterial({size:2.4+i*1.75,color:['#7494da','#f7fcff','#ffdbb4'][i],map:soft,transparent:true,depthWrite:false}))
   this.starfield.add(stars)
  }
  scene.background=new T.Color('#04091c')
  for(let i=0;i<34;i++){
   const a=i*.32
   glow(this.starfield,soft,i%3?'#1855b4':'#823599',440*cos(a),70*sin(a*2)+rand()*82-54,440*sin(a),440,.12)
  }
  this.globe.position.set(44,-61,-242)
  const mat=new T.MeshStandardMaterial({color:'#99bbff',roughness:1})
  const earth=new T.Mesh(new T.SphereGeometry(94,96,64),mat)
  this.globe.add(earth)
  const clouds=new T.Mesh(new T.SphereGeometry(94.65,80,50),new T.MeshStandardMaterial({transparent:true,opacity:.62,depthWrite:false}))
  clouds.visible=false;this.globe.add(clouds)
  const assets=earthAssets()
  assets.onLoad(()=>{if(assets.day){mat.map=assets.day;mat.color.setScalar(1);mat.needsUpdate=true}
    if(assets.clouds){clouds.material.alphaMap=assets.clouds;clouds.material.needsUpdate=true;clouds.visible=true}})
  glow(this.globe,soft,'#409dff',0,0,0,298,1.9)
  const moonTex=moonGlobeTexture();this.maps.push(moonTex);this.lunarMap=moonTex
  const lunar=new T.Mesh(new T.SphereGeometry(45,96,64),new T.MeshStandardMaterial({map:moonTex,bumpMap:moonTex,bumpScale:.85,color:'#fff4e2'}))
  this.moon.position.set(-18,53,253);this.moon.add(lunar)
  glow(this.moon,soft,'#ffe8bd',0,0,0,163,.75)
  const sun=new T.DirectionalLight('#ffdeac',3.45);sun.position.set(-6,6,2)
  const rim=new T.DirectionalLight('#78cfff',2.7);rim.position.set(3,2,-4)
  scene.add(sun,rim,new T.HemisphereLight('#e2eeff','#a5bcfa',1.47))
  const road=texture(512,g=>{
   g.fillStyle='#293750';g.fillRect(0,0,512,512)
   for(let i=0;i<10500;i++){g.fillStyle=rand()>.5?'#ffffff12':'#03041128';g.fillRect(rand()*512,rand()*512,2,2)}
   for(let i=0;i<2;i++){
    g.save();if(i){g.translate(512,0);g.scale(-1,1)}
    g.fillStyle='#101b31';g.fillRect(0,0,48,512)
    g.fillStyle='#74cdda';g.fillRect(47,0,3,512)
    g.fillStyle='#6b809c';g.fillRect(75,0,2,512)
    for(let j=0;j<8;j++){g.fillStyle='#455773';g.fillRect(14,19+j*64,17,31)}
    for(let j=0;j<2;j++){g.fillStyle='#acc4da';g.fillRect(85,12+j*470,4,18);g.fillRect(79,19+j*470,16,4)}
    g.restore()
   }
   g.fillStyle='#142338';g.fillRect(0,0,512,5)
   g.fillStyle='#617795';g.fillRect(0,506,512,3)
   g.fillStyle='#afc6dc';g.fillRect(252,142,8,228)
  });this.maps.push(road)
  const plate=new T.Group()
  const base=new T.Mesh(new T.BoxGeometry(3.92,.16,3.97),new T.MeshStandardMaterial({map:road,roughness:.64}))
  base.position.y=-.08;plate.add(base)
  for(const s of [-1,1]){
   const strip=new T.Mesh(new T.BoxGeometry(.068,.064,3.95),new T.MeshBasicMaterial({color:'#ffbc50',toneMapped:false}))
   strip.position.set(1.93*s,0,0);plate.add(strip)
   box(plate,[1.78*s,.055,1.74],[.18,.12,.33],'#516787')
   const light=strip.clone();light.scale.set(1.8,1,.045);light.position.set(1.78*s,.125,1.74);plate.add(light)
   glow(plate,soft,'#ff9c23',s*1.78,.15,1.74,.88,.77)
  }
  // Reuse the bridge geometry instead of issuing a draw per rail, tile and light.
  const count=90
  for(const part of plate.children){
    if(part instanceof T.Mesh){
      part.updateMatrix()
      const batch=new T.InstancedMesh(part.geometry,part.material,count)
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
      batch.frustumCulled=false
      this.deck.add(batch);this.batches.push({part,batch})
    }
  }
  for(let i=0;i<count;i++){
   const p=new T.Group()
   for(const part of plate.children)if(part instanceof T.Sprite)p.add(part.clone())
   this.panels.push(p);this.deck.add(p)
  }
 }
 render(renderer:T.WebGLRenderer,ctx:FrameCtx,portrait:boolean,voice?:number){
  const {beat,lp:q,t}=ctx,m=beat.motion!,duration=beat.previewSeconds||4
  const city=m.set==='town'
  const actorClock=(m.life?.clock??0)+q*duration
  const clock=(m.life?.clock??0)+q*duration*(m.life?.rate??1)
  if(city)this.town??=new Town(this.lunarMap)
  let world=city?this.town!.scene:this.scene
  const fixed=m.set!=='town'&&m.set!=='skyway'
  if(m.set!=='town'&&m.set!=='skyway'){
   let room=this.rooms.get(m.set)
   if(!room){
    const scene=new T.Scene(),piece=isWorld47(m.set)?new Landscape(m.set):new SetPiece(m.set)
    piece.apply(scene);scene.add(piece.root)
    this.rooms.set(m.set,room={scene,piece})
   }
   room.piece.animateBackground(clock,true)
   world=room.scene
  }
  this.shadow.visible=m.set!=='human_body'
  this.kai.setSpacesuit(isWorld47(m.set)&&(beat.spacesuit??['lunar_outpost','coral_reef','mars_valley'].includes(m.set)),true)
  this.bag.visible=!fixed
  if(this.kai.root.parent!==world)world.add(this.kai.root,this.shadow)
  const natural=!!m.natural, motion=dynamics(m,q,duration)
  const {weight:w,pose,d:travel}=natural?motion:performanceAt(m,q,duration)
  // Ease the last stride to rest on compact sets. Integrate the same ramp for foot phase.
  const path=fixed?Math.max(-1,Math.min(1.8,m.start))+travel-m.start:travel
  const end=fixed?smooth((path-1.6)/.8):0
  const u=clamp((path-1.6)/.8)
  const d=fixed?Math.min(2.4,path)-.8*u*u*u*(1-u/2):travel
  const {body,head,legs,arms,curl,hem}=this.kai.joints
  const walk=w('walk')*(1-end),run=w('run')*(1-end),moving=walk+run,watch=w('watch'),look=w('look'),tired=w('tired'),shock=w('startle'),down=w('kneel'),cheer=w('cheer'),brace=w('brace')
  const wave=w('wave'),greet=w('greet')*(m.life?.dog===false?0:1),scan=w('scan')
  if(city)this.town!.update(clock,d,m)
  const phase=d/1.12,beatWave=sin(phase*PI*2),breath=sin(t*(3+1.25*tired))
  const impulse=natural?motion.pulse:0,lean=natural?motion.acceleration*.014:0
  const fx=stunt(m,q,duration),bow=w('bow'),point=w('point'),reach=Math.min(1,w('show')+w('toss'))
  const dip=.047*moving+.038*beatWave**2*moving+.15*brace+.085*tired+.36*down+.02*watch
  this.kai.root.position.set(0,fx.jump,d)
  body.position.set(.021*beatWave*moving,.019-dip+.005*breath,0)
  const pitch=.21*greet+.095*run+.12*tired+.12*down-.082*shock+.12*brace+lean-impulse*.085
  body.rotation.set(pitch,0,0)
  head.rotation.set(-.39*look+.39*watch+.3*tired+.36*down-.15*shock+.032*breath,.28*watch+.09*sin(t*1.2),beatWave*moving*.038-.16*shock)
  this.bag.rotation.x=.08+.09*moving*cos(4*PI*phase)
  if(natural){
   const sway=cos(phase*2*PI), bounce=cos(4*PI*phase-.85)
   this.bag.position.set(.018*moving*sway,1.09+.031*moving*bounce-.045*impulse,-.314-.024*run)
   this.bag.rotation.set(.065+.086*moving*bounce-lean-impulse*.12,0,.054*moving*sway+.07*impulse)
   hem.rotation.z=.032*moving*sway;hem.scale.x=1+.019*breath+.014*moving*bounce
   head.rotation.x+=.052*moving*bounce-.09*impulse-lean*.35
   head.rotation.y=-.21*watch+.16*tired+.105*moving*sway+.075*sin(t*1.6)
   head.rotation.z-=.08*impulse
   body.position.y=.022-.059*moving-.054*moving*cos(phase*4*PI)-.17*brace-.13*tired-.39*down-.028*watch+.009*breath+.028*impulse
   body.position.x=.026*beatWave*moving-.036*watch
  }else{
   this.bag.position.set(0,1.09,-.304);this.bag.rotation.z=0;hem.rotation.z=0;hem.scale.x=1
  }
  body.position.y-=.18*greet+.19*fx.bend+.075*bow
  body.rotation.x+=.59*bow+.19*fx.bend
  head.rotation.x+=.12*bow+.17*w('show')-.39*fx.throwY-.19*point
  head.rotation.y+=.49*point+.32*reach
  head.rotation.z+=.09*reach
  this.bag.rotation.x+=.23*fx.bend-.14*fx.jump
  head.rotation.x+=.26*greet
  head.rotation.y+=greet*.76+scan*.82*sin(actorClock*3.1)-.31*wave
  head.rotation.z+=.12*greet
  // Solve both shins against contact positions on the bridge.
  for(let i=0;i<2;i++){
   const s=i?1:-1,u=((phase+i*.5)%1+1)%1,swing=clamp((u-.5)*2)
   const lift=sin(PI*swing)*(.135*walk+.27*run)+fx.jump*.29
   const stride=.28-1.12*u+1.12*smooth(swing)
   const z=stride*(natural?1-end:moving)+.24*down+.08*brace
   const h=.74*cos(pitch)+body.position.y-.1-lift
   const knee=Math.acos(clamp(Math.hypot(z-.74*sin(pitch),h)/.665))
   legs[i].rotation.set(-Math.atan2(z-.74*sin(pitch),h)-knee-pitch,0,0)
   this.knees[i].rotation.x=knee*2
   this.ankles[i].rotation.x=-legs[i].rotation.x-2*knee-pitch+lift*(natural?1.07:1.3)
   const arm=arms[i]
   arm.rotation.set(-s*cos(phase*2*PI)*moving*(.48+.2*run)-.28*brace-.41*down-.25*tired-(i?.12:1.19)*watch-.5*shock,0,s*(.11+.09*moving+1.95*shock+2.5*cheer+.25*brace))
   this.elbows[i].rotation.set(-.16-.35*walk-.91*run-(i?.15:1.08)*watch-.31*shock-.3*down,0,!i?.7*watch:0)
   if(natural){
    arm.rotation.x+=.095*moving*s*beatWave+.07*tired*breath-.07*impulse
    arm.rotation.z+=s*(impulse*.23+.055*sin(4*t+i)*cheer)
    this.elbows[i].rotation.x+=s*.18*beatWave*moving
   }
  }
  arms[1].rotation.z+=wave*(2.27+.31*sin(10*actorClock))+.72*greet
  arms[1].rotation.x-=.47*greet+.1*wave
  this.elbows[1].rotation.z=wave*.4*sin(actorClock*10-.5)
  for(let i=0;i<2;i++){
   arms[i].rotation.z+=(i?1:-1)*fx.jump*2.75
   arms[i].rotation.x+=fx.bend*.74-bow*.55
  }
  if(m.prop&&m.prop!=='none'){
   const grip=Math.max(0,1-reach-point-wave-cheer)
   this.elbows[1].rotation.x-=.75*grip
   arms[1].rotation.z+=.18*grip
  }
  arms[1].rotation.z+=1.92*point+.24*reach
  arms[1].rotation.x-=.32*point+.68*reach-.25*fx.hand
  this.elbows[1].rotation.x-=.97*reach+.31*w('show')-.38*fx.hand
  if(m.partner&&m.partner!=='none'||m.prop&&m.prop!=='none'){
   this.cast??=new Cast()
   if(this.cast.root.parent!==world)world.add(this.cast.root)
   this.cast.root.visible=true
   this.cast.update(m,this.elbows[1],d,actorClock,moving,Math.min(1,wave+greet+point+.8*bow+fx.jump+fx.throwY),fx)
  }else if(this.cast)this.cast.root.visible=false
  const gaze=natural?dynamics(m,clamp(q+.11/duration),duration).weight:undefined
  const expression=pose==='startle'?'shocked':pose==='kneel'?'dizzy':pose==='tired'?'sweating':pose==='cheer'?'excited':
   natural&&pose==='watch'?'curious':natural&&pose==='run'?'excited':natural&&pose==='look'?'neutral':beat.emotion||'neutral'
  this.kai.setFace({t,lt:ctx.lt,lp:q,emotion:expression,voiceLevel:voice,speaking:!!beat.ja_narration&&q<.96},
   gaze?[-7*gaze('watch')+4*beatWave*moving,13*gaze('watch')-10*gaze('look')+6*tired]:undefined)
  curl.rotation.x=natural?-.3*run+.17*moving*sin(phase*4*PI-1)+.38*impulse:0
  curl.rotation.z+=.09*impulse
  this.watch.visible=natural
  this.plainWatch.visible=!natural
  if(natural){
   this.updateWatch(m,q)
   // Project line of sight onto the plane perpendicular to the forearm.
   const wrist=this.elbows[0]
   const eye=wrist.worldToLocal(head.localToWorld(new T.Vector3(0,.29,.24)))
   const normal=new T.Vector3(eye.x,0,eye.z).normalize()
   this.watch.position.set(0,-.153,0).addScaledVector(normal,.101)
   this.watch.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal)
   const top=new T.Vector3(0,1,0).applyQuaternion(wrist.getWorldQuaternion(new T.Quaternion()).invert())
   top.applyQuaternion(this.watch.quaternion.clone().invert())
   this.watch.rotateZ(Math.atan2(-top.x,top.y))
  }
  this.shadow.scale.setScalar(1+fx.jump*.42)
  ;(this.shadow.material as T.MeshBasicMaterial).opacity=.94-.65*fx.jump
  this.shadow.position.set(.1,city?.023:.006,d-.07)
  this.globe.rotation.y=4.3+.008*t
  this.moon.rotation.y=.9+t*.002
  const origin=Math.floor(d/4)*4
  this.globe.position.set(beat.reel6?55:44,beat.reel6?-36:-61,-242+d)
  this.moon.position.x=beat.reel6?-23:-18;this.moon.position.y=beat.reel6?57:53
  this.moon.scale.setScalar(beat.reel6?1.1:1)
  this.globe.children[1].visible=!beat.reel6&&!!earthAssets().clouds
  this.globe.children[2].visible=!beat.reel6
  this.moon.children[1].visible=!beat.reel6
  this.moon.position.z=253+d
  this.starfield.position.z=d
  this.panels.forEach((p,i)=>{
    const z=(i-46)*4+origin,far=Math.max(0,z-d-22)
    const k=m.build&&z>2?smooth((q*1.23-Math.sqrt(z/174))/.21):1
    p.visible=k>0
    p.position.set((1-k)*((i%2)*2-1)*3,far*far*.0017-(1-k)*8,z)
    p.rotation.x=-Math.atan(.0034*far);p.rotation.z=(1-k)*1.3
  })
  for(const {batch} of this.batches)batch.count=0
  for(const panel of this.panels){
    if(!panel.visible)continue
    panel.updateMatrix()
    for(const {part,batch} of this.batches)
      batch.setMatrixAt(batch.count++,this.matrix.multiplyMatrices(panel.matrix,part.matrix))
  }
  for(const {batch} of this.batches)batch.instanceMatrix.needsUpdate=true
  const c=this.cam,a=cameraMove(natural?tracking(m.camera,q):lens(m.camera,q),m.cinema,q,duration,portrait,fixed),dist=(fixed?Math.min(6,a.radius):a.radius)*(portrait?1.36:1)
  // Avoid shooting through a wall on imported rear tracking shots.
  if(fixed){
   a.angle=Math.max(-1.05,Math.min(1.05,Math.asin(sin(a.angle))))
   a.aim=Math.min(1.8,a.aim)
   a.pan=Math.min(1,Math.max(-1,a.pan))
  }
  c.position.set(sin(a.angle)*dist,a.height,d+cos(a.angle)*dist)
  c.up.set(0,1,0)
  c.lookAt(cos(a.angle)*a.pan,a.aim+fx.jump*.55+fx.throwY*.19,d-sin(a.angle)*a.pan)
  c.aspect=portrait?9/16:16/9;c.fov=a.fov*(portrait?1.15:1)
  const insert=natural&&m.wrist&&q>=m.wrist[0]&&q<m.wrist[1]
  let focusDistance=Math.hypot(dist,a.height-a.aim)
  if(insert&&m.wrist){
   this.watch.updateWorldMatrix(true,false)
   const pos=this.watch.getWorldPosition(new T.Vector3()),rot=this.watch.getWorldQuaternion(new T.Quaternion())
   const fraction=smooth((q-m.wrist[0])/(m.wrist[1]-m.wrist[0]))
   focusDistance=(.43-.094*fraction)*(portrait?1.4:1)
   c.position.copy(new T.Vector3(-.068+.11*fraction,.025,focusDistance).applyQuaternion(rot)).add(pos)
   c.up.set(0,1,0).applyQuaternion(rot);c.lookAt(pos);c.fov=36
  }
  if(!insert&&m.cinema){
   if(a.roll)c.rotateZ(a.roll)
   // Interpolate in diopters, so the rack lingers briefly on the subject.
   focusDistance/=1-a.rack*.88
  }
  c.updateProjectionMatrix()
  if(beat.reel6){
   filmCamera(c,beat.reel6,ctx.lt,d)
   renderer.render(world,c)
   return
  }
  const pull=m.cinema?.pull, rack=!insert&&(pull==='near'||pull==='far')
  const strength=pull==='off'?0:rack?Math.max(7,m.focus??0):(natural||m.cinema?m.focus??4:0)
  const amount=strength*(insert||rack?1:1-smooth((dist-3)/5))
  if(strength>0&&renderer.extensions.has("EXT_color_buffer_float")){
    this.focus??=new FocusPass()
    this.focus.draw(renderer,world,c,focusDistance,amount)
  }else renderer.render(world,c)
 }
 dispose(){
  this.scene.add(this.kai.root,this.shadow)
  if(this.cast)this.scene.add(this.cast.root)
  this.rooms.forEach(r=>r.piece.dispose());this.rooms.clear()
  this.town?.dispose()
  this.focus?.dispose()
  this.batches.forEach(({batch})=>batch.dispose())
  this.kai.root.removeFromParent();this.kai.dispose()
  this.scene.traverse(o=>{const obj=o as T.Mesh;obj.geometry?.dispose();if(obj.material&&!Array.isArray(obj.material))obj.material.dispose()})
  this.maps.forEach(t=>t.dispose())
 }
}
