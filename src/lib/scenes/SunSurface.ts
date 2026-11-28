import * as THREE from "three";
import type { CharacterLike, FrameCtx, ScenePrefab, SceneLabel } from "../types";
import { clamp, easeInOut, lerp, rng } from "../math";
import { createEarthTexture } from "../textures";
import { earthAssets } from "../earthAssets";
import { applyCameraPreset } from "./cameraPresets";
import { canvasTex, starField } from "./NewScenes";

/*
  sun_surface – MẶT TRỜI cận cảnh (bề mặt sôi sục, tai lửa, quầng sáng) + so sánh với LÕI TRÁI ĐẤT.
  - sun_kai / sun_low / sun_flare : Kai (đồ vũ trụ) lơ lửng ngay trên bề mặt Mặt Trời, tai lửa uốn cong phía sau
  - sun_wide                      : cả quả cầu Mặt Trời giữa vũ trụ
  - sun_compare                   : Mặt Trời + Trái Đất bị cắt 1/4 lộ lõi phát sáng, nhãn nhiệt độ hai bên, chấm "nhiệt" nối hai bên
                                    (khung ngang: Trái Đất bên phải · khung dọc 9:16: Trái Đất bên dưới)
  - sun_core                      : cận lõi Trái Đất bị cắt (cùng bố cục với sun_compare)
  Tuỳ chọn beat.sun: xem SunOptions. Mọi chuyển động chỉ phụ thuộc thời gian → xuất MP4 ổn định.
  Kích thước KHÔNG đúng tỉ lệ (trừ khi trueScale: Trái Đất = 1/109 Mặt Trời).
*/

export interface SunOptions {
  /** nhãn trên Mặt Trời. Mặc định "太陽の表面 約5500℃"; "" = ẩn */
  sunLabel?: string;
  /** nhãn ở lõi Trái Đất (sun_compare / sun_core). Mặc định "地球の中心 約5000〜6000℃"; "" = ẩn */
  coreLabel?: string;
  /** nhãn giữa hai bên (sun_compare). Mặc định "ほぼ同じ！"; "" = ẩn */
  linkLabel?: string;
  /** nhãn chữ trên đầu Kai */
  label?: string;
  /** false = ẩn mọi nhãn mặc định (vẫn hiện label nếu có) */
  showNames?: boolean;
  /** true = số nhiệt độ trên nhãn đếm từ 0 lên trong beat */
  countUp?: boolean;
  /** Trái Đất đúng tỉ lệ (nhỏ bằng 1/109 Mặt Trời) */
  trueScale?: boolean;
  /** hiện Trái Đất cả ở các góc máy khác (sun_wide) */
  earth?: boolean;
  /** Kai mặc đồ vũ trụ (mặc định true) */
  suit?: boolean;
  /** false = ẩn Kai */
  kai?: boolean;
  /** độ sôi của bề mặt / tai lửa 0..2 (mặc định 1) */
  activity?: number;
}

type D = { dispose(): void };
const R = 60;                                   // bán kính Mặt Trời (đơn vị cảnh, không đúng tỉ lệ)
const GAP = 3.5;                                // khoảng từ chân Kai xuống bề mặt
const S = new THREE.Vector3(0, -R - GAP, 0);    // tâm Mặt Trời
const EARTH_R = 22;                             // bán kính Trái Đất khi so sánh (phóng to)
const LAYERS = { crust: 0.972, mantle: 0.546, innerCore: 0.192 };
const lbl = (p: THREE.Vector3, text: string): SceneLabel => ({ pos: p.clone(), text });

const NOISE = /* glsl */ `
vec3 hash3(vec3 p){ p = vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453123); }
float hash1(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash1(i), hash1(i+vec3(1,0,0)), f.x), mix(hash1(i+vec3(0,1,0)), hash1(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash1(i+vec3(0,0,1)), hash1(i+vec3(1,0,1)), f.x), mix(hash1(i+vec3(0,1,1)), hash1(i+vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int k = 0; k < 4; k++) { s += a*vnoise(p); p *= 2.03; a *= 0.5; } return s; }
float worley(vec3 p, float t){
  vec3 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z)); vec3 o = hash3(i + g);
    o = 0.5 + 0.45*sin(t + 6.2831*o);
    vec3 r = g + o - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return sqrt(d2) - sqrt(d1);
}`;

/** bề mặt Mặt Trời: hạt đối lưu (granulation) sôi theo thời gian, vết đen, tối dần ở rìa */
function sunMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAct: { value: 1 }, uBright: { value: 1 }, uDetail: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){ vP = position; vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uAct; uniform float uBright; uniform float uDetail;
      varying vec3 vP; varying vec3 vN; varying vec3 vV;
      ${NOISE}
      void main(){
        vec3 p = normalize(vP);
        float t = uTime*0.55*uAct;
        float g1 = worley(p*38.0, t);
        float g2 = worley(p*96.0 + 3.0, t*1.4);
        float cell = smoothstep(0.0, 0.32, g1)*0.78 + smoothstep(0.0, 0.28, g2)*0.22;
        float big = fbm(p*4.0 + vec3(0.0, uTime*0.015, 0.0));
        float heat = mix(0.62 + 0.45*big, cell*(0.72 + 0.55*big), uDetail);
        float spot = smoothstep(0.66, 0.74, fbm(p*2.4 + 11.0));
        float pen = smoothstep(0.60, 0.68, fbm(p*2.4 + 11.0));
        vec3 c1 = vec3(0.45,0.06,0.0), c2 = vec3(1.0,0.38,0.03), c3 = vec3(1.0,0.78,0.32), c4 = vec3(1.0,0.97,0.86);
        vec3 col = mix(c1, c2, smoothstep(0.0, 0.42, heat));
        col = mix(col, c3, smoothstep(0.38, 0.8, heat));
        col = mix(col, c4, smoothstep(0.86, 1.15, heat));
        col = mix(col, col*vec3(0.75,0.5,0.35), pen*0.6);
        col = mix(col, vec3(0.22,0.04,0.0), spot*0.75);
        float mu = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
        col *= 0.52 + 0.48*pow(mu, 0.45);
        col += vec3(1.0, 0.32, 0.0)*pow(1.0 - mu, 3.0)*0.45;
        gl_FragColor = vec4(col*uBright, 1.0);
      }`,
  });
}

/** tai lửa: ống phát sáng chảy dọc vòng cung, cộng sáng */
function flareMaterial(op: number, edge: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOp: { value: op }, uSeed: { value: 0 }, uEdge: { value: edge } },
    vertexShader: "varying vec2 vUv; varying float vF; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.0); vF = abs(dot(normalize(normalMatrix*normal), normalize(-mv.xyz))); gl_Position = projectionMatrix*mv; }",
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uOp; uniform float uSeed; uniform float uEdge; varying vec2 vUv; varying float vF;
      void main(){
        float n = 0.5 + 0.5*sin(vUv.x*46.0 - uTime*2.6 + uSeed) * sin(vUv.x*17.0 + uTime*1.3 + vUv.y*6.2831);
        float a = (0.45 + 0.55*n) * uOp * pow(vF, uEdge) * smoothstep(0.0, 0.07, vUv.x) * smoothstep(1.0, 0.93, vUv.x);
        gl_FragColor = vec4(vec3(1.0,0.36,0.05)*a*1.7 + vec3(1.0,0.78,0.35)*a*n*0.7, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
}

const dirOf = (lon: number, lat: number) => new THREE.Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));

/** ảnh mặt cắt Trái Đất: vỏ → manti → lõi ngoài → lõi trong (sáng, nóng) */
function coreSectionTexture(): THREE.CanvasTexture {
  const size = 1024, m = size / 2;
  return canvasTex(size, size, g => {
    const ring = (f: number, fi: number, a: string, b: string) => {
      const gr = g.createRadialGradient(m, m, fi * m, m, m, f * m); gr.addColorStop(0, a); gr.addColorStop(1, b);
      g.fillStyle = gr; g.beginPath(); g.arc(m, m, f * m, 0, Math.PI * 2); g.fill();
    };
    ring(1, LAYERS.crust, "#8a5a3c", "#6e4630");
    ring(LAYERS.crust, LAYERS.mantle, "#e0542a", "#b8361d");
    ring(LAYERS.mantle, LAYERS.innerCore, "#ffd04a", "#ff8a1c");
    ring(LAYERS.innerCore, 0, "#ffffff", "#fff0b0");
    const R0 = rng(9), img = g.getImageData(0, 0, size, size), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = (R0() - 0.5) * 12; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(img, 0, 0);
    g.strokeStyle = "rgba(60,20,10,0.35)"; g.lineWidth = 3;
    for (const f of [LAYERS.crust, LAYERS.mantle, LAYERS.innerCore]) { g.beginPath(); g.arc(m, m, f * m, 0, Math.PI * 2); g.stroke(); }
  });
}

const glowTexture = (stops: [number, string][]) => canvasTex(256, 256, g => {
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([o, c]) => r.addColorStop(o, c)); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
});

export class SunSurface implements ScenePrefab {
  id = "sun_surface" as const;
  root = new THREE.Group();
  private bg = new THREE.Color("#000000");
  private ds: D[] = [];
  private sunMat = sunMaterial();
  private flares: { g: THREE.Group; mats: THREE.ShaderMaterial[]; ph: number }[] = [];
  private corona: THREE.Sprite;
  private embers: THREE.Points;
  private emberBase: Float32Array;
  private earth = new THREE.Group();
  private earthBody: THREE.Mesh;
  private earthMat: THREE.MeshStandardMaterial;
  private planes = [new THREE.Plane(), new THREE.Plane()];
  private localPlanes = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0), new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)];
  private coreGlow: THREE.Sprite;
  private dots = new THREE.Group();
  private dotMat: THREE.MeshBasicMaterial;
  private anchor = new THREE.Vector3();
  private labelList: SceneLabel[] = [];

  constructor() {
    const ds = this.ds;
    const stars = starField(1800, 900, 1200, 83, 2.2); this.root.add(stars); ds.push(stars.geometry, stars.material as THREE.Material);

    // Mặt Trời
    const sunGeo = new THREE.SphereGeometry(R, 192, 128); ds.push(sunGeo, this.sunMat);
    const sun = new THREE.Mesh(sunGeo, this.sunMat); sun.position.copy(S); this.root.add(sun);
    // quầng sáng (corona): sprite sau quả cầu, chỉ lộ phần ngoài đĩa
    const coronaTex = glowTexture([[0, "rgba(255,210,120,1)"], [0.3, "rgba(255,170,70,0.9)"], [0.36, "rgba(255,140,40,0.55)"], [0.55, "rgba(255,100,20,0.18)"], [1, "rgba(255,60,0,0)"]]);
    const coronaMat = new THREE.SpriteMaterial({ map: coronaTex, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, transparent: true });
    this.corona = new THREE.Sprite(coronaMat); this.corona.position.copy(S); this.corona.scale.setScalar(R * 3.4); this.root.add(this.corona);
    ds.push(coronaTex, coronaMat);

    // tai lửa (prominence): vòng cung bám bề mặt. [kinh độ, vĩ độ, độ rộng (rad), độ cao, bán kính ống, hướng (0 = đông–tây, π/2 = bắc–nam)]
    const arcs: [number, number, number, number, number, number][] = [
      [Math.PI, 0.98, 0.3, 19, 0.7, 0],              // sau lưng Kai (phía -z)
      [Math.PI + 0.5, 0.88, 0.22, 13, 0.5, 0.3],
      [Math.PI - 0.55, 0.92, 0.2, 10, 0.45, -0.3],
      [Math.PI - 0.15, 0.74, 0.36, 28, 0.9, 0.1],     // tai lửa lớn ở xa, gần đường chân trời
      [Math.PI / 2, 0.25, 0.3, 30, 1.0, Math.PI / 2], // rìa phải (nhìn từ sun_wide)
      [-Math.PI / 2, -0.35, 0.26, 24, 0.9, Math.PI / 2],
      [-Math.PI / 2, 0.55, 0.16, 15, 0.6, Math.PI / 2],
      [Math.PI / 2, -0.72, 0.2, 18, 0.7, Math.PI / 2],
    ];
    arcs.forEach(([lon, lat, w, h, rad, rot], i) => {
      // vòng cung đặt trong khung toạ độ tại chân giữa: trục y = pháp tuyến bề mặt
      const up = dirOf(lon, lat), lonDir = new THREE.Vector3(Math.cos(lon), 0, -Math.sin(lon)).normalize().applyAxisAngle(up, rot);
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 24; k++) {
        const s = k / 24, a = (s - 0.5) * w, hh = h * Math.sin(Math.PI * s) * (1 + 0.15 * Math.sin(s * 9 + i));
        const d = up.clone().applyAxisAngle(new THREE.Vector3().crossVectors(up, lonDir).normalize(), a);
        pts.push(d.multiplyScalar(R - 0.5 + hh).add(S));
      }
      const base = S.clone().addScaledVector(up, R);
      const curve = new THREE.CatmullRomCurve3(pts.map(p => p.sub(base)));
      const g = new THREE.Group(); g.position.copy(base);
      const mats: THREE.ShaderMaterial[] = [];
      for (const [mul, op, edge] of [[1, 1.1, 0.6], [3, 0.45, 2.2]] as const) {
        const geo = new THREE.TubeGeometry(curve, 96, rad * mul, 12, false), mat = flareMaterial(op, edge);
        mat.uniforms.uSeed.value = i * 1.7; g.add(new THREE.Mesh(geo, mat)); mats.push(mat); ds.push(geo, mat);
      }
      this.root.add(g); this.flares.push({ g, mats, ph: i * 1.31 });
    });

    // tàn lửa bay lên quanh Kai
    const R1 = rng(27), N = 420, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = (R1() - 0.5) * 40; pos[i * 3 + 1] = R1() * 22; pos[i * 3 + 2] = -R1() * 40 + 8; }
    this.emberBase = pos.slice();
    const eGeo = new THREE.BufferGeometry(); eGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const dotTex = glowTexture([[0, "rgba(255,240,200,1)"], [0.4, "rgba(255,150,40,0.8)"], [1, "rgba(255,80,0,0)"]]);
    const eMat = new THREE.PointsMaterial({ map: dotTex, size: 0.35, sizeAttenuation: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: "#ffb060" });
    this.embers = new THREE.Points(eGeo, eMat); this.root.add(this.embers); ds.push(eGeo, eMat, dotTex);

    // Trái Đất bị cắt 1/4 (so sánh): mặt cầu + 2 nửa đĩa mặt cắt
    this.earthMat = new THREE.MeshStandardMaterial({ color: "#2a5d93", roughness: 0.85, clippingPlanes: this.planes, clipIntersection: true, emissive: "#0a1830", emissiveIntensity: 0.6 });
    const eGeoS = new THREE.SphereGeometry(1, 128, 96); ds.push(eGeoS, this.earthMat);
    this.earthBody = new THREE.Mesh(eGeoS, this.earthMat); this.earth.add(this.earthBody);
    const assets = earthAssets();
    assets.onLoad(() => {
      const m = this.earthMat;
      if (assets.day) { m.map = assets.day; m.emissiveMap = assets.day; m.emissive.set("#ffffff"); m.emissiveIntensity = 0.28; m.color.set("#ffffff"); }
      else { const t = createEarthTexture(7); m.map = t.map; m.emissiveMap = t.map; m.emissive.set("#ffffff"); m.emissiveIntensity = 0.28; m.color.set("#ffffff"); ds.push(t.map, t.bump, t.rough); }
      m.needsUpdate = true;
    });
    const secTex = coreSectionTexture(); const secMat = new THREE.MeshBasicMaterial({ map: secTex, toneMapped: false, side: THREE.DoubleSide }); ds.push(secTex, secMat);
    // nửa đĩa trên mặt phẳng z = 0, phần x > 0 (nhìn về +z)
    const secMat2 = secMat.clone(); secMat2.color.set("#d9cfc8"); ds.push(secMat2);   // mặt kia tối hơn chút → thấy rõ góc cắt 3D
    const faceB = new THREE.CircleGeometry(1, 96, -Math.PI / 2, Math.PI); ds.push(faceB);
    this.earth.add(new THREE.Mesh(faceB, secMat2));
    // nửa đĩa trên mặt phẳng x = 0, phần z > 0 (nhìn về +x)
    const faceA = new THREE.CircleGeometry(1, 96, Math.PI / 2, Math.PI); ds.push(faceA);
    const fa = new THREE.Mesh(faceA, secMat); fa.rotation.y = Math.PI / 2; this.earth.add(fa);
    const atmoMat = new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color("#6fb6ff") } },
      vertexShader: "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }",
      fragmentShader: "uniform vec3 color; varying vec3 vN; varying vec3 vV; void main(){ float i = pow(1.0 - clamp(abs(dot(vN, vV)), 0.0, 1.0), 5.0)*0.55; gl_FragColor = vec4(color*i, 1.0); }",
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.FrontSide,
    });
    const atmoGeo = new THREE.SphereGeometry(1.025, 48, 32); ds.push(atmoMat, atmoGeo);
    this.earth.add(new THREE.Mesh(atmoGeo, atmoMat));
    const cgTex = glowTexture([[0, "rgba(255,255,235,1)"], [0.25, "rgba(255,220,120,0.85)"], [0.6, "rgba(255,140,30,0.25)"], [1, "rgba(255,80,0,0)"]]);
    const cgMat = new THREE.SpriteMaterial({ map: cgTex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false, transparent: true });
    this.coreGlow = new THREE.Sprite(cgMat); this.coreGlow.renderOrder = 5; this.earth.add(this.coreGlow); ds.push(cgTex, cgMat);
    this.root.add(this.earth);

    // chấm "nhiệt" chạy từ Mặt Trời sang lõi Trái Đất
    const dGeo = new THREE.SphereGeometry(1, 12, 8);
    this.dotMat = new THREE.MeshBasicMaterial({ color: "#ffd27a", toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    ds.push(dGeo, this.dotMat);
    for (let i = 0; i < 18; i++) this.dots.add(new THREE.Mesh(dGeo, this.dotMat));
    this.root.add(this.dots);

    // ánh sáng: Mặt Trời chiếu từ dưới lên Kai, chiếu ngang lên Trái Đất
    const sunLight = new THREE.PointLight("#ffc890", 3.2, 0, 0); sunLight.position.copy(S);
    const rim = new THREE.DirectionalLight("#ff8a3c", 1.6); rim.position.set(0, -2, -3);
    this.root.add(sunLight, rim, new THREE.AmbientLight("#ff9a5a", 0.35), new THREE.HemisphereLight("#2a2030", "#ff7a2a", 0.6));
  }

  apply(scene: THREE.Scene): void { scene.background = this.bg; scene.fog = null; }

  update(ctx: FrameCtx, character: CharacterLike, camera: THREE.PerspectiveCamera): void {
    const o = (ctx.beat.sun ?? {}) as SunOptions, p = String(ctx.beat.cameraPreset);
    const act = clamp(o.activity ?? 1, 0, 2), t = ctx.t, names = o.showNames !== false;
    const compare = p === "sun_compare" || p === "sun_core";
    this.sunMat.uniforms.uTime.value = t; this.sunMat.uniforms.uAct.value = 0.3 + act * 0.7;
    this.sunMat.uniforms.uBright.value = 1 + Math.sin(t * 1.7) * 0.02;
    this.corona.scale.setScalar(R * (3.4 + Math.sin(t * 0.9) * 0.06));
    this.flares.forEach(f => {
      f.mats.forEach(m => { m.uniforms.uTime.value = t * (0.4 + act * 0.6); });
      f.g.scale.setScalar(1 + Math.sin(t * 0.45 + f.ph) * 0.05 * act);
    });

    // tàn lửa: bay lên, lặp lại (thuần theo thời gian)
    const a = (this.embers.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array, b = this.emberBase;
    for (let i = 0; i < a.length; i += 3) {
      a[i] = b[i] + Math.sin(t * 0.7 + i) * 0.6;
      a[i + 1] = ((b[i + 1] + t * (1.2 + (i % 7) * 0.25) * (0.5 + act * 0.5)) % 22) - GAP;
      a[i + 2] = b[i + 2] + Math.cos(t * 0.5 + i) * 0.4;
    }
    this.embers.geometry.attributes.position.needsUpdate = true;
    this.embers.visible = !compare && p !== "sun_wide";

    // Kai
    const kaiOn = o.kai !== false && !compare && p !== "sun_wide";
    character.root.visible = kaiOn;
    character.setSpacesuit(o.suit !== false);
    character.root.position.set(0, 0.25 + Math.sin(t * 0.9) * 0.12, 0);
    character.root.rotation.set(0, ctx.beat.characterAction === "freefall_float" ? Math.sin(t * 0.3) * 0.4 : 0.15, Math.sin(t * 0.6) * 0.03);

    // bố cục so sánh: khung ngang → Trái Đất bên phải; khung dọc 9:16 → Trái Đất bên dưới (phụ đề nằm ở khe giữa)
    const portrait = camera.aspect < 1;
    const er = o.trueScale ? R / 109 : portrait ? 26 : EARTH_R;
    const off = o.trueScale ? R + 40 : portrait ? 140 : R + 50 + er;
    const E = S.clone().add(portrait ? new THREE.Vector3(0, -off, 0) : new THREE.Vector3(off, 0, 0));
    this.earth.visible = compare || !!o.earth;
    this.earth.position.copy(E); this.earth.scale.setScalar(er);
    const aim = portrait ? S.clone().add(new THREE.Vector3(0, o.trueScale ? -30 : -54, 0)) : S.clone().add(new THREE.Vector3(o.trueScale ? 30 : 49, 6, 0));
    const dist = (portrait ? 215 : 255) * (o.trueScale ? 0.8 : 1);
    const cmpFrom = aim.clone().add(new THREE.Vector3(portrait ? 16 : -12, portrait ? 6 : 12, dist + 16));
    const cmpTo = aim.clone().add(new THREE.Vector3(portrait ? 11 : -8, portrait ? 4 : 9, dist));
    // phần bị cắt quay về phía camera (lệch 23° để thấy rõ hai mặt cắt → góc 3D)
    const toCam = cmpTo.clone().sub(E); toCam.y = 0; toCam.normalize();
    this.earth.rotation.set(0, Math.atan2(toCam.x, toCam.z) - Math.PI / 4 + 0.4, 0);
    this.earth.updateMatrixWorld();
    this.planes.forEach((pl, i) => pl.copy(this.localPlanes[i]).applyMatrix4(this.earthBody.matrixWorld));
    this.coreGlow.scale.setScalar(0.75 + Math.sin(t * 3.2) * 0.06);

    // chấm "nhiệt" chạy từ Mặt Trời → lõi theo đường cong (khung dọc cong sang phải, khung ngang cong lên trên)
    const from = S.clone().add(E.clone().sub(S).normalize().multiplyScalar(R + 2));
    const ctrl = from.clone().lerp(E, 0.5).add(portrait ? new THREE.Vector3(34, 0, 10) : new THREE.Vector3(0, 30, 10));
    const curve = new THREE.QuadraticBezierCurve3(from, ctrl, E.clone());
    this.dots.visible = p === "sun_compare" && !o.trueScale;
    if (this.dots.visible) {
      this.dots.children.forEach((d, i) => {
        const u = ((i / this.dots.children.length + t * 0.18) % 1);
        d.position.copy(curve.getPoint(u)); d.scale.setScalar(1.1 + Math.sin(u * Math.PI) * 0.9);
      });
      this.dotMat.opacity = 0.85;
    }

    // nhãn
    const k = o.countUp ? easeInOut(clamp(ctx.lp / 0.7)) : 1;
    const num = (s: string) => (k >= 1 ? s : s.replace(/\d[\d,.]*/g, m => Math.round(Number(m.replace(/,/g, "")) * k).toString()));
    this.labelList = [];
    if (names) {
      const sunText = o.sunLabel ?? "太陽の表面 約5500℃";
      if (sunText && p !== "sun_core") {
        const at = compare ? S.clone().add(new THREE.Vector3(0, R * 0.45, R)) : p === "sun_wide" ? S.clone().add(new THREE.Vector3(0, R + 14, 0)) : new THREE.Vector3(-3.5, -1.2, -9);
        this.labelList.push(lbl(at, num(sunText)));
      }
      if (this.earth.visible) {
        const coreText = o.coreLabel ?? "地球の中心 約5000〜6000℃";
        if (coreText && !o.trueScale) this.labelList.push(lbl(E.clone().add(new THREE.Vector3(0, -er * (p === "sun_core" ? 0.3 : 1.15), 0)), num(coreText)));
        if (o.trueScale) this.labelList.push(lbl(E.clone().add(new THREE.Vector3(0, 9, 0)), "地球"));
        const linkText = o.linkLabel ?? "ほぼ同じ！";
        if (linkText && p === "sun_compare" && !o.trueScale && ctx.lp > 0.3) {
          this.labelList.push(lbl(curve.getPoint(0.5).add(portrait ? new THREE.Vector3(4, 8, 0) : new THREE.Vector3(0, 10, 0)), linkText));
        }
      }
    }
    if (o.label && kaiOn) this.labelList.push(lbl(new THREE.Vector3(0, 2.4, 0), o.label));

    // camera
    if (compare) {
      const e = easeInOut(ctx.lp);
      if (p === "sun_compare") {
        camera.position.lerpVectors(cmpFrom, cmpTo, e); camera.lookAt(aim);
      } else {
        const dir = toCam.clone().setY(0.5).normalize();
        camera.position.copy(E).addScaledVector(dir, er * lerp(3.5, 2.95, e));
        camera.lookAt(E.clone().add(new THREE.Vector3(0, -er * (portrait ? 0.35 : 0.1), 0)));
      }
      if (camera.fov !== 38) { camera.fov = 38; camera.updateProjectionMatrix(); }
    } else {
      if (p === "sun_wide") this.anchor.copy(S); else this.anchor.set(0, 0, 0);
      applyCameraPreset(camera, ctx.beat.cameraPreset, this.anchor, ctx.lp);
    }
    // nhìn từ xa: giảm độ tương phản hạt đối lưu để quả cầu không bị "vằn" lấm tấm
    this.sunMat.uniforms.uDetail.value = clamp(1 - (camera.position.distanceTo(S) - R - 25) / 140, 0.3, 1);
  }

  labels(): SceneLabel[] { return this.labelList.map(l => lbl(l.pos, l.text)); }
  dispose(): void { this.ds.forEach(d => d.dispose()); }
}
