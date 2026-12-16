"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AspectRatio, Beat, CharacterId, Episode } from "@/lib/types";
import { aspectOf } from "@/lib/types";
import opening6 from "../../public/Kai-Moon-V6.json";
import { DEMO_EPISODE } from "@/lib/demoEpisode";
import { buildTimeline, frameAt } from "@/lib/timeline";
import { decodeAudio, getAudioContext, snapBounds } from "@/lib/audio";
import { clearAudio, deleteAudio, FULL_TRACK_KEY, loadAllAudio, narrationSignature, putAudio } from "@/lib/audioStore";
import type { StudioEngine } from "@/lib/engine";
import { startPlayback, type PlaybackHandle } from "@/lib/exporter";
import {bedroomEpisode} from "@/lib/DayExperiment";
import day12 from "../../tap-thu/Kai-12h-V3.json";
import {archive,restore} from "@/lib/project";
import ScriptPanel,{validate,review} from "@/components/ScriptPanel";
import VoicePanel from "@/components/VoicePanel";
import PreviewPanel from "@/components/PreviewPanel";
import ExportPanel from "@/components/ExportPanel";
import { DEFAULT_VOICE, type BeatAudio, type VoiceSettings } from "@/components/studioTypes";
import { audioMime, localCredit, synthLocal } from "@/lib/localVoice";
import { applyReadings } from "@/lib/readings";
import { buildChapters } from "@/lib/chapters";

const isDay12 = typeof window !== "undefined" && window.location.pathname.replace(/\/$/, "") === "/v3";
import lunar from "../../tap-thu/Moon-V4.json";
import MotionPanel from "@/components/MotionPanel";
import lunar41 from "../../tap-thu/Moon-V41.json";
import lunar42 from "../../tap-thu/Moon-V42.json";
import SceneLibrary from "@/components/SceneLibrary";
import {stages} from "@/lib/motion";
import lunar45 from "../../tap-thu/Moon-V45.json";
import {tools45,partners,type Motion} from "@/lib/motion";
import lunar46 from "../../tap-thu/Moon-V46.json";
import CinemaPanel from "@/components/CinemaPanel";
import tour47 from "../../tap-thu/Worlds-V47.json";
import Review49 from "@/components/Review49";
const isV6=typeof window!=="undefined" && ["","/v6"].includes(window.location.pathname.replace(/\/$/,""));
const isV49=isV6||typeof window!=="undefined" && ["","/v49"].includes(window.location.pathname.replace(/\/$/,""));
const isV47=isV49||typeof window!=="undefined" && window.location.pathname.replace(/\/$/,"")==="/v47";
const touring=isV47&&new URLSearchParams(window.location.search).get("tour")==="1"
const isV46=isV47||typeof window!=="undefined" && window.location.pathname.replace(/\/$/,"")==="/v46";
const isV45=isV46||typeof window!=="undefined" && window.location.pathname.replace(/\/$/,"")==="/v45";
const isV43=isV45||typeof window!=="undefined" && window.location.pathname.replace(/\/$/,"")==="/v43";
const isV42=isV43||typeof window!=="undefined" && window.location.pathname.replace(/\/$/,"")==="/v42";
const isV41=isV42||typeof window!=="undefined" && window.location.pathname.replace(/\/$/,"")==="/v41";
const isV4=isV41||typeof window!=="undefined" && window.location.pathname.replace(/\/$/,"")==="/v4";
const previewSize=isV4?960:1920;
const prefix = isV6?"kai.motion.v6":isV49 ? (touring?"kai.motion.v49.tour":"kai.motion.v49") : touring ? "kai.motion.v47.tour" : isV47 ? "kai.motion.v47" : isV46 ? "kai.motion.v46" : isV45 ? "kai.motion.v45" : isV43 ? "kai.motion.v43" : isV42 ? "kai.motion.v42" : isV41 ? "kai.motion.v41" : isV4 ? "kai.motion.v4" : isDay12 ? "kai.day12.v3" : "moshimo";
const LS_EPISODE = prefix + ".episode.v1", LS_VOICE = prefix + ".voice.v1", LS_CHAR = prefix + ".character.v1";
const initialScript = isV6?opening6 as unknown as Episode:touring ? tour47 as Episode : isV46 ? lunar46 as Episode : isV45 ? lunar45 as Episode : isV42 ? lunar42 as Episode : isV41 ? lunar41 as Episode : isV4 ? lunar as Episode : isDay12 ? day12 as Episode : DEMO_EPISODE;
const load = <T,>(key: string, fallback: T): T => {
  try { const s = localStorage.getItem(key); return s ? (key===LS_EPISODE?JSON.parse(s):{ ...fallback, ...JSON.parse(s) }) : fallback; } catch { return fallback; }
};
/** sửa lỗi tiêu đề gợi ý thiếu số ngày ở tập mẫu cũ đã lưu trong trình duyệt */
const fixEpisode = (ep: Episode): Episode => {
  const titles = ep.youtube?.titles;
  if (!titles?.some(t => t.includes("…日半の"))) return ep;
  return { ...ep, youtube: { ...ep.youtube!, titles: titles.map(t => t.replace("…日半の", "…3日半の")) } };
};
const save = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* bộ nhớ đầy hoặc bị chặn */ } };

export default function StudioPage() {
  const [hydrated,setHydrated] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<StudioEngine | null>(null);
  const playRef = useRef<PlaybackHandle | null>(null);
  const lastTimeUpdate = useRef(0);

  const [episode, setEpisode] = useState<Episode>(DEMO_EPISODE);
  const previewEpisode=episode;
  const advancedRef=useRef<HTMLDetailsElement>(null);
  const [voice, setVoice] = useState<VoiceSettings>(DEFAULT_VOICE);
  const [audios, setAudios] = useState<Record<string, BeatAudio>>({});
  const [fullTrack, setFullTrack] = useState<{ buffer: AudioBuffer; bounds: number[] } | null>(null);
  const [bgm, setBgm] = useState<AudioBuffer | null>(null);
  const [bgmVolume, setBgmVolume] = useState(0.1);
  const [ready, setReady] = useState(false);
  const [loadingText, setLoadingText] = useState("Đang dựng cảnh 3D…");
  const [time, setTime] = useState(1.2);
  const [playing, setPlaying] = useState(false);
  const [showHud, setShowHud] = useState(true);
  const [showSubs, setShowSubs] = useState(true);
  const [busyBeat, setBusyBeat] = useState<string | null>(null);
  const [genProgress, setGenProgress] = useState<{ done: number; total: number; label: string } | null>(null);
  const [voiceMsg, setVoiceMsg] = useState<{ text: string; kind: "ok" | "err" | "info" } | null>(null);
  const [resolution, setResolution] = useState(1920);
  const [fps, setFps] = useState<30 | 60>(30);
  const [sfx, setSfx] = useState(true);
  const [thumbBeat, setThumbBeat] = useState(5);
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState("");
  const [video, setVideo] = useState<{ url: string; name: string } | null>(null);
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const [character, setCharacter] = useState<CharacterId>("nv2");

  useEffect(()=>{document.title = isV6?"Kai 3D Studio 6.0 · Điện ảnh":isV49 ? "Kai 3D Studio 4.9 · Đạo diễn tự động" : "Kai 3D Studio · Dựng video 3D"},[]);

  // nạp dữ liệu đã lưu
  useEffect(() => {
    const ep = bedroomEpisode(fixEpisode(load(LS_EPISODE, initialScript)));
    setHydrated(true);
    if(isV6)setTime(0);else if(isV41)setTime(.73);
    setEpisode(ep); setVoice(load(LS_VOICE, DEFAULT_VOICE));
    // nạp lại giọng đã tạo từ IndexedDB (chỉ giữ beat có lời đọc chưa đổi)
    let cancelled = false;
    (async () => {
      const stored = await loadAllAudio();
      const restored: Record<string, BeatAudio> = {}, stale: string[] = [];
      for (const [key, v] of Object.entries(stored)) {
        if (key === FULL_TRACK_KEY) continue;
        const beat = ep.beats.find(b => b.id === key);
        if (!beat || beat.ja_narration !== v.text) { stale.push(key); continue; }
        try { restored[key] = { buffer: await decodeAudio(v.data), url: URL.createObjectURL(new Blob([v.data], { type: audioMime(v.data) })), source: v.source }; }
        catch { stale.push(key); }
      }
      let full: { buffer: AudioBuffer; bounds: number[] } | null = null;
      const f = stored[FULL_TRACK_KEY];
      if (f && f.bounds && f.text === narrationSignature(ep.beats.map(b => b.ja_narration))) {
        try { full = { buffer: await decodeAudio(f.data), bounds: f.bounds }; } catch { stale.push(FULL_TRACK_KEY); }
      } else if (f) stale.push(FULL_TRACK_KEY);
      if (stale.length) void deleteAudio(stale);
      if (cancelled) { Object.values(restored).forEach(a => URL.revokeObjectURL(a.url)); return; }
      const n = Object.keys(restored).length;
      if (n) setAudios(a => ({ ...restored, ...a }));
      if (full) setFullTrack(cur => cur ?? full);
      if (n || full) setVoiceMsg({ text: full ? "✓ Đã nạp lại file giọng cả bài đã lưu." : `✓ Đã nạp lại giọng đã lưu cho ${n} beat.`, kind: "info" });
    })();
    return () => { cancelled = true; };
  }, []);
  useEffect(() => { if(hydrated) save(LS_EPISODE, episode); }, [episode,hydrated]);
  useEffect(() => { if(hydrated) save(LS_VOICE, voice); }, [voice,hydrated]);
  useEffect(() => { try { const c = localStorage.getItem(LS_CHAR); if (c === "nv1" || c === "nv2") setCharacter(c); } catch { /* bỏ qua */ } }, []);
  useEffect(() => { if (!hydrated) return; try { localStorage.setItem(LS_CHAR, character); } catch { /* bỏ qua */ } engineRef.current?.setCharacter(character); }, [character,hydrated]);

  // tỉ lệ khung hình nằm trong kịch bản (JSON "aspect") để lưu / mở file giữ nguyên
  const aspect = aspectOf(episode);
  const onAspect = (a: AspectRatio) => episode.beats.some(b=>b.reel6)?notify("Đường máy V6 này được dựng cho khung ngang 16:9."):setEpisode(ep => ({ ...ep, aspect: a }));

  const timeline = useMemo(
    () => buildTimeline(episode, episode.beats.map(b => audios[b.id]?.buffer.duration), fullTrack ? { duration: fullTrack.buffer.duration, bounds: fullTrack.bounds } : undefined),
    [episode, audios, fullTrack],
  );

  // khởi tạo bộ máy 3D
  useEffect(() => {
    let disposed = false;
    (async () => {
      try {
        await Promise.all([document.fonts.load('900 60px "Noto Sans JP"'), document.fonts.load('500 26px "Noto Sans JP"')]).catch(() => undefined);
        setLoadingText("Đang dựng khu phố, đường hầm và Trái Đất… (lần đầu mất vài giây)");
        await new Promise(r => setTimeout(r, 30));
        const { StudioEngine } = await import("@/lib/engine");
        if (disposed || !canvasRef.current) return;
        engineRef.current = new StudioEngine(canvasRef.current, previewSize, aspectOf(load(LS_EPISODE, initialScript)));
        setReady(true);
      } catch (e) { setLoadingText("Không khởi tạo được WebGL. Kiểm tra tăng tốc đồ họa trong Chrome hoặc Edge rồi mở lại app. " + (e instanceof Error ? e.message : String(e))); }
    })();
    return () => { disposed = true; playRef.current?.stop(); engineRef.current?.dispose(); engineRef.current = null; };
  }, []);

  // vẽ lại khi dừng (kéo thanh thời gian, sửa kịch bản)
  useEffect(() => {
    if (!ready || playing || exporting || !engineRef.current) return;
    engineRef.current.setCharacter(character);
    engineRef.current.renderAt(previewEpisode, timeline, time, { showHud, showSubs });
  }, [ready, playing, exporting, previewEpisode, timeline, time, showHud, showSubs, character]);

  const beatLabel = useMemo(() => {
    if (!episode.beats.length) return "";
    const { ctx } = frameAt(episode, timeline, time);
    return `Beat ${ctx.index + 1}/${episode.beats.length} · ${ctx.beat.vi_note.slice(0, 60)}${ctx.beat.vi_note.length > 60 ? "…" : ""}`;
  }, [episode, timeline, time]);

  /* ---------- giọng đọc ---------- */
  const fetchVoice = useCallback(async (text: string): Promise<{ data: ArrayBuffer; source: BeatAudio["source"] }> => {
    if (voice.mode === "local") return { data: await synthLocal(voice.localUrl, voice.localSpeaker, text, voice.speed), source: "voicevox" };
    const isEleven = voice.mode === "eleven";
    if (isEleven && !voice.elevenKey) throw new Error("Chưa nhập API key ElevenLabs.");
    const r = await fetch(isEleven ? "/api/elevenlabs" : "/api/tts", {
      method: "POST", headers: { "Content-Type": "application/json", ...(voice.studioPassword ? { "x-studio-password": voice.studioPassword } : {}) },
      body: JSON.stringify(isEleven
        ? { apiKey: voice.elevenKey, voiceId: voice.elevenVoice, modelId: voice.elevenModel, text, speed: voice.speed }
        : { text, voice: voice.edgeVoice, rate: voice.speed }),
    });
    if (!r.ok) { const j = await r.json().catch(() => ({ error: r.statusText })); throw new Error((j as { error?: string }).error || `Lỗi ${r.status}`); }
    return { data: await r.arrayBuffer(), source: isEleven ? "eleven" : "edge" };
  }, [voice]);

  const generateBeat = useCallback(async (beat: Beat): Promise<BeatAudio> => {
    // phụ đề giữ chữ Hán, giọng đọc dùng cách đọc trong từ điển 読み
    const { data, source } = await fetchVoice(applyReadings(beat.ja_narration, episode.readings));
    const url = URL.createObjectURL(new Blob([data], { type: audioMime(data) }));
    const buffer = await decodeAudio(data);
    const au: BeatAudio = { buffer, url, source };
    setAudios(a => { if (a[beat.id]) URL.revokeObjectURL(a[beat.id].url); return { ...a, [beat.id]: au }; });
    setFullTrack(null);
    void putAudio(beat.id, { data, source, text: beat.ja_narration });
    void deleteAudio([FULL_TRACK_KEY]);
    return au;
  }, [fetchVoice, episode.readings]);

  const playBuffer = (buf: AudioBuffer) => { const ac = getAudioContext(); void ac.resume(); const n = ac.createBufferSource(); n.buffer = buf; n.connect(ac.destination); n.start(); };

  const onGenerate = async (beat: Beat) => {
    if (voice.mode === "upload") { setVoiceMsg({ text: "Đang ở chế độ Tải file lên – chọn VOICEVOX / Edge / ElevenLabs để tạo giọng.", kind: "info" }); return; }
    setBusyBeat(beat.id); setVoiceMsg(null);
    try { const au = await generateBeat(beat); playBuffer(au.buffer); setVoiceMsg({ text: `✓ Đã tạo giọng cho ${beat.id} (${au.buffer.duration.toFixed(1)}s)`, kind: "ok" }); }
    catch (e) { setVoiceMsg({ text: e instanceof Error ? e.message : String(e), kind: "err" }); }
    setBusyBeat(null);
  };
  const onListen = async (beat: Beat) => {
    const au = audios[beat.id];
    if (au) { playBuffer(au.buffer); return; }
    await onGenerate(beat);
  };
  const onGenerateAll = async () => {
    try{validate(episode)}catch(e){setVoiceMsg({kind:"err",text:String(e)});return}
    if (voice.mode === "upload") return;
    setVoiceMsg(null);
    const beats = episode.beats;
    for (let i = 0; i < beats.length; i++) {
      if(!beats[i].ja_narration.trim())continue
      setGenProgress({ done: i, total: beats.length, label: `Đang tạo giọng beat ${i + 1}/${beats.length}…` });
      try { await generateBeat(beats[i]); }
      catch (e) { setVoiceMsg({ text: `Dừng ở beat ${i + 1}: ${e instanceof Error ? e.message : String(e)}`, kind: "err" }); setGenProgress(null); return; }
    }
    setGenProgress(null);
    setVoiceMsg({ text: `✓ Xong ${beats.length} beat. Thời lượng mỗi beat đã tự khớp theo giọng (+0,3s nghỉ).`, kind: "ok" });
  };
  const onUpload = async (files: FileList) => {
    const list = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    try {
      setVoiceMsg({ text: "Đang đọc file…", kind: "info" });
      if (list.length === 1 && episode.beats.length > 1) {
        const raw = await list[0].arrayBuffer();
        const buf = await decodeAudio(raw);
        const bounds = snapBounds(buf, episode.beats.map(b => [...b.ja_narration].length + 4));
        setFullTrack({ buffer: buf, bounds });
        void putAudio(FULL_TRACK_KEY, { data: raw, source: "upload", text: narrationSignature(episode.beats.map(b => b.ja_narration)), bounds });
        setVoiceMsg({ text: `✓ 1 file cả bài (${buf.duration.toFixed(1)}s). Bấm "xem" từng beat để kiểm tra phụ đề có khớp không.`, kind: "ok" });
      } else {
        const next: Record<string, BeatAudio> = {};
        for (let i = 0; i < list.length && i < episode.beats.length; i++) {
          const data = await list[i].arrayBuffer();
          const beat = episode.beats[i];
          next[beat.id] = { buffer: await decodeAudio(data), url: URL.createObjectURL(list[i]), source: "upload" };
          void putAudio(beat.id, { data, source: "upload", text: beat.ja_narration });
        }
        setFullTrack(null); void deleteAudio([FULL_TRACK_KEY]); setAudios(a => ({ ...a, ...next }));
        const warn = list.length !== episode.beats.length ? ` ⚠ Có ${list.length} file nhưng ${episode.beats.length} beat.` : "";
        setVoiceMsg({ text: `✓ Đã gắn ${Object.keys(next).length} file theo thứ tự tên.${warn}`, kind: warn ? "err" : "ok" });
      }
    } catch (e) { setVoiceMsg({ text: "Không đọc được file: " + (e instanceof Error ? e.message : String(e)), kind: "err" }); }
  };
  const onClear = () => { Object.values(audios).forEach(a => URL.revokeObjectURL(a.url)); setAudios({}); setFullTrack(null); void clearAudio(); setVoiceMsg({ text: "Đã xoá giọng.", kind: "info" }); };
  const onBgm = async (f?: File) => { if (!f) { setBgm(null); return; } try { setBgm(await decodeAudio(await f.arrayBuffer())); } catch { setVoiceMsg({ text: "Không đọc được nhạc nền", kind: "err" }); } };

  const onEpisodeChange = (input: Episode) => {
    const ep = bedroomEpisode(input); if(ep.beats[0]?.reel6 && ep.beats[0]!==episode.beats[0]){playRef.current?.stop();setTime(0);setVideo(null);setBgm(null)}
    // giọng cũ không còn khớp nếu đổi lời đọc
    setAudios(a => {
      const keep: Record<string, BeatAudio> = {};
      ep.beats.forEach(b => { const old = episode.beats.find(x => x.id === b.id), au = a[b.id]; if (au && old && old.ja_narration === b.ja_narration) keep[b.id] = au; });
      const dropped = Object.keys(a).filter(k => !keep[k]);
      if (dropped.length) void deleteAudio(dropped);
      return keep;
    });
    if (fullTrack && narrationSignature(ep.beats.map(b => b.ja_narration)) !== narrationSignature(episode.beats.map(b => b.ja_narration))) {
      setFullTrack(null); void deleteAudio([FULL_TRACK_KEY]);
    }
    setEpisode(ep);
  };

  /* ---------- phát / xuất ---------- */
  const offset6=episode.audio6?0:episode.beats[0]?.id==="moon6_start_1"?(timeline.starts[7]??0):0
  const [score,setScore]=useState<AudioBuffer|null>(null)
  const [soundState,setSoundState]=useState("")
  useEffect(()=>{
    let live=true
    setScore(null);setSoundState("")
    if(episode.score6!=="moon30")return
    const loadScore=async()=>{
      if(episode.audio6)return Uint8Array.from(atob(episode.audio6),c=>c.charCodeAt(0)).buffer
      const res=await fetch("/score6.mp3")
      if(!res.ok)throw new Error()
      return res.arrayBuffer()
    }
    setSoundState("Đang nạp âm thanh…")
    loadScore().then(decodeAudio).then(b=>{
      if(offset6>0){
        const delay=Math.round(offset6*b.sampleRate)
        const aligned=new AudioBuffer({length:b.length+delay,numberOfChannels:b.numberOfChannels,sampleRate:b.sampleRate})
        for(let i=0;i<b.numberOfChannels;i++)aligned.getChannelData(i).set(b.getChannelData(i),delay)
        b=aligned
      }
      if(live){setScore(b);setSoundState("Nhạc và hiệu ứng đã sẵn sàng")}}).catch(()=>{if(live)setSoundState("Chưa có nhạc · mở JSON có âm thanh hoặc chọn MP3")})
    return ()=>{live=false}
  },[episode.audio6,episode.score6,offset6])
  const audioPayload = () => ({
    perBeat: episode.beats.map(b => audios[b.id]?.buffer), fullTrack: fullTrack?.buffer, bgm: bgm ?? score ?? undefined, bgmVolume:bgm?bgmVolume:score?1:0, sfx:score?false:sfx,
  });
  // mỗi lần phát có 1 mã riêng, để lần phát cũ (bị dừng khi tua) không tắt trạng thái của lần phát mới
  const playSession = useRef(0);
  const seekTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onPlay = async (fromOverride?: number) => {
    if(soundState==="Đang nạp âm thanh…")return
    const eng = engineRef.current; if (!eng) return;
    if (Math.max(eng.out.width, eng.out.height) !== previewSize || eng.aspect !== aspect) eng.setResolution(previewSize, aspect);
    const session = ++playSession.current;
    playRef.current?.stop();
    setPlaying(true);
    const start = fromOverride ?? time;
    const from = start >= timeline.total - 0.2 ? 0 : start;
    const h = await startPlayback(eng, previewEpisode, timeline, audioPayload(), {
      record: false, fps: 30, from, showHud, showSubs,
      onTime: t => { const now = performance.now(); if (now - lastTimeUpdate.current > 120) { lastTimeUpdate.current = now; setTime(t); } },
    });
    if (session !== playSession.current) { h.stop(); return; }
    playRef.current = h;
    await h.done;
    if (session !== playSession.current) return;
    playRef.current = null; setPlaying(false);
  };
  const onPause = () => { playSession.current++; if (seekTimer.current) clearTimeout(seekTimer.current); playRef.current?.stop(); playRef.current = null; setPlaying(false); };
  /** tua: đang phát thì dừng tạm, kéo xong 150 ms thì phát tiếp từ chỗ mới */
  const seekTo = (t: number) => {
    const wasPlaying = playing;
    lastTimeUpdate.current = performance.now() + 400; // chặn đồng hồ cũ ghi đè vị trí vừa tua
    setTime(t);
    if (!wasPlaying) return;
    engineRef.current?.renderAt(previewEpisode, timeline, t, { showHud, showSubs });
    playSession.current++; playRef.current?.stop(); playRef.current = null;
    if (seekTimer.current) clearTimeout(seekTimer.current);
    seekTimer.current = setTimeout(() => { void onPlay(t); }, 150);
  };
  const onSeekBeat = (i: number) => seekTo((timeline.starts[i] ?? 0) + 0.6);
  const onEditBeat = (i: number) => {onSeekBeat(i); if(advancedRef.current){advancedRef.current.open=true;advancedRef.current.scrollIntoView({block:"nearest",behavior:"smooth"});}};

  const onExport = async (trial=false,segment=false) => {
    if(soundState==="Đang nạp âm thanh…"){setExportStatus(soundState);return}
    try {validate(episode)}catch(e){setExportStatus(String(e));return}
    const start=segment?Math.max(0,timeline.starts.filter(t=>t<=time).length-1):0
    const from=segment?timeline.starts[start]:0
    const end=segment?Math.min(timeline.total,from+timeline.durs[start]):timeline.total
    const clip=trial?{...timeline,total:Math.min(15,timeline.total)}:segment?{starts:[0],durs:[end-from],total:end-from}:timeline
    const source=segment?{...episode,beats:[episode.beats[start]]}:episode
    const payload=audioPayload()
    if(segment){
      payload.perBeat=[payload.perBeat[start]]
      const slice=(a:AudioBuffer,at:number,n:number,loop=false)=>{
        const out=new AudioBuffer({sampleRate:a.sampleRate,length:Math.ceil(n*a.sampleRate),numberOfChannels:a.numberOfChannels})
        for(let c=0;c<a.numberOfChannels;c++){const d=out.getChannelData(c),s=a.getChannelData(c),i0=Math.round(at*a.sampleRate);for(let j=0;j<d.length;j++)d[j]=s[loop?(i0+j)%s.length:i0+j]??0}
        return out
      }
      if(payload.fullTrack){payload.perBeat=[slice(payload.fullTrack,from-timeline.starts[0],clip.total)];payload.fullTrack=undefined}
      if(payload.bgm)payload.bgm=slice(payload.bgm,from,clip.total,true)
    }
    const eng = engineRef.current; if (!eng) return;
    playRef.current?.stop();
    setExporting(true); setExportProgress(0); setExportStatus("Đang xuất… giữ tab này mở."); if (video) URL.revokeObjectURL(video.url); setVideo(null);
    try {
      eng.setResolution(resolution, aspect);
      const h = await startPlayback(eng, source, clip, payload, {
        record: true, fps, showHud, showSubs,
        onTime: t => { const now = performance.now(); if (now - lastTimeUpdate.current > 250) { lastTimeUpdate.current = now; setExportProgress(Math.min(1, t / clip.total)); setExportStatus(`Đang xuất ${t.toFixed(0)}s / ${clip.total.toFixed(0)}s – giữ tab này mở.`); } },
      });
      playRef.current = h;
      const blob = await h.done; playRef.current = null;
      if (blob && blob.size > 0) {
        const ext = h.mime.includes("mp4") ? "mp4" : "webm";
        setVideo({ url: URL.createObjectURL(blob), name: `${trial?"TEST-":segment?"BEAT-"+(start+1)+"-":""}${episode.title.replace(/[\\/:*?"<>|]/g, "").slice(0, 40)}${aspect === "9:16" ? "-shorts-9x16" : ""}.${ext}` });
        setExportStatus(`✓ Xuất xong (${(blob.size / 1e6).toFixed(1)} MB, ${ext.toUpperCase()}).`);
      } else setExportStatus("Đã huỷ.");
    } catch (e) { setExportStatus("Lỗi xuất video: " + (e instanceof Error ? e.message : String(e))); }
    eng.setResolution(previewSize, aspect); setExporting(false); setExportProgress(1);
  };
  const onCancel = () => playRef.current?.stop();

  const onThumbnail = () => {
    const eng = engineRef.current; if (!eng) return;
    const i = Math.min(thumbBeat, episode.beats.length - 1);
    eng.setResolution(1920, aspect);
    eng.renderAt(episode, timeline, timeline.starts[i] + Math.min(2, timeline.durs[i] * 0.6), { showHud: true, showSubs: false });
    eng.compositor.thumbnailText(episode.thumbnailText || episode.title);
    eng.out.toBlob(b => { if (!b) return; if (thumbUrl) URL.revokeObjectURL(thumbUrl); setThumbUrl(URL.createObjectURL(b)); eng.setResolution(previewSize,aspect); eng.renderAt(episode, timeline, time, { showHud, showSubs }); }, "image/png");
  };

  const missingAudio = fullTrack ? 0 : episode.beats.filter(b => b.ja_narration && !audios[b.id]).length;
  const chapters = useMemo(() => buildChapters(episode, timeline), [episode, timeline]);
  // VOICEVOX / AivisSpeech bắt buộc ghi credit trong mô tả video
  const [notice,notify]=useState("")
  const [frames,setFrames]=useState<string[]>([])
  const [working,setWorking]=useState(false)
  useEffect(()=>setFrames([]),[episode,character,showHud,showSubs,timeline])
  const task=async(fn:()=>Promise<void>)=>{setWorking(true);notify("");try{await fn()}catch(e){notify(String(e))}finally{setWorking(false)}}
  const saveProject=()=>task(async()=>{
    await archive({episode,audios,fullTrack,bgm,bgmVolume,character,resolution,fps,showHud,showSubs,sfx})
    notify("Đã tạo tệp .kai gồm hình, âm thanh và thiết lập xuất. Không lưu khóa API.")
  })
  const openProject=(f:File)=>task(async()=>{
    const p=await restore(f,validate)
    onClear();setEpisode(bedroomEpisode(p.episode));setAudios(p.audios);setBgm(p.bgm);setBgmVolume(p.bgmVolume);setFullTrack(p.fullTrack)
    setCharacter(p.character);setResolution(p.resolution);setFps(p.fps);setShowHud(p.showHud);setShowSubs(p.showSubs);setSfx(p.sfx);setTime(.65);setVideo(null)
    for(const b of p.episode.beats){const a=p.audios[b.id];if(a)await putAudio(b.id,{text:b.ja_narration,source:a.source,data:await (await fetch(a.url)).arrayBuffer()})}
    notify("Đã mở dự án. Mở lại .kai sau khi tải lại trang để khôi phục toàn bộ tài nguyên.")
  })
  const storyboard=()=>task(async()=>{
    const eng=engineRef.current;if(!eng)return
    const c=document.createElement("canvas");c.width=aspect==="9:16"?108:192;c.height=aspect==="9:16"?192:108
    const pics:string[]=[]
    try{
      eng.setResolution(480,aspect)
      for(const [i,t] of timeline.starts.entries()){
        eng.renderAt(episode,timeline,t+timeline.durs[i]*.45,{showHud,showSubs})
        c.getContext("2d")!.drawImage(eng.out,0,0,c.width,c.height);pics.push(c.toDataURL("image/jpeg",.8))
        notify("Dựng ảnh "+(i+1)+"/"+episode.beats.length);await new Promise(r=>requestAnimationFrame(r))
      }
      setFrames(pics);notify("")
    }finally{eng.setResolution(previewSize,aspect);eng.renderAt(episode,timeline,time,{showHud,showSubs})}
  })
  const warnings=review(episode,timeline)
  const missing=fullTrack?0:episode.beats.filter(b=>b.ja_narration&&!audios[b.id]).length
  const usesLocalVoice = Object.values(audios).some(a => a.source === "voicevox") || (voice.mode === "local" && !fullTrack);
  const credit = usesLocalVoice ? localCredit(voice.localEngine, voice.localCharacter) : "";
  if(!credit&&!episode.youtube?.description?.match(/VOICEVOX|AivisSpeech/i))warnings.push("Kiểm tra credit giọng đọc trước khi đăng")

  const activeFrame=frameAt(episode,timeline,time).ctx;
  const sceneIndex=activeFrame.index;
  const film=activeFrame.beat.motion;
  const direct=(patch:Partial<Motion>)=>{
    if(!film)return
    onEpisodeChange({...episode,beats:episode.beats.map((b,i)=>i===sceneIndex?{...b,motion:{...film,...patch}}:b)})
    setVideo(null)
  }
  const changeTown=(options:Partial<NonNullable<import("@/lib/motion").Motion["life"]>>)=>{
    const beats=episode.beats.map((b,i)=>b.motion?.set==="town"&&(!isV43||i===sceneIndex)?{...b,motion:{...b.motion,life:{clock:0,...b.motion.life,...options}}}:b)
    onEpisodeChange({...episode,beats})
  }
  return (
    <main className="mx-auto max-w-[1500px] px-4 py-5">
      <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1">
        <h1 className="text-2xl font-black">Kai 3D Studio <span className="text-orange-400">{hydrated&&isV6?"6.0":hydrated&&isV49?"4.9":hydrated&&isV47?"4.7":hydrated&&isV46?"4.6":hydrated&&isV45?"4.5":hydrated&&isV43?"4.3":hydrated&&isV42?"4.2":hydrated&&isV41?"4.1":hydrated&&isV4?"4.0":"3.0"}</span></h1>
        <p className="text-sm text-studio-muted min-w-0 truncate">{episode.title_vi||episode.title}</p>
      </header>
      <fieldset disabled={working||exporting||playing||!!genProgress||!!busyBeat} className="mb-4 rounded-xl border border-studio-line bg-black/20 p-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          {hydrated&&isV6&&<label className="btn cursor-pointer">Mở JSON<input type="file" hidden accept=".json,application/json" onChange={async e=>{
            const file=e.target.files?.[0];e.target.value="";if(!file)return
            try{
              const incoming=JSON.parse((await file.text()).replace(/^\uFEFF/,"")) as Episode
              validate(incoming)
              if(episode!==initialScript&&episode.beats.length>8&&!confirm("Mở JSON sẽ thay dự án hiện tại. Bạn đã lưu bản .kai cần giữ chưa?"))return
              onEpisodeChange(incoming);setTime(0);setVideo(null);notify("Đã mở "+file.name+" · "+incoming.beats.length+" cảnh")
            }catch(err){notify(String(err))}
          }}/></label>}
          <button className="btn" onClick={saveProject}>Lưu dự án .kai</button>
          <label className="btn-ghost cursor-pointer">Mở .kai<input hidden type="file" accept=".kai" onChange={e=>{const f=e.target.files?.[0];if(f)void openProject(f);e.target.value=""}}/></label>
          <button className="btn-ghost" disabled={!ready} onClick={storyboard}>Bảng phân cảnh</button>
          <button className="btn-ghost" disabled={!ready} onClick={()=>onExport(true)}>Xuất đoạn 15s</button>
          <button className="btn-ghost" disabled={!ready} onClick={()=>onExport(false,true)}>Xuất cảnh hiện tại</button>
          <span className="ml-auto text-studio-muted text-xs">{episode.beats.length} cảnh · {Math.round(timeline.total)}s · {missing?missing+" đoạn thiếu giọng":episode.beats.every(b=>!b.ja_narration)?"Không lời":"Đủ giọng"}</span>
        </div>
        {hydrated&&isV49&&!episode.beats.some(b=>b.reel6)&&<Review49 ep={episode} tl={timeline} save={e=>{onEpisodeChange(e);setVideo(null)}} seek={onSeekBeat}/>}
        {activeFrame.beat.reel6&&<div className="mt-3 flex flex-wrap gap-2 items-center text-xs">
          <strong className="text-teal-300">{activeFrame.beat.reel6.shots.length} góc máy · {bgm?"Nhạc riêng":soundState}</strong>
          {activeFrame.beat.reel6.shots.map(sh=><button key={sh.at} className={activeFrame.lt>=sh.at&&activeFrame.lt<sh.end?"btn":"btn-ghost"} onClick={()=>seekTo(timeline.starts[sceneIndex]+sh.at)}>{sh.at}s · {sh.label}</button>)}
        </div>}
        {notice&&<p role="status" className="mt-2">{notice}</p>}
        <details className="mt-2 text-xs text-orange-200"><summary className="cursor-pointer">Rà soát trước khi xuất · {warnings.length} lưu ý</summary>{warnings.map((w,i)=><p key={i}>{w}</p>)}</details>
        {frames.length>0&&<div className="mt-2 flex gap-2 overflow-x-auto">{frames.map((src,i)=><button className="shrink-0" key={i} onClick={()=>onSeekBeat(i)}><img alt={"Cảnh "+(i+1)} src={src}/>#{i+1}</button>)}</div>}
      </fieldset>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="space-y-4">
          <ScriptPanel episode={episode} timeline={timeline} audios={audios} busyBeat={busyBeat} onChange={onEpisodeChange} onGenerate={onGenerate} onListen={onListen} onSeekBeat={onSeekBeat} onEditBeat={onEditBeat} />
        </div>
        <div className="space-y-4">
          {hydrated&&isV4&&<div className="flex flex-wrap items-center gap-2 text-xs">
            <button disabled={!ready||exporting||playing} className="btn" onClick={()=>{setTime(0);void onPlay(0)}}>▶ Từ đầu</button>
            <button disabled={!ready||exporting||playing} className="btn-ghost" onClick={()=>{const t=timeline.starts[sceneIndex];setTime(t);void onPlay(t)}}>▶ Từ cảnh này</button>
            <div className="flex items-center gap-1 ml-auto">
              <button aria-label="Cảnh trước" disabled={!ready||exporting||sceneIndex===0} className="btn-ghost" onClick={()=>onSeekBeat(sceneIndex-1)}>‹</button>
              <select aria-label="Chọn cảnh" className="input w-auto" disabled={!ready||exporting} value={sceneIndex} onChange={e=>onSeekBeat(Number(e.target.value))}>{episode.beats.map((b,i)=><option key={b.id} value={i}>Cảnh {i+1} / {episode.beats.length}</option>)}</select>
              <button aria-label="Cảnh kế tiếp" disabled={!ready||exporting||sceneIndex===episode.beats.length-1} className="btn-ghost" onClick={()=>onSeekBeat(sceneIndex+1)}>›</button>
            </div>
          </div>}
          <PreviewPanel motion={!!film} canvasRef={canvasRef} ready={ready} loadingText={loadingText} playing={playing} time={time} total={timeline.total}
            showHud={showHud} showSubs={showSubs} onPlay={() => void onPlay()} onPause={onPause} onSeek={seekTo} onHud={setShowHud} onSubs={setShowSubs} beatLabel={beatLabel}
            character={character} onCharacter={setCharacter} aspect={aspect} onAspect={onAspect} disabled={exporting} />
          <details hidden={!!activeFrame.beat.reel6} ref={advancedRef} className="panel space-y-3">
            <summary className="cursor-pointer text-sm font-semibold text-studio-muted">Chỉnh cảnh {sceneIndex+1} · Bối cảnh, hành động và máy quay</summary>
            <div className="space-y-3">
        {hydrated&&isV43&&<SceneLibrary extended={isV47} enhanced={isV45} beat={activeFrame.beat} index={sceneIndex} duration={timeline.durs[sceneIndex]}
          save={beat=>{onEpisodeChange({...episode,beats:episode.beats.map((b,i)=>i===sceneIndex?beat:b)});setVideo(null)}}/>}
          {hydrated&&isV46&&film&&<CinemaPanel value={film.cinema} save={cinema=>direct({cinema})}
            disabled={playing||exporting||working}
            jump={q=>seekTo(timeline.starts[sceneIndex]+Math.min(q*timeline.durs[sceneIndex],timeline.durs[sceneIndex]-.00001))}/>}
          {hydrated&&isV42&&film&&<fieldset disabled={playing||exporting||working} className="flex flex-wrap gap-3 items-center rounded-lg bg-black/25 p-2 text-xs">
            <strong className="text-orange-300">{stages[film.set]}</strong>
            {film.set==="town"&&<>
            <label className="flex items-center gap-1">Người đi bộ <input className="w-20 accent-orange-400" type="range" min={0} max={16} value={film.life?.crowd??16} onChange={e=>changeTown({crowd:Number(e.target.value)})}/>{film.life?.crowd??16}</label>
            {(["dog","vehicles","wind"] as const).map((key,i)=>key==="dog"&&film.partner==="dog"?null:<label key={key} className="flex items-center gap-1">
              <input className="accent-orange-400" type="checkbox" checked={film.life?.[key]!==false} onChange={e=>changeTown({[key]:e.target.checked})}/>{["Pochi","Xe và tàu","Gió"][i]}</label>)}
            </>}
          </fieldset>}
          {hydrated&&isV41&&!isV42&&film&&<div className="flex flex-wrap items-center gap-2 rounded-xl border border-studio-line bg-black/25 p-2 text-xs">
            <span className="px-1 text-studio-muted">Chuyển động toàn tập</span>
            {[false,true].map(on=><button key={String(on)} aria-pressed={episode.beats.filter(b=>b.motion).every(b=>!!b.motion?.natural===on)} className={film.natural===on?'btn':'btn-ghost'} disabled={playing||exporting||working}
              onClick={()=>onEpisodeChange({...episode,beats:episode.beats.map(b=>b.motion?{...b,motion:{...b.motion,natural:on}}:b)})}>{on?"V4.1 · Tự nhiên":"V4 · Gốc"}</button>)}
            <button className="btn-ghost ml-auto" disabled={!ready||exporting||playing} onClick={()=>{const t=timeline.starts[sceneIndex];setTime(t);void onPlay(t)}}>▶ Từ cảnh này</button>
          </div>}
          {hydrated&&isV45&&film&&<fieldset disabled={playing||exporting||working} className="flex flex-wrap gap-2 items-center rounded-lg bg-black/25 p-2 text-xs">
            <strong className="text-cyan-300">CẢNH {sceneIndex+1}</strong>
            <label>Đạo cụ <select className="input" style={{width:"auto"}} value={film.prop??"none"} onChange={e=>direct({prop:e.target.value as Motion["prop"]})}>{Object.entries(tools45).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
            <label>Đồng hành <select className="input" style={{width:"auto"}} value={film.partner??"none"} onChange={e=>direct({partner:e.target.value as Motion["partner"]})}>{Object.entries(partners).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
            {film.partner&&film.partner!=="none"&&<button className="btn-ghost" onClick={()=>direct({side:film.side===1?-1:1})}>⇄ Đổi bên</button>}
            <label>Trọng lực <select title="Áp dụng cho bật nhảy và tung đồ vật" className="input" style={{width:"auto"}} value={film.gravity??9.81} onChange={e=>direct({gravity:+e.target.value})}>
              <option value="9.81">Trái Đất</option><option value="3.71">Sao Hỏa</option><option value="1.62">Mặt Trăng</option></select></label>
            <div className="w-full text-studio-muted">{film.actions.some(a=>a.pose==="toss")&&(!film.prop||film.prop==="none")?"Chọn đạo cụ để Kai tung và bắt.":"Trọng lực tác động đến bật nhảy và tung đồ vật. Chọn động tác dưới khung xem."}</div>
          </fieldset>}
          {hydrated&&isV4&&<button disabled={playing||exporting||working} className="btn-ghost text-xs" onClick={()=>{
            if(film&&!confirm("Gỡ chuyển động ở cảnh đang xem và dùng thiết lập gốc?"))return;
            const beats=episode.beats.slice()
            beats[sceneIndex]={...activeFrame.beat,previewSeconds:activeFrame.beat.previewSeconds??timeline.durs[sceneIndex],motion:film?undefined:{set:"skyway",natural:isV41,start:0,actions:[{at:0,pose:"walk"},{at:.65,pose:"look"}],camera:[{at:0,angle:95,radius:4,height:1,aim:1},{at:1,angle:179,radius:6,height:2,aim:1.5}]}}
            onEpisodeChange({...episode,beats})
          }}>{isV42&&film?"Gỡ chuyển động của cảnh này":film?"Gỡ chuyển động của cảnh này":"Dùng chuyển động cho cảnh này"}</button>}
          {film&&<MotionPanel library={isV43} key={activeFrame.beat.id} motion={film} disabled={playing||exporting||working}
             progress={activeFrame.lp} jump={q=>seekTo(timeline.starts[sceneIndex]+Math.min(q*timeline.durs[sceneIndex],timeline.durs[sceneIndex]-.00001))}
             save={motion=>onEpisodeChange({...episode,beats:episode.beats.map((b,i)=>i===sceneIndex?{...b,motion}:b)})}/>}
            </div>
          </details>
          <div className="grid gap-4 lg:grid-cols-2">
            <VoicePanel voice={voice} onVoice={setVoice} progress={genProgress} message={voiceMsg} onGenerateAll={onGenerateAll} onUpload={onUpload}
              onClear={onClear} onBgm={onBgm} bgmVolume={bgmVolume} onBgmVolume={setBgmVolume} hasFullTrack={!!fullTrack}
              readings={episode.readings} onReadings={r => setEpisode(ep => ({ ...ep, readings: Object.keys(r).length ? r : undefined }))} />
            <ExportPanel episode={episode} ready={ready} exporting={exporting} progress={exportProgress} resolution={resolution} fps={fps} sfx={sfx} thumbBeat={thumbBeat}
              aspect={aspect} onAspect={onAspect} onResolution={setResolution} onFps={setFps} onSfx={setSfx} onThumbBeat={setThumbBeat} onExport={()=>onExport()} onCancel={onCancel} onThumbnail={onThumbnail}
              videoUrl={video?.url ?? null} videoName={video?.name ?? ""} thumbUrl={thumbUrl} status={exportStatus} missingAudio={missingAudio}
              total={timeline.total} chapters={chapters} credit={credit} />
          </div>
        </div>
      </div>
      <footer className="mt-8 border-t border-studio-line py-3 text-xs text-studio-muted flex gap-4">
        {hydrated&&isV6&&<a href="/v49" className="hover:text-white">Dự án V4.9</a>}
        {hydrated&&!isV49?<a href="/" className="hover:text-white">Quay về Studio 4.9</a>:<a href="/legacy" target="_blank" rel="noopener" className="hover:text-white">Mở dự án cũ V3</a>}
      </footer>
    </main>
  );
}

