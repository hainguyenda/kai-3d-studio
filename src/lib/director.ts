import type { Episode, Timeline } from "./types";
export const worlds = {
  japanese_home: "Nhà Nhật",
  shibuya_crossing: "Ngã tư Shibuya",
  science_lab: "Phòng thí nghiệm",
  shinkansen: "Shinkansen",
  konbini: "Cửa hàng tiện lợi",
  future_city: "Thành phố tương lai",
  human_body: "Mạch máu",
  dinosaur_world: "Thung lũng khủng long",
};
export const moves = {
  walk: "Đi bộ",
  run: "Chạy",
  panic_run: "Chạy hoảng loạn",
  trip_fall: "Vấp ngã",
  crawl: "Bò",
  swim: "Bơi",
  climb: "Leo trèo",
  sit: "Ngồi",
  sleep: "Ngủ",
  wake_up: "Bừng tỉnh",
  panic_head: "Ôm đầu",
  thinking: "Suy nghĩ",
  laugh: "Cười lớn",
  exhausted: "Kiệt sức",
  check_watch: "Xem giờ",
  hold_object: "Cầm đồ",
  push_object: "Đẩy",
  eat_drink: "Ăn uống",
};
export const faces = {
  laughing: "Cười lớn",
  crying: "Khóc",
  panic: "Hoảng loạn",
  angry: "Tức giận",
  dizzy: "Chóng mặt",
  sleepy: "Buồn ngủ",
  thoughtful: "Suy tư",
  confident: "Tự tin",
};
export function options<T extends Record<string, string>>(obj: T) {
  return Object.entries(obj).map(([id, vi]) => ({ id: id as keyof T, vi }));
}
export const props = [
  "phone",
  "watch",
  "backpack",
  "cup",
  "noodles",
  "ball",
  "umbrella",
  "telescope",
  "thermometer",
  "oxygen",
] as const;
export const motions = [
  "dolly_in",
  "pull_out",
  "orbit",
  "follow",
  "pov",
  "dive",
  "punch",
  "shake",
] as const;
export const sounds = [
  "whoosh",
  "boom",
  "boing",
  "scratch",
  "heartbeat",
  "tick",
  "pop",
  "splash",
  "error",
  "sparkle",
] as const;
export interface Direction {
  previewSeconds?:number;
  prop?: (typeof props)[number];
  cameraMotion?: {
    type: (typeof motions)[number];
    duration?: number;
    startZoom?: number;
    endZoom?: number;
    easing?: "linear" | "easeInOut";
  };
  soundEffects?: {
    name: (typeof sounds)[number];
    at: number;
    volume?: number;
  }[];
  actionSpeed?: number;
  transition?: "manga";
}
export function cues(
  ac: BaseAudioContext,
  out: AudioNode,
  ep: Episode,
  tl: Timeline,
  offset = 0,
  from = 0,
) {
  const nodes: AudioBufferSourceNode[] = [];
  const table = {
    whoosh: [0.55, 100, 850],
    boom: [0.84, 145, 32],
    boing: [0.48, 240, 610],
    scratch: [0.42, 920, 160],
    heartbeat: [0.65, 68, 52],
    tick: [0.08, 1500, 930],
    pop: [0.13, 390, 1020],
    splash: [0.65, 1200, 220],
    error: [0.34, 240, 180],
    sparkle: [0.72, 880, 1760],
  };
  ep.beats.forEach((b, i) =>
    b.soundEffects?.forEach(({ name, at, volume = 0.38 }) => {
      const when = tl.starts[i] + at;
      if (when < from || when >= tl.total || at >= tl.durs[i]) return;
      const [d, f, h] = table[name],
        buf = ac.createBuffer(1, Math.ceil(d * ac.sampleRate), ac.sampleRate),
        data = buf.getChannelData(0);
      let phase = 0,
        seed = 91,
        noise = 0;
      for (let j = 0; j < data.length; j++) {
        const t = j / ac.sampleRate,
          u = t / d;
        seed = (seed * 16807) % 2147483647;
        noise += (seed / 1073741824 - 1 - noise) * (0.08 + 0.5 * u);
        phase +=
          (Math.PI *
            2 *
            (name === "sparkle"
              ? [880, 1108, 1320, 1760][Math.min(3, Math.floor(u * 4))]
              : f +
                (h - f) * u +
                (name === "boing" ? 130 * Math.sin(t * 48) : 0))) /
          ac.sampleRate;
        let x = Math.sin(phase),
          env = Math.min(1, t * 380) * Math.pow(1 - u, 2);
        switch (name) {
          case "whoosh":
            x = noise;
            env = Math.sin(Math.PI * u) ** 2;
            break;
          case "boom":
            x = 0.7 * x + 0.65 * noise;
            break;
          case "scratch":
            x = noise * Math.sin(t * 45) + 0.3 * Math.sign(x);
            break;
          case "heartbeat":
            env = Math.sin(Math.PI * u * 2) ** 8 * (1 - u);
            break;
          case "splash":
            x = noise + 0.22 * Math.sin(phase + noise);
            break;
          case "error":
            x = Math.sign(x) * 0.55;
            break;
          case "sparkle":
            env *= 0.45 + 0.55 * Math.abs(Math.sin(4 * Math.PI * u));
        }
        data[j] = volume * 0.55 * env * x;
      }
      const n = ac.createBufferSource();
      n.buffer = buf;
      n.connect(out);
      n.start(offset + when);
      nodes.push(n);
    }),
  );
  return nodes;
}
