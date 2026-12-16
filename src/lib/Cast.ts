import * as T from 'three'
import {dog,walker} from './Town'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type {Motion,stunt} from './motion'

export class Cast{
 root=new T.Group()
 petGroup=new T.Group()
 pet=dog(this.petGroup)
 friend=walker(this.root,4)
 guide=walker(this.root,3)
 items={ball:new T.Group(),parcel:new T.Group(),phone:new T.Group(),water:new T.Group()}
 shade=new T.Mesh(new T.CircleGeometry(.44,32),new T.MeshBasicMaterial({color:0x0b1222,transparent:true,opacity:.32,depthWrite:false}))
 constructor(){
  this.root.add(this.petGroup,this.shade,...Object.values(this.items))
  this.shade.rotation.x=-Math.PI/2
  const {ball,parcel,phone,water}=this.items
  function part(p:T.Group,g:T.BufferGeometry,color:string,x=0,y=0,z=0){
   const obj=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.44}))
   obj.position.set(x,y,z);p.add(obj);return obj
  }
  const box=(p:T.Group,c:string,w:number,h:number,d:number,x=0,y=0,z=0)=>part(p,new RoundedBoxGeometry(w,h,d,3,.018),c,x,y,z)
  part(ball,new T.SphereGeometry(.162,32,20),'#ff7623')
  for(const a of [0,1.57])part(ball,new T.TorusGeometry(.16,.009,8,40),'#442542').rotation.y=a
  part(ball,new T.TorusGeometry(.16,.009,8,40),'#fff4b5').rotation.x=1.57
  box(parcel,'#d32e56',.36,.27,.32);box(parcel,'#ffdb57',.052,.282,.332);box(parcel,'#ffdb57',.373,.283,.05)
  for(const i of [-1,1])part(parcel,new T.TorusGeometry(.049,.012,8,20),'#ffe893',.048*i,.177).rotation.z=i*.4
  box(phone,'#14253a',.19,.332,.044)
  box(phone,'#4be6fb',.163,.285,.009,0,.003,.023)
  for(let j=0;j<3;j++)box(phone,'#fafaff',.106,.014,.01,0,.062-j*.045,.028)
  part(water,new T.CylinderGeometry(.091,.091,.32,32),'#219acc')
  part(water,new T.CylinderGeometry(.093,.093,.13,32),'#fffbdd')
  part(water,new T.CylinderGeometry(.046,.09,.052,32),'#5fdbdb',0,.186)
  part(water,new T.CylinderGeometry(.048,.048,.05,32),'#f67334',0,.23)
 }
 update(m:Motion,arm:T.Object3D,d:number,t:number,pace:number,attention:number,fx:ReturnType<typeof stunt>){
  const side=m.side??-1, buddy=m.partner??'none',isDog=buddy==='dog'
  this.petGroup.visible=isDog
  this.friend.root.visible=buddy==='friend'
  this.guide.root.visible=buddy==='guide'
  this.shade.visible=buddy!=='none'&&m.set!=='human_body'
  if(buddy!=='none'){
   const person=buddy==='friend'?this.friend:this.guide
   const companion=isDog?this.pet(t+7,pace,attention):person.root
   if(!isDog)person.update(t,pace,attention)
   companion.position.set(side*1.12,0,d-.19)
   companion.rotation.y=-side*(1-pace)*(isDog?.87:.47)
   this.shade.position.set(side*1.12,.021,d-.18);this.shade.scale.y=isDog?1.28:.65
  }
  for(const [k,v] of Object.entries(this.items))v.visible=k===m.prop
  if(m.prop&&m.prop!=='none'){
   const obj=this.items[m.prop]
   obj.position.set(0,-.26,0);arm.localToWorld(obj.position)
   obj.position.y+=(m.prop==='phone'?.085:.17)+fx.throwY
   obj.position.x+=.074;obj.position.z+=.08
   obj.rotation.set(fx.spin,.18,0)
  }
 }
}
