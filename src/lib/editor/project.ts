import {
  DEFAULT_IMAGE_DURATION,
  type AspectId,
  type Clip,
  type MediaClip,
  type MediaKind,
  type Project,
  type Track,
  type TrackKind,
} from "./types";

export const ASPECTS: Record<AspectId, { label: string; width: number; height: number }> = {
  "9:16": { label: "9:16 · vertical", width: 1080, height: 1920 },
  "16:9": { label: "16:9 · horizontal", width: 1920, height: 1080 },
  "1:1": { label: "1:1 · quadrado", width: 1080, height: 1080 },
  "4:5": { label: "4:5 · feed", width: 1080, height: 1350 },
  "4:3": { label: "4:3 · clássico", width: 1440, height: 1080 },
  "21:9": { label: "21:9 · cinema", width: 2520, height: 1080 },
};

const TRACK_KINDS: TrackKind[] = ["video", "overlay", "text", "audio"];

function trackName(kind: TrackKind, index: number): string {
  const names: Record<TrackKind, string> = {
    video: "Vídeo",
    overlay: "Sobreposição",
    text: "Texto",
    audio: "Áudio",
  };
  return `${names[kind]} ${index}`;
}

/** Novo projeto: uma trilha de cada tipo, da base para o topo da composição. */
export function createProject(name = "Projeto sem nome"): Project {
  const aspect: AspectId = "9:16";
  const size = ASPECTS[aspect];
  const tracks: Track[] = TRACK_KINDS.map((kind, index) => ({
    id: `track-${kind}`,
    kind,
    name: trackName(kind, 1),
    muted: false,
    hidden: false,
  }));

  return {
    id: "current",
    name,
    aspect,
    width: size.width,
    height: size.height,
    fps: 30,
    tracks,
    clips: [],
    assets: {},
    updatedAt: Date.now(),
  };
}

export function trackOf(project: Project, trackId: string): Track | undefined {
  return project.tracks.find((track) => track.id === trackId);
}

export function assetOf(project: Project, clip: Clip) {
  if (clip.type !== "media") return undefined;
  return project.assets[clip.assetId];
}

export function mediaClipsOf(project: Project, trackId: string): MediaClip[] {
  return project.clips
    .filter((clip): clip is MediaClip => clip.type === "media" && clip.trackId === trackId)
    .sort((a, b) => a.start - b.start);
}

export function clipsOfTrack(project: Project, trackId: string): Clip[] {
  return project.clips.filter((clip) => clip.trackId === trackId).sort((a, b) => a.start - b.start);
}

export function projectDuration(project: Project): number {
  return project.clips.reduce((end, clip) => Math.max(end, clip.start + clip.duration), 0);
}

export function defaultDurationFor(kind: MediaKind, sourceDuration: number): number {
  if (kind === "image") return DEFAULT_IMAGE_DURATION;
  return Math.max(sourceDuration, 0.2);
}

/** Primeiro instante livre no fim de uma trilha, para encadear clipes. */
export function appendPosition(project: Project, trackId: string): number {
  const clips = clipsOfTrack(project, trackId);
  const last = clips.at(-1);
  return last ? last.start + last.duration : 0;
}

export interface SnapOptions {
  threshold?: number;
  excludeClipId?: string;
}

/**
 * Encaixe magnético (A04): devolve o tempo alinhado à borda mais próxima.
 * Candidatos: início e fim de cada clipe, zero e o fim do projeto.
 */
export function snapTime(project: Project, time: number, options: SnapOptions = {}): number {
  const threshold = options.threshold ?? 0.12;
  const candidates: number[] = [0, ...(project.markers ?? []).map((marker) => marker.time)];
  for (const clip of project.clips) {
    if (clip.id === options.excludeClipId) continue;
    candidates.push(clip.start, clip.start + clip.duration);
  }

  let best = time;
  let bestDistance = threshold;
  for (const candidate of candidates) {
    const distance = Math.abs(candidate - time);
    if (distance <= bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return Math.max(0, best);
}

/** Formata segundos como `mm:ss.cc`, usado na régua e no painel. */
export function formatTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe - minutes * 60;
  const whole = Math.floor(rest);
  const centis = Math.floor((rest - whole) * 100);
  return `${String(minutes).padStart(2, "0")}:${String(whole).padStart(2, "0")}.${String(
    centis,
  ).padStart(2, "0")}`;
}

/**
 * Tamanho de saída da exportação: mantém a proporção do projeto e trata o
 * preset (720p/1080p) como o lado curto — um projeto vertical em 1080p sai
 * 1080×1920, não 608×1080.
 */
export function outputSize(
  project: Project,
  targetShortSide: number,
): { width: number; height: number } {
  const scale = targetShortSide / Math.min(project.width, project.height);
  const toEven = (value: number) => Math.max(2, Math.round((value * scale) / 2) * 2);
  return { width: toEven(project.width), height: toEven(project.height) };
}
