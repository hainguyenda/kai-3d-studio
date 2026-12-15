import type { Episode, CharacterId } from "./types";
import type { BeatAudio } from "../components/studioTypes";
import { decodeAudio } from "./audio";
export type Project = {
  episode: Episode;
  audios: Record<string, BeatAudio>;
  fullTrack: { buffer: AudioBuffer; bounds: number[] } | null;
  bgm: AudioBuffer | null;
  bgmVolume: number;
  showHud: boolean;
  showSubs: boolean;
  character: CharacterId;
  resolution: number;
  fps: 30 | 60;
  sfx: boolean;
};
function wav(b: AudioBuffer) {
  const c = b.numberOfChannels,
    size = b.length * c * 2,
    arr = new ArrayBuffer(size + 44),
    v = new DataView(arr);
  const tag = (i: number, s: string) =>
    [...s].forEach((a, j) => v.setUint8(i + j, a.charCodeAt(0)));
  tag(0, "RIFF");
  v.setUint32(4, 36 + size, true);
  tag(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, c, true);
  v.setUint32(24, b.sampleRate, true);
  v.setUint32(28, b.sampleRate * c * 2, true);
  v.setUint16(32, c * 2, true);
  v.setUint16(34, 16, true);
  tag(36, "data");
  v.setUint32(40, size, true);
  for (let j = 0; j < c; j++) {
    const f = b.getChannelData(j);
    for (let i = 0; i < f.length; i++)
      v.setInt16(
        44 + 2 * (i * c + j),
        Math.max(-1, Math.min(1, f[i])) * 32767,
        true,
      );
  }
  return new Blob([arr], { type: "audio/wav" });
}
export async function archive({
  episode,
  audios,
  bgm,
  fullTrack,
  ...settings
}: Project) {
  const parts: Blob[] = [];
  const add = (b: Blob) => parts.push(b) - 1;
  const images: number[] = [],
    voices: number[] = [],
    sources: BeatAudio["source"][] = [];
  for (const b of episode.beats) {
    const src = b.imageOverlay?.src;
    if (src && !/^(blob:|data:image\/)/.test(src))
      throw Error("Chọn lại ảnh cục bộ tại " + b.id);
    images.push(src ? add(await (await fetch(src)).blob()) : -1);
    voices.push(audios[b.id] ? add(wav(audios[b.id].buffer)) : -1);
    sources.push(audios[b.id]?.source ?? "upload");
  }
  const header = new TextEncoder().encode(
    JSON.stringify({
      version: 2,
      settings,
      episode,
      images,
      voices,
      sources,
      music: bgm ? add(wav(bgm)) : -1,
      full: fullTrack ? add(wav(fullTrack.buffer)) : -1,
      bounds: fullTrack?.bounds,
      files: parts.map((p) => [p.size, p.type]),
    }),
  );
  const len = new DataView(new ArrayBuffer(4));
  len.setUint32(0, header.length);
  const url = URL.createObjectURL(new Blob([len.buffer, header, ...parts])),
    a = document.createElement("a");
  a.href = url;
  a.download = episode.title.slice(0, 55) + ".kai";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export async function restore(
  file: File,
  check: (e: Episode) => void,
): Promise<Project> {
  const len = new DataView(await file.slice(0, 4).arrayBuffer()).getUint32(0);
  if (len > 20000000 || len + 4 > file.size) throw Error("Sai định dạng .kai");
  const h = JSON.parse(await file.slice(4, 4 + len).text());
  if (h.version !== 2) throw Error("Cần dự án V2");
  const episode: Episode = h.episode;
  check(episode);
  let offset = 4 + len;
  const parts: Blob[] = h.files.map(([n, type]: [number, string]) => {
    if (!Number.isSafeInteger(n) || n < 0) throw Error("Sai kích thước");
    const start = offset;
    offset += n;
    return file.slice(start, offset, type);
  });
  if (file.size !== offset) throw Error("Dự án chưa tải đủ");
  const audio = async (i: number) => decodeAudio(await parts[i].arrayBuffer());
  const audios: Record<string, BeatAudio> = {};
  for (const [i, b] of episode.beats.entries()) {
    if (b.imageOverlay)
      b.imageOverlay.src = URL.createObjectURL(parts[h.images[i]]);
    const v = h.voices[i];
    if (v >= 0)
      audios[b.id] = {
        buffer: await audio(v),
        url: URL.createObjectURL(parts[v]),
        source: h.sources[i],
      };
  }
  return {
    ...h.settings,
    episode,
    audios,
    bgm: h.music >= 0 ? await audio(h.music) : null,
    fullTrack:
      h.full >= 0 ? { buffer: await audio(h.full), bounds: h.bounds } : null,
  };
}
