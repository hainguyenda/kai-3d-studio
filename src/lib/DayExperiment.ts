import * as T from "three";
import type {Beat, Episode, FrameCtx} from "./types";

// Keep the narration and beat ID so older .kai files retain their recorded voice.
export function bedroomEpisode(ep: Episode): Episode {
  const beats = ep.beats.map((beat): Beat => {
    if (beat.scene !== "japanese_street" || beat.env?.timeOfDay !== "night") return beat;
    if (beat.id === "day12_24" && beat.env.nightBackdrop === undefined) {
      return {...beat, env: {...beat.env, nightBackdrop: false}};
    }
    if (beat.id !== "day12_15" && beat.id !== "kai12v3_15") return beat;
    return {...beat, scene: "japanese_home", characterAction: "idle", cameraPreset: "front_medium",
      cameraMotion: undefined, env: {timeOfDay: "night"}};
  });
  return {...ep, beats};
}

export function experimentShot(id:string) {
  if (id === "day12_15") return 15;
  return /^kai12v3_\d{2}$/.test(id) ? Number(id.slice(-2)) : 0;
}

export function elapsed(shot:number,q:number) {
  if(shot===3)return Math.round(360*q);
  if(shot===4)return 360+Math.round(120*q);
  if(shot===16)return 360;
  return 480;
}
export const hm=(minutes:number)=>String(Math.floor(minutes/60)).padStart(2,"0")+":"+String(minutes%60).padStart(2,"0");

export function positionShot(ctx:FrameCtx,kai:T.Group,c:T.PerspectiveCamera,portrait:boolean,gear:T.Group){
  const {beat,lp:q}=ctx;
  const s=experimentShot(beat.id);
  if(!s)return;
  const slide=q*q*(3-2*q);
  const aim=(x:number,y:number,z:number,h:number,offset:number)=>{
    c.position.set(x,y,z);
    c.lookAt(kai.position.x+(portrait?0:offset),h,kai.position.z);
  };
  const street=beat.scene==="japanese_street";
  if(s===15 && beat.scene==="japanese_home"){
    c.fov=36;
    c.position.set(.1+.42*slide,1.6,3.28-.68*slide);
    c.lookAt(portrait?1.16:.38,1.21,-1.56);
  }else if(s===3 && beat.scene==="japanese_home"){
    kai.visible=false;
    c.fov=36;
    c.position.set(1.15+.3*q,1.29,-.06-.25*q);
    c.lookAt(portrait?1.75:1.59,1.03,-1.48);
  }else if((s===4||s===16)&&street){
    kai.visible=false;
    c.position.set(.2,1.5,-q*3);c.lookAt(0,3,-19);
  }else if(beat.scene==="earth_globe"){
    c.position.set(0,.5,s===31?8.8-.6*q:13-1.4*slide);
    c.lookAt(portrait?0:-2.2,0,0);
  }else if(beat.scene==="earth_cutaway"){
    c.zoom=.91+.07*slide;

  }else if(beat.scene==="earth_moon_space"){
    c.zoom=1+.14*slide;
  }else if(beat.scene==="arctic_pole"){
    c.position.set(1.1,2.1,7.3-.8*slide);
    c.lookAt(-1.3,1.48,1.6);
  }else if(beat.scene==="stage_studio"){
    c.zoom=1+.04*slide;
  }else if(s===8||s===13||s===37){
    const x=kai.position.x;
    aim(x+2.5-slide,1.45,4.9-slide,1.19,-.82);
  }else if(s===1||s===14||s===53){
    aim(.5-q*.38,1.65,3.35-q*.9,1.39,-.57);
  }else if(s===5||s===17){
    aim(.45,1.7,4.2-1.35*Math.min(1,q*2),1.39,-.46);
  }else{
    const close=[12,19,21,28,35,40,43,55,56].includes(s);
    const wide=[10,34,36,47].includes(s);
    const z=close?3.14:wide?5.3:4.1;
    const x=(s%2?1:-1)*(.85-.58*slide);
    aim(x,close?1.65:1.49,z-.36*slide+kai.position.z,close?1.5:wide?1.24:1.35,wide?-1.02:close?-.43:-.66);
  }
  if(beat.prop==="phone")gear.rotation.x=1.4;
  if(beat.prop==="ball"){
    const p=Math.max(0,Math.min(1,(q-.28)/.38));
    gear.position.z=.12+(s===36?2.32*p*(1-p):0);
  }
}

export function drawExperiment(g:CanvasRenderingContext2D,ctx:FrameCtx,w:number,h:number){
  const {beat,lp:q}=ctx;
  const s=experimentShot(beat.id);
  g.save();
  g.scale(w/960,h/540);
  const shade=g.createLinearGradient(0,390,0,540);
  shade.addColorStop(0,"#03081500");shade.addColorStop(1,"#030815d6");
  g.fillStyle=shade;g.fillRect(0,390,960,150);
  const label=(t:string,x:number,y:number,size:number,col="#fff",max=365)=>{
    g.font='900 '+size+'px "Noto Sans JP","Yu Gothic","Noto Sans CJK JP",sans-serif';
    g.lineJoin="round";g.lineWidth=size*.145;g.strokeStyle="#061022";
    g.strokeText(t,x,y,max);g.fillStyle=col;g.fillText(t,x,y,max);
  };
  if([3,4,16].includes(s)){
    const m=elapsed(s,q);
    g.fillStyle="#061422dc";g.beginPath();g.roundRect(26,26,294,101,12);g.fill();
    label("日没から  "+hm(m),42,65,25);
    label("アラームまで  "+hm(480-m),42,104,22,"#ffd375");
  }else if(beat.caption){
    const lines=beat.caption.split("|");
    const tight=[20,31,39,41,44,50,51,52].includes(s);
    const top=tight?61:147;
    const size=tight?31:41;
    label(lines[0],36,top,size);
    if(lines[1])label(lines[1],36,top+size*1.48,size+8,"#ffbf56");
  }
  if(s===47){
    g.save();
    g.beginPath();g.roundRect(35,233,300,139,12);g.clip();
    g.fillStyle="#241e24";g.fillRect(35,233,300,139);
    const bands=["#824e3a","#e8bc85","#a06542","#ffc990","#693b32"];
    for(let j=0;j<19;j++){
      g.beginPath();
      for(let x=35;x<=338;x+=3)g.lineTo(x,218+j*8+8*Math.sin(x*.024)+4*Math.sin(x*.049+j*.17));
      g.lineTo(338,380);g.lineTo(35,380);g.closePath();g.fillStyle=bands[j%5];g.fill();
    }
    const scan=236+q*128;
    g.fillStyle="#fff";g.fillRect(35,scan,300,3);
    g.restore();
  }
  if([11,12,55,15,17,24,30,32,36,43].includes(s)){
    let str="";
    const k=Math.min(1,q*1.45);
    switch(s){
      case 11:str="お湯を注ぐ  0:00";break;
      case 12:str=hm(Math.round(90*k))+" / 03:00";break;
      case 55:str=hm(90+Math.round(90*k))+" / 03:00";break;
      case 15:str=q<.38?"日没  18:00":"アラーム  02:00";break;
      case 17:str="日の出 ＋02:00";break;
      case 24:str=hm(Math.round(1440*k))+" / 24:00";break;
      case 30:str="365 / 約730日";break;
      case 32:str="40,000 km ÷ 12 h";break;
      case 36:str="列車と同じ速さ";break;
      case 43:str=(60-.6*k).toFixed(1)+" kg";break;

    }
    g.fillStyle="#09182cec";g.beginPath();g.roundRect(36,248,279,76,12);g.fill();
    label(str,53,294,26,"#b1f2ff",244);
    g.fillStyle="#58d3dd";g.fillRect(48,312,252*k,4);
  }
  if(s===26||s===6){
    g.strokeStyle="#a4d7ec";g.lineWidth=2;
    g.beginPath();g.ellipse(199,330,137,52,0,0,Math.PI*2);g.stroke();
    g.fillStyle="#ffb34b";g.beginPath();g.arc(199,330,26,0,2*Math.PI);g.fill();
    g.fillStyle="#54ddef";g.beginPath();g.arc(199+137*Math.cos(q*6.283),330-52*Math.sin(q*6.283),11,0,Math.PI*2);g.fill();
  }
  g.restore();
}
