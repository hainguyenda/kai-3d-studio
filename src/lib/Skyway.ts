import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {CharacterPrefab2} from './scenes/CharacterPrefab2'
import {moonGlobeTexture} from './scenes/NewScenes'
import {earthAssets} from './earthAssets'
import {lens,performanceAt,smooth,clamp} from './motion'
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
export class Skyway{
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
  box(this.elbows[0],[0,-.155,.066],[.16,.129,.058],'#132136')
  box(this.elbows[0],[0,-.155,.098],[.113,.078,.013],'#74fff9')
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
  const moonTex=moonGlobeTexture();this.maps.push(moonTex)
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
  const count=53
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
  const {weight:w,pose,d}=performanceAt(m,q,duration)
  const {body,head,legs,arms}=this.kai.joints
  const walk=w('walk'),run=w('run'),moving=walk+run,watch=w('watch'),look=w('look'),tired=w('tired'),shock=w('startle'),down=w('kneel'),cheer=w('cheer'),brace=w('brace')
  const phase=d/1.12,beatWave=sin(phase*PI*2),breath=sin(t*3)
  const dip=.047*moving+.038*beatWave**2*moving+.15*brace+.085*tired+.36*down+.02*watch
  this.kai.root.position.set(0,0,d)
  body.position.set(.021*beatWave*moving,.019-dip+.005*breath,0)
  const pitch=.095*run+.12*tired+.12*down-.082*shock+.12*brace
  body.rotation.set(pitch,0,0)
  head.rotation.set(-.39*look+.39*watch+.3*tired+.36*down-.15*shock+.032*breath,.28*watch+.09*sin(t*1.2),beatWave*moving*.038-.16*shock)
  this.bag.rotation.x=.08+.09*moving*cos(4*PI*phase)
  // Solve hips and knees from foot targets. During support the foot stays fixed in world space.
  for(let i=0;i<2;i++){
   const s=i?1:-1,u=(phase+i*.5)%1+(phase+i*.5<0?1:0),swing=clamp((u-.5)*2)
   const lift=sin(PI*swing)*(.135*walk+.27*run)
   const z=(.28-1.12*u+1.12*smooth(swing))*moving+.24*down+.08*brace
   const h=.74*cos(pitch)+body.position.y-.1-lift
   const knee=Math.acos(clamp(Math.hypot(z-.74*sin(pitch),h)/.665))
   legs[i].rotation.set(-Math.atan2(z-.74*sin(pitch),h)-knee-pitch,0,0)
   this.knees[i].rotation.x=knee*2
   this.ankles[i].rotation.x=-legs[i].rotation.x-2*knee-pitch+lift*1.3
   const arm=arms[i]
   arm.rotation.set(-s*cos(phase*2*PI)*moving*(.48+.2*run)-.28*brace-.41*down-.25*tired-(i?.12:1.19)*watch-.5*shock,0,s*(.11+.09*moving+1.95*shock+2.5*cheer+.25*brace))
   this.elbows[i].rotation.set(-.16-.35*walk-.91*run-(i?.15:1.08)*watch-.31*shock-.3*down,0,!i?.7*watch:0)
  }
  this.kai.setFace({t,lt:ctx.lt,lp:q,emotion:pose==='startle'?'shocked':pose==='kneel'?'dizzy':pose==='tired'?'sweating':pose==='cheer'?'excited':beat.emotion||'neutral',voiceLevel:voice,speaking:!!beat.ja_narration&&q<.96})
  this.shadow.position.set(.1,.006,d-.07)
  this.globe.rotation.y=4.3+.008*t
  this.moon.rotation.y=.9+t*.002
  const origin=Math.floor(d/4)*4
  this.globe.position.z=-242+d
  this.moon.position.z=253+d
  this.starfield.position.z=d
  this.panels.forEach((p,i)=>{
    const z=(i-9)*4+origin,far=Math.max(0,z-d-22)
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
  const c=this.cam,a=lens(m.camera,q),dist=a.radius*(portrait?1.36:1)
  c.position.set(sin(a.angle)*dist,a.height,d+cos(a.angle)*dist)
  c.lookAt(cos(a.angle)*a.pan,a.aim,d-sin(a.angle)*a.pan)
  c.aspect=portrait?9/16:16/9;c.fov=a.fov*(portrait?1.15:1);c.updateProjectionMatrix()
  renderer.render(this.scene,c)
 }
 dispose(){
  this.batches.forEach(({batch})=>batch.dispose())
  this.kai.root.removeFromParent();this.kai.dispose()
  this.scene.traverse(o=>{const obj=o as T.Mesh;obj.geometry?.dispose();if(obj.material&&!Array.isArray(obj.material))obj.material.dispose()})
  this.maps.forEach(t=>t.dispose())
 }
}
