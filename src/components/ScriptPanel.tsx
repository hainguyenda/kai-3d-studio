"use client";
import {checkReel} from "@/lib/film6";
import {direct49,recipes} from "@/lib/direct49";
import {expand47} from "@/lib/sceneBank";
import {checkMotion,actions as motionActions} from "@/lib/motion";
import {options,worlds,moves,props,motions,sounds} from "@/lib/director";
import { useState } from "react";
import type { Beat, CameraPreset, CharacterAction, Emotion, Episode, HudState, SceneId, Timeline } from "@/lib/types";
import { EMOTIONS, inferEmotion } from "@/lib/emotion";
import { CAMERA_PRESETS } from "@/lib/scenes/cameraPresets";
import { buildIntroBeat, buildOutroBeats } from "@/lib/introOutro";
import type { BeatAudio } from "./studioTypes";

const SCENES: { id: SceneId; vi: string }[] = [
  ...options(worlds),
  { id: "japanese_street", vi: "Phố Nhật" }, { id: "underground_tunnel", vi: "Đường hầm lòng đất" }, { id: "earth_globe", vi: "Trái Đất (vũ trụ)" },
  { id: "earth_cutaway", vi: "Trái Đất bổ đôi (lõi)" }, { id: "ocean_surface", vi: "Mặt biển" },
  { id: "stage_studio", vi: "Sân khấu giải thích (biểu đồ)" },
  { id: "city_ny", vi: "Phố New York (đêm)" },
  { id: "wind_storm_street", vi: "Phố Nhật giữa bão" }, { id: "mega_tsunami_coast", vi: "Bờ biển sóng thần" },
  { id: "arctic_pole", vi: "Bắc Cực" }, { id: "space_iss_orbit", vi: "Quỹ đạo ISS" },
  { id: "extreme_climate_zone", vi: "Khí hậu cực đoan" }, { id: "science_museum_pendulum", vi: "Con lắc Foucault" },
  { id: "moon_surface", vi: "Mặt Trăng (mới)" }, { id: "earth_moon_space", vi: "Trái Đất ↔ Mặt Trăng (mới)" }, { id: "deep_sea", vi: "Biển sâu (mới)" },
  { id: "tokyo_glass_street", vi: "Tokyo: mặt đường kính (mới)" }, { id: "tokyo_deep_infra", vi: "Tokyo: lát cắt 0–60 m (mới)" },
  { id: "tokyo_strata_onsen", vi: "Tokyo: địa tầng + suối nóng 3 km (mới)" },
  { id: "space_elevator", vi: "Thang máy vũ trụ (mới)" }, { id: "solar_system", vi: "Hệ Mặt Trời (mới)" },
  { id: "sky_mountain", vi: "Núi Phú Sĩ / Everest + biển mây (mới)" }, { id: "typhoon_eye", vi: "Mắt bão (mới)" },
  { id: "ocean_world", vi: "Địa cầu rút cạn nước biển (mới)" }, { id: "sea_level_city", vi: "Thành phố + nước biển dâng (mới)" },
  { id: "whale_inside", vi: "Bên trong cá voi xanh (mới)" }, { id: "space_stairs", vi: "Cầu thang lên vũ trụ (mới)" },
  { id: "gravity_train", vi: "Tàu trọng lực xuyên lòng đất (mới)" },
  { id: "kola_borehole", vi: "Giếng khoan siêu sâu Kola 12 km (mới)" },
  { id: "gravity_room", vi: "Phòng + cân: trọng lực thay đổi (mới)" },
  { id: "onsen_bath", vi: "Bồn suối nóng lộ thiên, Kai ngâm mình (mới)" },
  { id: "sun_surface", vi: "Mặt Trời cận cảnh + so sánh lõi Trái Đất (mới)" },
];
const ACTIONS: { id: CharacterAction; vi: string }[] = [
  ...options(moves),
  { id: "idle", vi: "Đứng yên" }, { id: "idle_wave", vi: "Vẫy tay" }, { id: "look_down", vi: "Nhìn xuống" },
  { id: "jump_in", vi: "Nhảy xuống hố" }, { id: "freefall_float", vi: "Lơ lửng" }, { id: "flip_upside_down", vi: "Lộn ngược" },
  { id: "heavy_crouch", vi: "Khom người (trọng lực nặng)" }, { id: "blown_wind", vi: "Chống gió bão" }, { id: "jump_low", vi: "Nhảy thấp" },
  { id: "shiver", vi: "Run rét" }, { id: "point_explain", vi: "Chỉ tay giải thích" },
  { id: "slam_land", vi: "Rơi từ trên cao xuống – ĐÙNG (gag)" }, { id: "faceplant", vi: "Ngã sấp mặt (gag)" }, { id: "struggle_up", vi: "Cố đứng dậy không nổi (gag)" },
];

interface Props {
  episode: Episode;
  timeline: Timeline;
  audios: Record<string, BeatAudio>;
  busyBeat: string | null;
  onChange(ep: Episode): void;
  onGenerate(beat: Beat): void;
  onListen(beat: Beat): void;
  onSeekBeat(index: number): void;
  onEditBeat?(index: number): void;
}

export default function ScriptPanel({ episode, timeline, audios, busyBeat, onChange, onGenerate, onListen, onSeekBeat, onEditBeat }: Props) {
  const [mode, setMode] = useState<"cards" | "json">("cards");
  const [json, setJson] = useState("");
  const [err, setErr] = useState("");
  const [io, setIo] = useState({ channel: "もしも検証ラボ", topicJa: "", topicVi: "", recapJa: "", recapVi: "", afterHook: true });

  /** chèn 1 beat Intro + 2 beat Outro; bấm lại thì thay, không nhân đôi */
  const insertIntroOutro = () => {
    const ja = io.topicJa || episode.title, vi = io.topicVi || episode.title_vi || "";
    const cfg = { channelName: io.channel || "もしも検証ラボ", topicJa: ja, topicVi: vi, recapJa: io.recapJa || ja, recapVi: io.recapVi || vi };
    const rest = episode.beats.filter(b => b.id !== "beat_intro" && !b.id.startsWith("beat_outro"));
    if (!rest.length) return;
    // Intro đặt sau câu mở đầu (giữ hook ở giây đầu) hoặc lên đầu video; dùng camera sân khấu và HUD liền mạch
    const at = io.afterHook ? 1 : 0, prevHud = at ? rest[0].hudEnd : rest[0].hudStart;
    const intro = { ...(buildIntroBeat(cfg) as unknown as Beat), cameraPreset: "studio_front" as CameraPreset, hudStart: prevHud, hudEnd: prevHud };
    const outro = (buildOutroBeats(cfg, rest[rest.length - 1].hudEnd) as unknown as Beat[]).map(b => ({ ...b, cameraPreset: "studio_front" as CameraPreset }));
    onChange({ ...episode, beats: [...rest.slice(0, at), intro, ...rest.slice(at), ...outro] });
  };
  const hasIntro = episode.beats.some(b => b.id === "beat_intro");

  const setBeat = (i: number, patch: Partial<Beat>) => {
    const beats = episode.beats.map((b, k) => (k === i ? { ...b, ...patch } : b));
    onChange({ ...episode, beats });
  };
  const setHud = (i: number, key: "hudStart" | "hudEnd", f: keyof HudState, v: string) => {
    const cur = episode.beats[i][key];
    setBeat(i, { [key]: { ...cur, [f]: f === "time" ? v : Number(v) } } as Partial<Beat>);
  };
  const openJson = () => { setJson(JSON.stringify(episode, null, 2)); setErr(""); setMode("json"); };
  const applyJson = () => {
    try {
      const ep = JSON.parse(json) as Episode;
      if (!ep || !Array.isArray(ep.beats) || !ep.beats.length) throw new Error("JSON phải có mảng \"beats\".");
      ep.beats.forEach((b, i) => { if (!b.id) b.id = `beat_${String(i + 1).padStart(2, "0")}`; if (!b.hudStart || !b.hudEnd) throw new Error(`Beat ${i + 1} thiếu hudStart / hudEnd`); });
      validate(ep); onChange(ep); setErr(""); setMode("cards");
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
  };
  const loadFile = async (f?: File) => { if (!f) return; setErr(""); setJson(await f.text()); setMode("json"); };
  const saveFile = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(episode, null, 2)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = `${episode.beats.length}-beats-episode.json`; a.click(); URL.revokeObjectURL(url);
  };

  return (
    <section className="panel">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="panel-title mb-0 mr-auto">1. Kịch bản song ngữ (Việt – Nhật)</h2>
        <button className={mode === "cards" ? "btn" : "btn-ghost"} onClick={() => setMode("cards")}>Thẻ</button>
        <button className={mode === "json" ? "btn" : "btn-ghost"} onClick={openJson}>JSON</button>
        <label className="btn-ghost cursor-pointer">Mở file<input type="file" accept=".json,application/json" className="hidden" onChange={e => {void loadFile(e.target.files?.[0]);e.target.value=""}} /></label>
        <button className="btn-ghost" onClick={saveFile}>Lưu JSON</button>
      </div>
      <div className="mb-3">
        <input className="input ja text-base font-bold" value={episode.title} onChange={e => onChange({ ...episode, title: e.target.value })} />
        {episode.title_vi && <p className="mt-1 text-xs text-studio-muted">{episode.title_vi}</p>}
      </div>

      <details className="mb-3 rounded-lg border border-studio-line bg-[#12151d] p-2 text-xs">
        <summary className="cursor-pointer font-bold text-studio-accent">🎬 Tự chèn Intro &amp; Outro chuẩn kênh {hasIntro && <span className="ml-1 font-normal text-green-300">(đã có)</span>}</summary>
        <div className="mt-2 grid gap-2 md:grid-cols-2">
          <label><span className="label">Tên kênh</span><input className="input ja" value={io.channel} onChange={e => setIo({ ...io, channel: e.target.value })} /></label>
          <label className="flex items-end gap-1 pb-2 text-gray-300"><input type="checkbox" checked={io.afterHook} onChange={e => setIo({ ...io, afterHook: e.target.checked })} /> Đặt Intro sau câu mở đầu (giữ người xem tốt hơn)</label>
          <label><span className="label">Chủ đề hôm nay (Nhật)</span><input className="input ja" placeholder={episode.title} value={io.topicJa} onChange={e => setIo({ ...io, topicJa: e.target.value })} /></label>
          <label><span className="label">Chủ đề hôm nay (Việt)</span><input className="input" placeholder={episode.title_vi ?? ""} value={io.topicVi} onChange={e => setIo({ ...io, topicVi: e.target.value })} /></label>
          <label><span className="label">Tóm tắt đã xong (Nhật)</span><input className="input ja" placeholder={episode.title} value={io.recapJa} onChange={e => setIo({ ...io, recapJa: e.target.value })} /></label>
          <label><span className="label">Tóm tắt đã xong (Việt)</span><input className="input" placeholder={episode.title_vi ?? ""} value={io.recapVi} onChange={e => setIo({ ...io, recapVi: e.target.value })} /></label>
        </div>
        <button className="btn mt-2 px-3 py-1 text-xs" onClick={insertIntroOutro}>Chèn Intro + Outro</button>
        <span className="ml-2 text-studio-muted">Ô trống = lấy theo tiêu đề tập. Bấm lại sẽ thay, không bị nhân đôi.</span>
      </details>

      {mode === "json" ? (
        <div>
          <textarea className="input h-[560px] font-mono text-xs" value={json} onChange={e => setJson(e.target.value)} spellCheck={false} />
          {err && <p className="mt-2 text-sm text-red-400">Lỗi: {err}</p>}
          <div className="mt-2 flex gap-2"><button className="btn-ghost" onClick={()=>{try{validate(JSON.parse(json));setErr("✓ JSON hợp lệ")}catch(e){setErr(String(e))}}}>Kiểm tra JSON</button><button className="btn" onClick={applyJson}>Áp dụng JSON</button><button className="btn-ghost" onClick={() => setMode("cards")}>Huỷ</button></div>
        </div>
      ) : (
        <div className="max-h-[640px] space-y-3 overflow-y-auto pr-1">
          {episode.beats.map((b, i) => {
            const au = audios[b.id];
            return (
              <div key={b.id + i} className="rounded-lg border border-studio-line bg-[#12151d] p-3">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                  <button className="font-bold text-studio-accent hover:underline" onClick={() => onSeekBeat(i)}>#{String(i + 1).padStart(2, "0")} ▶ xem</button>
                  <span className="text-studio-muted">{timeline.starts[i]?.toFixed(1)}s · {timeline.durs[i]?.toFixed(1)}s</span>
                  {au ? <span className="rounded bg-green-900/60 px-1.5 py-0.5 text-green-300">🔊 {au.buffer.duration.toFixed(1)}s ({au.source})</span> : <span className="rounded bg-gray-800 px-1.5 py-0.5 text-gray-400">chưa có giọng</span>}
                  {b.env && <span className="rounded bg-sky-900/60 px-1.5 py-0.5 text-sky-200" title="Thời tiết / giờ trong ngày">🌦 {b.env.timeOfDay ?? "day"}{b.env.weather && b.env.weather !== "clear" ? ` · ${b.env.weather}` : ""}</span>}
                  {b.visual && <span className="rounded bg-orange-900/60 px-1.5 py-0.5 text-orange-200" title={b.visual.title}>📊 {b.visual.type}</span>}
                  <label className="btn-ghost cursor-pointer px-2 py-1 text-xs" title="Ảnh tải lên chỉ dùng được trong phiên này; tải lại trang thì phải chọn lại ảnh">📷 Ảnh beat
                    <input type="file" accept="image/*" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) setBeat(i, { imageOverlay: { src: URL.createObjectURL(f), mode: b.imageOverlay?.mode ?? "fullscreen_kenburns" } }); e.target.value = ""; }} /></label>
                  {b.imageOverlay && (
                    <span className="flex items-center gap-1">
                      <select className="input w-auto py-0.5 text-xs" value={b.imageOverlay.mode ?? "fullscreen_kenburns"} onChange={e => setBeat(i, { imageOverlay: { ...b.imageOverlay!, mode: e.target.value as "fullscreen_kenburns" | "pip_right" } })}>
                        <option value="fullscreen_kenburns">Toàn màn hình (zoom chậm)</option><option value="pip_right">Khung nhỏ bên phải</option>
                      </select>
                      <button className="text-red-300 hover:underline" title="Bỏ ảnh" onClick={() => setBeat(i, { imageOverlay: undefined })}>✕</button>
                    </span>
                  )}
                  <span className="ml-auto flex gap-1.5">
                    <button className="btn-ghost px-2 py-1 text-xs" disabled={busyBeat !== null} onClick={() => onListen(b)}>Nghe thử</button>
                    <button className="btn px-2 py-1 text-xs" disabled={busyBeat !== null} onClick={() => onGenerate(b)}>{busyBeat === b.id ? "Đang tạo…" : "Tạo giọng Nhật"}</button>
                  </span>
                </div>
                <div className="grid gap-2 md:grid-cols-2">
                  <div>
                    <span className="label">🇻🇳 Nghĩa tiếng Việt</span>
                    <textarea className="input h-20" value={b.vi_note} onChange={e => setBeat(i, { vi_note: e.target.value })} />
                  </div>
                  <div>
                    <span className="label">🇯🇵 Lời đọc tiếng Nhật (phụ đề)</span>
                    <textarea className="input ja h-20" value={b.ja_narration} onChange={e => setBeat(i, { ja_narration: e.target.value })} />
                  </div>
                </div>
                {b.motion?<div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-cyan-300">{b.motion.actions.map(k=>motionActions[k.pose]).join(" → ")}</span>
                  <span>{b.motion.camera.length} mốc máy quay</span>
                  <button className="btn-ghost" onClick={()=> (onEditBeat ?? onSeekBeat)(i)}>Chỉnh cảnh</button>
                </div>:<>                <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-4">
                  <label><span className="label">Cảnh</span>
                    <select className="input" value={b.scene} onChange={e => setBeat(i, { scene: e.target.value as SceneId })}>{SCENES.map(s => <option key={s.id} value={s.id}>{s.vi}</option>)}</select></label>
                  {b.scene==="japanese_street"&&<label className="label">Phố Nhật ban đêm<select className="input" value={b.env?.timeOfDay!=="night"?"other":b.env?.nightBackdrop===false||b.env.showHole!==false||!["front_medium","front_close","wide_street"].includes(b.cameraPreset)||b.platform||b.spacesuit?"classic":"cinema"} onChange={e=>{const cinema=e.target.value==="cinema";setBeat(i,{env:{...b.env,timeOfDay:e.target.value==="other"?"day":"night",nightBackdrop:cinema,...(cinema?{showHole:false}:{})},...(cinema?{cameraPreset:"front_medium",platform:false,spacesuit:false}:{})})}}>
                    <option value="other">{b.env?.timeOfDay==="sunset"?"Hoàng hôn":b.env?.timeOfDay==="night"?"Ban ngày":"Ánh sáng hiện tại"}</option><option value="cinema">Đêm điện ảnh · Kai 2</option><option value="classic">Đêm 3D gốc</option></select></label>}
                  <label><span className="label">Đạo cụ</span><select className="input" value={b.prop??""} onChange={e=>setBeat(i,{prop:(e.target.value||undefined) as Beat["prop"]})}><option value="">Không</option>{props.map(p=><option key={p}>{p}</option>)}</select></label>
                  <label><span className="label">Chuyển động máy</span><select className="input" value={b.cameraMotion?.type??""} onChange={e=>setBeat(i,{cameraMotion:e.target.value?{...b.cameraMotion,type:e.target.value as typeof motions[number]}:undefined})}><option value="">Theo cảnh</option>{motions.map(p=><option key={p}>{p}</option>)}</select></label>
                  <label><span className="label">Âm thanh đầu tiên</span><select className="input" value={b.soundEffects?.[0]?.name??""} onChange={e=>setBeat(i,{soundEffects:e.target.value?[{at:0,...b.soundEffects?.[0],name:e.target.value as typeof sounds[number]},...b.soundEffects?.slice(1)??[]]:b.soundEffects?.slice(1)})}><option value="">Không</option>{sounds.map(p=><option key={p}>{p}</option>)}</select></label>
                  <label><span className="label">Camera</span>
                    <select className="input" value={b.cameraPreset} onChange={e => setBeat(i, { cameraPreset: e.target.value as CameraPreset })}>{CAMERA_PRESETS.map(c => <option key={c} value={c}>{c}</option>)}</select></label>
                  <label><span className="label">Hành động</span>
                    <select className="input" value={b.characterAction} onChange={e => setBeat(i, { characterAction: e.target.value as CharacterAction })}>{ACTIONS.map(a => <option key={a.id} value={a.id}>{a.vi}</option>)}</select></label>
                  <label><span className="label">Chữ lớn giữa màn hình</span>
                    <input className="input ja" value={b.caption ?? ""} onChange={e => setBeat(i, { caption: e.target.value || undefined })} /></label>
                </div>
                <div className="mt-2 flex flex-wrap gap-4 text-xs text-gray-300">
                  <label className="flex items-center gap-1"><input type="checkbox" checked={!!b.spacesuit} onChange={e => setBeat(i, { spacesuit: e.target.checked })} /> Đồ phi hành gia</label>
                  <label className="flex items-center gap-1" title="Tên chương bắt đầu từ beat này – app tự làm mục lục 目次 có mốc thời gian trong mô tả YouTube">📑 Chương
                    <input className="input ja w-40 py-0.5 text-xs" placeholder="(không)" value={b.chapter ?? ""} onChange={e => setBeat(i, { chapter: e.target.value || undefined })} /></label>
                  <label className="flex items-center gap-1"><input type="checkbox" checked={!!b.platform} onChange={e => setBeat(i, { platform: e.target.checked })} /> Bệ thang máy</label>
                  <label className="flex items-center gap-1">Cảm xúc (Kai)
                    <select className="input w-auto py-0.5 text-xs" value={b.emotion ?? ""} onChange={e => setBeat(i, { emotion: (e.target.value || undefined) as Emotion | undefined })}>
                      <option value="">Tự đoán ({EMOTIONS.find(x => x.id === inferEmotion({ ...b, emotion: undefined }, b.hudEnd.depthKm))?.vi})</option>
                      {EMOTIONS.map(x => <option key={x.id} value={x.id}>{x.vi}</option>)}
                    </select></label>
                </div>
                <details className="mt-2 text-xs">
                  <summary className="cursor-pointer text-studio-muted">HUD (giờ · độ sâu km · tốc độ km/h · tiến trình 0–1)</summary>
                  {(["hudStart", "hudEnd"] as const).map(key => (
                    <div key={key} className="mt-1 grid grid-cols-5 items-center gap-1.5">
                      <span className="text-studio-muted">{key === "hudStart" ? "Đầu beat" : "Cuối beat"}</span>
                      {(["time", "depthKm", "speedKmh", "progress"] as const).map(f => (
                        <input key={f} className="input py-1 text-xs" value={String(b[key][f])} onChange={e => setHud(i, key, f, e.target.value)} />
                      ))}
                    </div>
                  ))}
                </details></>}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function validate(ep:Episode){
 if(!ep||typeof ep.title!=='string'||!ep.title.trim()||!Array.isArray(ep.beats)||!ep.beats.length)throw Error('Thiếu title hoặc beats')
 if(ep.youtube&&(!Array.isArray(ep.youtube.titles)||!Array.isArray(ep.youtube.tags)||typeof ep.youtube.description!=="string"||![...ep.youtube.tags,...ep.youtube.titles].every(s=>typeof s==="string")))throw Error("Kiểm tra youtube.titles, description và tags")
 const seen=new Set<string>()
 const problems:string[]=[]
 ep.beats.forEach((b,i)=>{
 const fail=(s:string)=>problems.push('#'+(i+1)+' '+s)
 if(!b||typeof b!=='object'){fail('beat không hợp lệ');return}
 if(b.intent49!==undefined&&!Object.hasOwnProperty.call(recipes,b.intent49))fail("intent49")
 if(b.lock49!==undefined&&typeof b.lock49!=="boolean")fail("lock49")
 b.id??='beat_'+String(i+1).padStart(2,'0')
 if(typeof b.id!=='string'||!b.id.trim()||b.id in {}||b.id==='__full_track__'||seen.has(b.id))fail('ID trùng hoặc sai')
 seen.add(b.id)
 if(b.reel6!==undefined){
   if(!b.motion||ep.aspect!=="16:9"||!Number.isFinite(b.previewSeconds)) fail("V6 cần motion, previewSeconds và 16:9")
   else {const err=checkReel(b.reel6,b.previewSeconds!);if(err)fail(err)}
 }
 if(b.motion!==undefined){b.motion=expand47(b.motion);const err=checkMotion(b.motion);if(err)fail(err);if(!Number.isFinite(b.previewSeconds)||b.previewSeconds!<=0||b.previewSeconds!>600)fail("V4 · thời lượng")}
 if(!SCENES.some(x=>x.id===b.scene))fail('scene '+b.scene)
 if(!CAMERA_PRESETS.includes(b.cameraPreset))fail('cameraPreset '+b.cameraPreset)
 if(!ACTIONS.some(x=>x.id===b.characterAction))fail('characterAction '+b.characterAction)
 if(b.emotion&&!EMOTIONS.some(x=>x.id===b.emotion))fail('emotion')
 if(typeof b.ja_narration!=='string'||typeof b.vi_note!=='string')fail('ja_narration / vi_note')
 for(const h of [b.hudStart,b.hudEnd])if(!h||typeof h.time!=='string'||![h.progress,h.depthKm,h.speedKmh].every(Number.isFinite)||h.progress<0||h.progress>1)fail('HUD')
 if(b.prop&&!props.includes(b.prop))fail('prop')
 const m=b.cameraMotion
 if(m&&(!motions.includes(m.type)||[m.startZoom,m.endZoom,m.duration].some(n=>n!==undefined&&(!Number.isFinite(n)||n<=0))))fail('cameraMotion')
 if(b.actionSpeed!==undefined&&(!Number.isFinite(b.actionSpeed)||b.actionSpeed<=0))fail('actionSpeed')
 if(b.soundEffects&&(!Array.isArray(b.soundEffects)||b.soundEffects.some(v=>!v||!sounds.includes(v.name)||!Number.isFinite(v.at)||v.at<0||!Number.isFinite(v.volume??1)||(v.volume??1)>1||(v.volume??1)<0)))fail('soundEffects')
 if([b.caption,b.chapter,b.note].some(v=>v!=null&&typeof v!=="string"))fail("caption / chapter / note")
 if(b.sfx&&(!Array.isArray(b.sfx)||b.sfx.some(v=>!v||typeof v.text!=="string")))fail('sfx')
 })
 if(problems.length)throw Error(problems.join(' • '))
 if(ep.auto49===true){ep.beats=direct49(ep).beats;delete ep.auto49}
}
export function review(ep:Episode,tl:Timeline){
 const issues:string[]=[]
 if(ep.aspect==='9:16'&&tl.total>50)issues.push('Short dài hơn 50 giây')
 if(!ep.youtube?.description?.includes('#もしも検証ラボ'))issues.push('Kiểm tra hashtag #もしも検証ラボ')
 const prefixes='front wide side hole|tunnel core|globe|cut|ocean|studio|ny|storm|tsunami|pole|orbit|climate|pendulum|moon|em|sea|glass|infra|strata|elev|solar|mt|ty|ow|flood|wi|st|gt|kola|grav|onsen|sun'.split('|')
 ep.beats.forEach((b,i)=>{
 const n=SCENES.findIndex(s=>s.id===b.scene)-Object.keys(worlds).length
 if(!b.motion&&!(prefixes[n]??prefixes[0]).split(' ').includes(b.cameraPreset.split('_')[0]))issues.push('#'+(i+1)+' kiểm tra góc '+b.cameraPreset+' với '+b.scene)
 if(b.ja_narration.length>(ep.aspect==='9:16'?52:90))issues.push('#'+(i+1)+' lời dài, cân nhắc tách câu')
 if(i>=4&&ep.beats.slice(i-4,i).every(v=>v.motion||b.motion?!!v.motion&&!!b.motion&&JSON.stringify(v.motion.camera)===JSON.stringify(b.motion.camera):v.cameraPreset===b.cameraPreset&&v.scene===b.scene))issues.push('#'+(i+1)+' lặp góc máy')
 if(b.soundEffects?.some(e=>e.at>=tl.durs[i]))issues.push('#'+(i+1)+' âm thanh vượt thời lượng cảnh')
 })
 return issues
}

