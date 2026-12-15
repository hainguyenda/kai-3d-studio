import * as T from "three";
import type { Beat, FrameCtx } from "./types";
const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
type Rig = Record<"body" | "armL" | "armR" | "head", T.Object3D>;

export function useNight(b: Beat) {
  return (
    b.scene === "japanese_street" &&
    b.env?.timeOfDay === "night" &&
    b.env.showHole === false &&
    b.env.nightBackdrop !== false &&
    ["front_medium", "front_close", "wide_street"].includes(b.cameraPreset) &&
    !b.spacesuit &&
    !b.platform &&
    !b.brandOverlay &&
    !b.visual &&
    (!b.cameraMotion ||
      ["punch", "shake", "dolly_in", "pull_out"].includes(b.cameraMotion.type))
  );
}

export class NightStreet {
  lights = new T.Group();
  arms = new T.Group();
  finger: T.Mesh;
  texture?: T.CanvasTexture;
  ready: Promise<void>;
  private disposed = false;
  constructor() {
    const s = this.lights;
    function lamp(
      color: number,
      intensity: number,
      x: number,
      y: number,
      z: number,
    ) {
      const l = new T.DirectionalLight(color, intensity);
      l.position.set(x, y, z);
      s.add(l);
    }
    s.add(new T.HemisphereLight(0xd9e6ff, 0xfba57a, 1.0));
    lamp(0xffba71, 3.6, 4, 3, 2);
    lamp(0x66aeff, 5, -4, 3, -3);
    lamp(0xffdeb4, 1, -2, 1, 4);
    const thisGroup = this.arms;
    const skin = new T.MeshStandardMaterial({ color: 0xf2cbb0 }),
      teal = new T.MeshStandardMaterial({ color: 0x3b7a75 }),
      ivory = new T.MeshStandardMaterial({ color: 0xf4efe6 }),
      black = new T.MeshStandardMaterial({ color: 0x281b22 }),
      gold = new T.MeshStandardMaterial({ color: 0xfda943, metalness: 0.3 }),
      white = new T.MeshBasicMaterial({ color: 0xffefbd });
    function oval(
      p: T.Vector3,
      m: T.Material,
      x: number,
      y: number,
      z: number,
    ) {
      let o = new T.Mesh(new T.SphereGeometry(1, 36, 24), m);
      o.position.copy(p);
      o.scale.set(x, y, z);
      thisGroup.add(o);
      return o;
    }
    function bar(a: T.Vector3, b: T.Vector3, d: number, m: T.Material) {
      let v = b.clone().sub(a),
        o = new T.Mesh(new T.CapsuleGeometry(d, v.length(), 10, 32), m);
      o.position.lerpVectors(a, b, 0.5);
      o.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize());
      thisGroup.add(o);
      return o;
    }
    for (let i of [-1, 1]) {
      let elbow = V(i * 0.435, 0.984, 0.12),
        w = V(i * 0.205, 1.13, 0.38);
      bar(V(i * 0.31, 1.254, 0), elbow, 0.119, teal);
      bar(elbow, w, 0.111, teal);
      bar(w, w.clone().add(V(-i * 0.052, 0.017, 0.04)), 0.104, ivory);
      oval(V(i * 0.094, 1.167, 0.47), skin, 0.113, 0.077, 0.073);
      for (let j = 0; j < 4; j++)
        oval(V(i * (0.042 + j * 0.03), 1.14, 0.509), skin, 0.022, 0.043, 0.031);
      oval(V(i * 0.089, 1.216, 0.495), skin, 0.064, 0.03, 0.042);
    }
    this.finger = bar(
      V(-0.103, 1.207, 0.515),
      V(0.038, 1.27, 0.512),
      0.023,
      skin,
    );
    oval(V(0.137, 1.182, 0.46), black, 0.046, 0.101, 0.092);
    let face = V(0.133, 1.242, 0.523);
    oval(face, gold, 0.084, 0.084, 0.034);
    oval(V(0.133, 1.242, 0.536), white, 0.074, 0.074, 0.032);
    for (let i = 0; i < 12; i++) {
      let a = (i * Math.PI) / 6;
      oval(
        V(0.133 + 0.059 * Math.sin(a), 1.242 + 0.059 * Math.cos(a), 0.557),
        black,
        0.003,
        0.004,
        0.003,
      );
    }
    bar(V(0.133, 1.242, 0.57), V(0.164, 1.266, 0.565), 0.004, black);
    bar(V(0.133, 1.242, 0.57), V(0.118, 1.279, 0.565), 0.004, black);

    const glow = new T.PointLight(0xffab50, 0.21, 1);
    glow.position.set(0.14, 1.35, 0.55);
    this.arms.add(glow);
    const img = new Image();
    img.src = "/kai-night.webp";
    this.ready = img
      .decode()
      .then(() => {
        if (this.disposed) return;
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const g = canvas.getContext("2d")!;
        g.filter = "blur(3px) brightness(83%)";
        g.drawImage(img, -10, -6, img.width + 20, img.height + 12);
        const tex = new T.CanvasTexture(canvas);
        tex.colorSpace = T.SRGBColorSpace;
        this.texture = tex;
      })
      .catch(() => console.warn("Không tải được nền đêm, dùng phố 3D."));
  }
  prepare(
    scene: T.Scene,
    c: T.PerspectiveCamera,
    street: T.Group,
    root: T.Group,
    rig: Rig,
    ctx: FrameCtx,
    portrait: boolean,
  ) {
    street.visible = false;
    this.lights.visible = true;
    const tex = this.texture!,
      crop = portrait ? 81 / 256 : 1;
    tex.repeat.set(crop, 1);
    tex.offset.set((1 - crop) * 0.5, 0);
    scene.background = tex;
    scene.fog = null;
    const watch = ctx.beat.characterAction === "check_watch";
    const close = ctx.beat.cameraPreset === "front_close";
    const x = portrait ? 0 : -0.29;
    c.fov = 32;
    c.position.set(
      x,
      1.66,
      root.position.z +
        (close ? 2.89 : ctx.beat.cameraPreset === "wide_street" ? 4.45 : 3.04),
    );
    c.lookAt(x, close ? 1.62 : 1.59, root.position.z);
    rig.head.scale.setScalar(1.12);
    if (!watch) return;
    const t = ctx.lt * (ctx.beat.actionSpeed ?? 1),
      lift =
        T.MathUtils.smoothstep(t, 0, 0.65) -
        T.MathUtils.smoothstep(ctx.lp, 0.87, 1);
    rig.head.rotation.set(
      0.07 + 0.18 * lift + 0.015 * Math.sin(t * 3),
      0.15 * lift,
      -0.1 * lift,
    );
    rig.armL.visible = rig.armR.visible = false;
    rig.body.add(this.arms);
    this.arms.position.y = -0.14 * (1 - lift) + 0.009 * Math.sin(t * 3);
    this.finger.position.y = 1.2385 + 0.012 * Math.cos(t * 6);
  }
  reset(rig: Rig) {
    this.arms.removeFromParent();
    this.lights.visible = false;
    rig.head.scale.setScalar(1);
    rig.armL.visible = rig.armR.visible = true;
  }
  dispose() {
    this.disposed = true;
    this.texture?.dispose();
    this.lights.removeFromParent();
    this.arms.removeFromParent();
    const mats = new Set<T.Material>();
    this.arms.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        mats.add(o.material);
      }
    });
    mats.forEach((m) => m.dispose());
  }
}
