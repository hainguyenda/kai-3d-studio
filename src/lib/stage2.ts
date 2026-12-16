import {experimentShot,elapsed,hm} from "./DayExperiment";
import * as T from "three";
import type { FrameCtx, ScenePrefab, CharacterLike } from "./types";
import { applyCameraPreset } from "./scenes/cameraPresets";
import { worlds, type Direction } from "./director";
type Rig = Record<
  "body" | "head" | "armL" | "armR" | "legL" | "legR",
  T.Object3D
>;
export function pose(r: Rig, ctx: FrameCtx) {
  const { body: b, head: h, armL: l, armR: a, legL: x, legR: y } = r,
    t = ctx.lt * (ctx.beat.actionSpeed ?? 1),
    m = ctx.beat.characterAction,
    s = Math.sin(t * 6),
    u = Math.min(1, t * 1.8);
  switch (m) {
    case "walk":
    case "run":
    case "panic_run": {
      const rush = m !== "walk",
        v = Math.sin(t * (rush ? 12 : 6)) * (rush ? 0.88 : 0.46);
      x.rotation.x = v;
      y.rotation.x = -v;
      l.rotation.x = -v;
      a.rotation.x = v;
      b.position.y = Math.abs(v) * 0.13;
      b.rotation.x = rush ? 0.21 : 0.04;
      if (m === "panic_run") {
        a.rotation.z = 2.6 + s * 0.35;
        l.rotation.z = -2.6 + s * 0.35;
        h.rotation.y = s * 0.45;
      }
      break;
    }
    case "trip_fall":
      b.rotation.x = 1.56 * u * u;
      b.position.y = 0.3 * u * u;
      a.rotation.z = 1.7 * u;
      l.rotation.z = -1.7 * u;
      x.rotation.x = u;
      break;
    case "crawl":
    case "swim":
      b.rotation.x = 1.38;
      b.position.y = m === "crawl" ? 0.37 : 0.92 + s * 0.09;
      h.rotation.x = -1;
      l.rotation.x = s * 1.2;
      a.rotation.x = -s * 1.2;
      x.rotation.x = -s * 0.48;
      y.rotation.x = s * 0.48;
      if (m === "swim") {
        a.rotation.z = t * 4;
        l.rotation.z = t * 4 + Math.PI;
      }
      break;
    case "climb":
      l.rotation.x = -2.3 + s * 0.78;
      a.rotation.x = -2.3 - s * 0.78;
      x.rotation.x = -0.6 - s * 0.57;
      y.rotation.x = -0.6 + s * 0.57;
      b.position.y = 0.14 * Math.abs(s);
      break;
    case "sit":
      x.rotation.x = y.rotation.x = -1.5;
      b.position.y = -0.47;
      break;
    case "sleep":
    case "wake_up": {
      const q = m === "sleep" ? 1 : 1 - u;
      b.rotation.x = -1.55 * q;
      b.position.y = 0.34 * q + 0.14 * Math.sin(u * Math.PI);
      h.rotation.z = 0.1 * s * q;
      a.rotation.z = 2.5 * (1 - q);
      l.rotation.z = -a.rotation.z;
      break;
    }
    case "panic_head":
      a.rotation.z = 2.92;
      l.rotation.z = -2.92;
      h.rotation.y = 0.3 * s;
      b.rotation.z = 0.06 * s;
      break;
    case "thinking":
      h.rotation.z = 0.18;
      a.rotation.set(-2.35, 0.48, -0.45);
      break;
    case "laugh":
      h.rotation.x = -0.32 + 0.14 * s;
      b.position.y = 0.12 * Math.abs(s);
      a.rotation.z = 1.1;
      l.rotation.z = -1.1;
      break;
    case "exhausted":
      b.rotation.x = 0.42;
      h.rotation.x = 0.38 + 0.08 * s;
      a.rotation.x = l.rotation.x = -0.45;
      break;
    case "check_watch":
      a.rotation.set(-1.6, 0.62, -0.34);
      h.rotation.set(0.5, 0.23, 0);
      break;
    case "hold_object":
      a.rotation.x = -1.53;
      break;
    case "push_object":
      a.rotation.x = l.rotation.x = -1.77 + 0.16 * s;
      b.rotation.x = 0.32;
      y.rotation.x = 0.44;
      break;
    case "eat_drink":
      a.rotation.set(-1.72 - 0.27 * Math.sin(t * 3), -0.16, -0.08);
      h.rotation.x = -0.18 * Math.sin(t * 3);
      break;
  }
}
export function direct(
  c: T.PerspectiveCamera,
  k: T.Group,
  { beat, lt, lp }: FrameCtx,
) {
  const m = beat.cameraMotion;
  if (!m) return;
  const p = m.duration ? Math.min(1, lt / m.duration) : lp,
    q = m.easing === "linear" ? p : p * p * (3 - 2 * p),
    target = k.position.clone().add(new T.Vector3(0, 1.15, 0)),
    v = c.position.clone().sub(target);
  let z = 1;
  switch (m.type) {
    case "orbit":
      c.position.copy(
        v.applyAxisAngle(new T.Vector3(0, 1, 0), (q - 0.5) * 1.65).add(target),
      );
      c.lookAt(target);
      break;
    case "follow":
      c.position.copy(target).add(new T.Vector3(1.3, 0.48, 4));
      c.lookAt(target);
      break;
    case "pov":
      c.position.copy(target).add(new T.Vector3(0, 0.42, -0.48));
      c.lookAt(target.x, target.y, target.z - 5);
      break;
    case "dive":
      c.position.y += 2.2 * (1 - q);
      c.lookAt(target);
      break;
    case "shake":
      c.rotateZ(Math.sin(lt * 64) * 0.038 * (1 - q));
      break;
    case "punch":
      z = 1 + 0.48 * Math.min(1, lt * 7);
      break;
    default:
      z = m.type === "pull_out" ? 1.36 - 0.36 * q : 1 + 0.35 * q;
  }
  c.zoom =
    m.startZoom !== undefined || m.endZoom !== undefined
      ? T.MathUtils.lerp(m.startZoom ?? 1, m.endZoom ?? 1, q)
      : z;
}
function shape(g: T.Object3D) {
  return (
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    kind = "box",
  ) => {
    const geo =
      kind === "ball"
        ? new T.SphereGeometry(0.5, 32, 24)
        : kind === "tube"
          ? new T.CylinderGeometry(0.5, 0.5, 1, 40)
          : kind === "cone"
            ? new T.ConeGeometry(0.5, 1, 24)
            : new T.BoxGeometry();
    const o = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ color, roughness: 0.62 }),
    );
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    g.add(o);
    return o;
  };
}
function clear(g: T.Group) {
  g.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      o.material.map?.dispose();
      o.material.dispose();
    }
  });
  g.clear();
  g.removeFromParent();
}
export class Gear {
  group = new T.Group();
  last?: Direction["prop"];
  update(r: Rig, id?: Direction["prop"]) {
    const g = this.group;
    if (
      id &&
      g.parent !== (id === "backpack" || id === "oxygen" ? r.body : r.armR)
    )
      (id === "backpack" || id === "oxygen" ? r.body : r.armR).add(g);
    if (this.last === id) return;
    this.last = id;
    g.children.slice().forEach((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
        g.remove(o);
      }
    });
    if (!id) return;
    g.position.set(0, -0.53, 0.06);
    g.rotation.set(0, 0, 0);
    const add = shape(g),
      red = 0xff563c,
      ink = 0x193151,
      ice = 0xb2fafa;
    switch (id) {
      case "phone":
        add(ink, 0, 0, 0, 0.18, 0.31, 0.04);
        add(ice, 0, 0, 0.024, 0.15, 0.26, 0.01);
        break;
      case "watch":
        g.position.y = -0.42;
        add(ink, 0, 0, 0, 0.19, 0.1, 0.19, "tube");
        add(ice, 0.1, 0, 0, 0.04, 0.13, 0.13, "ball");
        break;
      case "backpack":
      case "oxygen":
        g.position.set(0, 0.79, -0.28);
        add(
          id === "oxygen" ? ice : red,
          0,
          0,
          0,
          0.48,
          0.63,
          0.32,
          id === "oxygen" ? "tube" : "box",
        );
        add(ink, 0, -0.1, -0.17, 0.39, 0.2, 0.06);
        break;
      case "ball":
        add(red, 0, 0, 0.12, 0.42, 0.42, 0.42, "ball");
        break;
      case "cup":
      case "noodles":
        g.rotation.x = 1.57;
        add(0xffedd6, 0, 0.12, 0, 0.23, 0.28, 0.23, "tube");
        add(
          id === "cup" ? ice : 0xefaa33,
          0,
          0.26,
          0,
          0.21,
          0.01,
          0.21,
          "tube",
        );
        add(0xffffff, 0, 0.25, 0, 0.245, 0.02, 0.245, "tube");
        add(0xb7392b, 0, 0.065, 0, 0.234, 0.012, 0.234, "tube");
        add(red, 0, 0.13, 0, 0.235, 0.08, 0.235, "tube");
        break;
      case "umbrella":
        g.rotation.x = 1.57;
        add(ink, 0, 0.5, 0, 0.035, 1.4, 0.035, "tube");
        add(red, 0, 1.2, 0, 2, 0.55, 2, "cone");
        break;
      case "telescope":
        add(ink, 0, 0, 0, 0.19, 0.75, 0.19, "tube");
        add(ice, 0, -0.38, 0, 0.21, 0.05, 0.21, "tube");
        break;
      case "thermometer":
        add(0xffffff, 0, 0, 0, 0.09, 0.55, 0.09, "tube");
        add(red, 0, -0.25, 0, 0.15, 0.15, 0.15, "ball");
        add(red, 0, 0, 0.05, 0.025, 0.39, 0.025);
        break;
    }
  }
  dispose() {
    clear(this.group);
  }
}
type World = keyof typeof worlds;
export class SetPiece implements ScenePrefab {
  root = new T.Group();
  movers: T.Object3D[] = [];
  private shadow!: T.Mesh;
  private clock?: T.CanvasTexture;
  private clockValue="";
  private bedsideLight?: T.PointLight;
  constructor(public id: World) {}
  build() {
    const g = this.root,
      A = shape(g),
      ink = 0x192b46,
      cream = 0xffebc2,
      red = 0xf35a48,
      cyan = 0x5fe4ed,
      white = 0xf5fbff;
    const light = new T.DirectionalLight(0xffecd6, 2.1);
    light.position.set(3, 6, 5);
    g.add(light, new T.HemisphereLight(0xf4fbff, 0xb4a6be, 1.6));
    const rim = new T.DirectionalLight(0xb7e8ff, 2.25);
    rim.position.set(-3, 3, -3);
    g.add(rim);
    const shadowCanvas = document.createElement("canvas");
    shadowCanvas.width = shadowCanvas.height = 128;
    const brush = shadowCanvas.getContext("2d")!;
    const gradient = brush.createRadialGradient(64,64,0,64,64,64);
    gradient.addColorStop(0,"rgba(0,0,0,.72)");
    gradient.addColorStop(1,"rgba(0,0,0,0)");
    brush.fillStyle = gradient;
    brush.fillRect(0,0,128,128);
    this.shadow = new T.Mesh(new T.PlaneGeometry(1.65,.93),
      new T.MeshBasicMaterial({map:new T.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false}));
    this.shadow.rotation.x=-Math.PI/2;
    g.add(this.shadow);
    function sign(
      text: string,
      x: number,
      y: number,
      z: number,
      w: number,
      bg: string,
    ) {
      const c = document.createElement("canvas");
      c.width = 1024;
      c.height = 256;
      const a = c.getContext("2d")!;
      a.scale(2,2);
      a.fillStyle = bg;
      a.fillRect(0, 0, 512, 128);
      a.fillStyle = "white";
      a.font = "bold 76px sans-serif";
      a.textAlign = "center";
      a.fillText(text, 256, 90, 490);
      const map = new T.CanvasTexture(c);
      map.colorSpace = T.SRGBColorSpace;
      const o = new T.Mesh(
        new T.PlaneGeometry(w, w / 4),
        new T.MeshBasicMaterial({ map }),
      );
      o.position.set(x, y, z);
      g.add(o);
      return map;
    }
    if (this.id !== "human_body") {
      const floor=A(
        this.id === "dinosaur_world"
          ? 0x5e9a65
          : this.id === "japanese_home"
            ? 0xc7a977
            : ink,
        0,
        -0.11,
        0,
        45,
        0.2,
        45,
      );
      floor.material.roughness = .98;
    }
    switch (this.id) {
      case "japanese_home":
        A(cream, 0, 2, -3, 15, 5, 0.2);
        for (let i = -6; i <= 6; i++)
          A(0x784d39, i * 0.72, 2, -2.87, 0.055, 4, 0.04);
        for (let i = 0; i < 8; i++)
          A(0x784d39, 0, i * 0.48, -2.86, 12, 0.04, 0.04);
        A(0x9ed1de, -1.9, 0.22, -1.3, 2.2, 0.38, 1.8);
        A(white, -2.48, 0.48, -1.3, 0.83, 0.22, 1.35, "ball");
        A(0x824733, 1.75, 0.39, -1.6, 1, 0.78, 0.8);
        A(red, 1.75, 1.06, -1.6, 0.56, 0.56, 0.23, "ball");
        this.bedsideLight = new T.PointLight(0xffbd75,0,4);
        this.bedsideLight.position.set(1.88,1.94,-.76);
        g.add(this.bedsideLight);
        this.clock=sign("06:00", 1.75, 1.07, -1.46, 0.55, "#293958");
        break;
      case "shibuya_crossing":
      case "future_city": {
        const future = this.id === "future_city";
        for (let i = -5; i <= 5; i++) {
          const h = 5 + ((i * i + 5) % 7),
            x = i * 2.65;
          A(0x284261, x, h / 2, -8, 2.55, h, 3);
          for (let j = 0; j < h; j++)
            A(future ? cyan : cream, x, 0.6 + j, -6.48, 2, 0.25, 0.04);
          if (!future)
            A(white, i * 0.65, 0.005, 0, 0.34, 0.01, 6).rotation.y = 0.28;
          else
            this.movers.push(
              A(
                i % 2 ? red : cyan,
                x,
                2.7 + i * 0.23,
                -4,
                1.6,
                0.32,
                0.58,
                "ball",
              ),
            );
        }
        sign(future ? "東京 2126" : "渋谷駅", 0, 2.8, -6.32, 4, "#035980");
        sign("カイ研究所", -3, 4, -6.3, 2.7, "#cc3344");
        break;
      }
      case "science_lab":
      case "konbini": {
        const lab = this.id === "science_lab";
        A(0x375676, 0, 2, -3.2, 14, 5, 0.2);
        const profile = [[0,0],[.093,0],[.109,.018],[.109,.31],[.103,.345],[.055,.383],[.045,.402],[.045,.44],[0,.44]];
        const bottle = new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),32);
        const uv = bottle.getAttribute("uv");
        const positions = bottle.getAttribute("position");
        for(let i=0;i<uv.count;i++) uv.setY(i,positions.getY(i)/.44);
        const labels = [red, cyan, cream].map((color,index)=>{
          const canvas = document.createElement("canvas");
          canvas.width=256;canvas.height=256;
          const ctx=canvas.getContext("2d")!;
          ctx.fillStyle=new T.Color(color).getStyle();
          ctx.fillRect(0,0,256,256);
          ctx.fillStyle=index===2?"#bc5932":"#fff7e3";
          for(const row of [89,189])ctx.fillRect(0,row,256,5);
          for(const x of [0,64,128,192]){
            ctx.beginPath();ctx.arc(x,141,20,0,Math.PI*2);ctx.fill();
          }
          const map=new T.CanvasTexture(canvas);
          map.colorSpace=T.SRGBColorSpace;
          map.anisotropy=4;
          return new T.MeshStandardMaterial({map,roughness:.4});
        });
        for (let i = -3; i <= 3; i++) {
          if (i === 0) continue;
          for (let j = 0; j < (lab ? 1 : 4); j++) {
            const y = .78+j*.56;
            A(white,1.57*i,y,-2,1.56,.09,.8);
            A(0x516685,1.57*i,y-.026,-1.598,1.56,.018,.009);
            for(let k=-2;k<=2;k++){
              const x=i*1.57+k*.28;
              const index=(k+2+j)%3;
              if(lab){
                A([red,cyan,cream][index],x,y+.23,-2,.22,.36,.22,"ball");
                A(white,x,y+.43,-2,.1,.15,.1,"tube");
              }else{
                const product=new T.Mesh(bottle,labels[index]);
                product.position.set(x,y+.045,-2);
                g.add(product);
                A(white,x,y+.49,-2,.114,.067,.114,"tube");
              }
            }
          }
        }
        sign(
          lab ? "実験室" : "カイマート",
          0,
          3,
          -2.8,
          4,
          lab ? "#16779b" : "#168755",
        );
        break;
      }
      case "shinkansen":
        A(white, 0, 1.5, -3, 32, 3, 2);
        A(0x1259bb, 0, 0.82, -1.98, 32, 0.2, 0.06);
        for (let i = -9; i <= 9; i++)
          this.movers.push(A(ink, i, 1.78, -1.97, 0.77, 0.93, 0.06));
        A(0xffce3c, 0, 0, -1.32, 32, 0.015, 0.28);
        sign("東京 → 新大阪", 0, 2.66, -1.9, 3, "#155a99");
        break;
      case "human_body":
        for (let i = 0; i < 24; i++) {
          const q = (i * Math.PI) / 12;
          A(
            0x9c293e,
            3.5 * Math.cos(q),
            1 + 3.5 * Math.sin(q),
            -6,
            1.6,
            1.6,
            28,
            "tube",
          ).rotation.x = Math.PI / 2;
        }
        for (let i = 0; i < 36; i++) {
          const q = i * 2.4;
          this.movers.push(
            A(
              0xef3045,
              2.3 * Math.cos(q),
              1 + 2.3 * Math.sin(q),
              -i,
              0.76,
              0.2,
              0.76,
              "ball",
            ),
          );
        }
        break;
      case "dinosaur_world":
        for (let i = -5; i < 6; i++) {
          A(0x47826a, i * 2, 2, -9, 5, 4 + ((i * i) % 5), 5, "cone");
          A(0x734136, i * 2, 1, -6, 0.24, 2, 0.24, "tube");
          A(0x2a984f, i * 2, 2, -6, 2, 1.1, 2, "ball");
        }
        for (const side of [-1, 1]) {
          const d = new T.Group();
          g.add(d);
          d.position.set(2.3 * side, 0, -3);
          const B = shape(d),
            green = side === 1 ? 0xe29549 : 0x74ae53;
          B(green, 0, 1, 0, 2.1, 1.15, 1, "ball");
          B(green, -0.85 * side, 1.73, 0, 0.48, 2, 0.5, "tube").rotation.z =
            0.4 * side;
          B(green, -1.28 * side, 2.68, 0, 0.88, 0.57, 0.66, "ball");
          B(ink, -1.36 * side, 2.76, 0.3, 0.09, 0.09, 0.09, "ball");
          B(green, 1.36 * side, 1, 0, 0.66, 2, 0.66, "cone").rotation.z =
            -side * 1.53;
          for (const x of [-0.55, 0.55])
            for (const z of [-0.25, 0.25])
              B(green, x, 0.45, z, 0.31, 0.9, 0.31, "tube");
          this.movers.push(d);
        }
    }
  }
  apply(s: T.Scene) {
    if (!this.root.children.length) this.build();
    s.background = new T.Color(
      this.id === "human_body"
        ? 0x681834
        : this.id === "future_city"
          ? 0x101634
          : 0x92d6fb,
    );
    s.fog = null;
  }
  update(ctx: FrameCtx, ch: CharacterLike, c: T.PerspectiveCamera) {
    const { beat, t, lp } = ctx;
    const shot=experimentShot(beat.id);
    if(this.clock){
      if (this.bedsideLight) this.bedsideLight.intensity = shot===15 ? 2.8 : 0;
      const val = shot===15 ? (lp < .38 ? "18:00" : "02:00")
        : shot===3||shot===5||shot===17 ? hm((1080+elapsed(shot,lp))%1440) : "06:00";
      if(val!==this.clockValue){
        const face=this.clock.image.getContext("2d");
        face.fillStyle="#122138";face.fillRect(0,0,512,128);
        face.fillStyle=shot===15 && lp>=.38 ? "#ffd377" : "#bcfaff";face.font="bold 114px monospace";face.textAlign="center";
        face.fillText(val,256,104);
        this.clock.needsUpdate=true;this.clockValue=val;
      }
      this.shadow.visible=shot!==3;
    }
    this.animateBackground(t);
    this.placeActor(ctx,ch,c);
  }
  animateBackground(t:number, independent=false){
    if(independent)this.shadow.visible=false;
    this.movers.forEach((o, i) => {
      if (this.id === "human_body") {
        o.position.z = ((i * 5.4 + t * 1.7) % 19) - 16;
        o.rotation.x = t + i;
      } else if (this.id === "dinosaur_world")
        o.rotation.y = Math.sin(t + i) * 0.23;
      else
        o.position.x =
          ((i * (this.id === "shinkansen" ? 1 : 2.65) + t * 3) % 19) - 9.5;
    });
  }
  private placeActor(ctx: FrameCtx, ch: CharacterLike, c: T.PerspectiveCamera) {
    const {beat,lp,t}=ctx;
    const shot=experimentShot(beat.id);
    ch.root.position.set(0, 0, 0);
    ch.root.rotation.set(0, 0, 0);
    ch.root.scale.setScalar(1);
    if (
      ["run", "walk", "panic_run", "crawl", "swim"].includes(
        beat.characterAction,
      )
    ) {
      ch.root.position.x = (lp - 0.5) * 2;
      ch.root.rotation.y = 1.1;
    }
    if (beat.characterAction === "climb") ch.root.position.y = lp * 1.5;
    if (shot === 15 && this.id === "japanese_home") {
      ch.root.position.set(.87, 0, -1.6);
      const rig = ch as unknown as Rig;
      const reach = T.MathUtils.smootherstep(lp,.09,.31) - T.MathUtils.smootherstep(lp,.5,.77);
      const tap = Math.exp(-Math.pow((lp-.38)/.045,2));
      rig.armR.rotation.set(0,0,.12+1.88*reach-.15*tap);
      rig.head.rotation.set(.12+.23*reach,.46*reach,.04);
    }
    this.shadow.position.set(ch.root.position.x,.02,ch.root.position.z);
    this.shadow.visible = shot!==3 && this.id !== "human_body" && ch.root.position.y===0;
    applyCameraPreset(c, beat.cameraPreset, ch.root.position, lp);
  }
  dispose() {
    clear(this.root);
  }
}
export function sets() {
  return Object.fromEntries(
    (Object.keys(worlds) as World[]).map((k) => [k, new SetPiece(k)]),
  ) as unknown as Record<World, ScenePrefab>;
}
