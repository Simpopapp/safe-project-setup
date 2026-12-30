/**
 * Operações puras sobre o projeto.
 *
 * Todas devolvem um projeto novo — o histórico de desfazer depende disso — e
 * todas recusam o impossível em vez de "corrigir" em silêncio: aparar além da
 * mídia, dividir fora do clipe e mover para uma trilha incompatível não mudam o
 * projeto.
 */

import { clipsOfTrack, projectDuration } from "./project";
import {
  MIN_CLIP_DURATION,
  type Clip,
  type MediaClip,
  type MediaKind,
  type Project,
  type TextClip,
  type Track,
} from "./types";

function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function withClips(project: Project, clips: Clip[]): Project {
  return { ...project, clips, updatedAt: Date.now() };
}

function replaceClip(project: Project, clipId: string, next: Clip): Project {
  return withClips(
    project,
    project.clips.map((clip) => (clip.id === clipId ? next : clip)),
  );
}

/** Uma trilha aceita este tipo de mídia? (áudio de vídeo pode ir para a trilha de áudio) */
export function canPlace(kind: MediaKind, track: Track): boolean {
  if (track.kind === "text") return false;
  if (track.kind === "audio") return kind === "audio" || kind === "video";
  return kind !== "audio";
}

export function addMediaClip(
  project: Project,
  input: { assetId: string; trackId: string; start: number; duration?: number },
): Project {
  const asset = project.assets[input.assetId];
  const track = project.tracks.find((item) => item.id === input.trackId);
  if (!asset || !track || !canPlace(asset.kind, track)) return project;

  const available = asset.kind === "image" ? asset.duration : asset.duration;
  const duration = Math.max(MIN_CLIP_DURATION, Math.min(input.duration ?? available, available));

  const clip: MediaClip = {
    id: newId("clip"),
    type: "media",
    trackId: track.id,
    assetId: asset.id,
    start: Math.max(0, input.start),
    duration,
    inPoint: 0,
    filter: "none",
    filterIntensity: 1,
    transition: "none",
    transitionDuration: 0.6,
    volume: 1,
    muted: false,
    hidden: false,
    locked: false,
    transform: { x: 0, y: 0, scale: 1 },
  };

  return withClips(project, [...project.clips, clip]);
}

export function addTextClip(
  project: Project,
  input: { text: string; start: number; duration?: number; positionY?: number },
): Project {
  const track = project.tracks.find((item) => item.kind === "text");
  if (!track) return project;

  const clip: TextClip = {
    id: newId("text"),
    type: "text",
    trackId: track.id,
    start: Math.max(0, input.start),
    duration: Math.max(MIN_CLIP_DURATION, input.duration ?? 3),
    inPoint: 0,
    locked: false,
    text: input.text,
    fontSize: 0.08,
    color: "#ffffff",
    background: true,
    positionY: input.positionY ?? 0.82,
  };

  return withClips(project, [...project.clips, clip]);
}

export function moveClip(
  project: Project,
  clipId: string,
  input: { start: number; trackId?: string },
): Project {
  const clip = project.clips.find((item) => item.id === clipId);
  if (!clip || clip.locked) return project;

  let trackId = clip.trackId;
  if (input.trackId && input.trackId !== clip.trackId) {
    const target = project.tracks.find((item) => item.id === input.trackId);
    if (!target) return project;
    if (clip.type === "text") {
      if (target.kind !== "text") return project;
    } else {
      const asset = project.assets[clip.assetId];
      if (!asset || !canPlace(asset.kind, target)) return project;
    }
    trackId = target.id;
  }

  return replaceClip(project, clipId, {
    ...clip,
    trackId,
    start: Math.max(0, input.start),
  });
}

/**
 * Apara uma borda do clipe (A07). `delta` é em segundos de timeline:
 * positivo na borda inicial encurta o começo, positivo na final alonga o fim.
 * Nunca passa além da mídia de origem.
 */
export function trimClip(
  project: Project,
  clipId: string,
  edge: "start" | "end",
  delta: number,
): Project {
  const clip = project.clips.find((item) => item.id === clipId);
  if (!clip || clip.locked) return project;

  const asset = clip.type === "media" ? project.assets[clip.assetId] : undefined;
  // O quadro congelado (A14) não tem origem a percorrer: o quadro é fixo, então
  // aparar só muda quanto tempo ele fica na tela.
  const frozen = clip.type === "media" && clip.freeze === true;
  const sourceLimit = asset && !frozen ? asset.duration : Number.POSITIVE_INFINITY;

  if (edge === "start") {
    const maxStart = clip.start + clip.duration - MIN_CLIP_DURATION;
    const minStart = frozen ? 0 : Math.max(0, clip.start - clip.inPoint);
    const start = Math.min(maxStart, Math.max(minStart, clip.start + delta));
    const shift = start - clip.start;
    return replaceClip(project, clipId, {
      ...clip,
      start,
      inPoint: frozen ? clip.inPoint : clip.inPoint + shift,
      duration: clip.duration - shift,
    });
  }

  const maxDuration = Math.min(sourceLimit - clip.inPoint, Number.POSITIVE_INFINITY);
  const duration = Math.max(MIN_CLIP_DURATION, Math.min(maxDuration, clip.duration + delta));
  return replaceClip(project, clipId, { ...clip, duration });
}

/** Divide um clipe no playhead (A08). Fora do clipe, nada muda. */
export function splitClip(project: Project, clipId: string, at: number): Project {
  const clip = project.clips.find((item) => item.id === clipId);
  if (!clip || clip.locked) return project;

  const offset = at - clip.start;
  if (offset <= MIN_CLIP_DURATION || offset >= clip.duration - MIN_CLIP_DURATION) {
    return project;
  }

  const left: Clip = { ...clip, duration: offset };
  const frozen = clip.type === "media" && clip.freeze === true;
  const right: Clip = {
    ...clip,
    id: newId(clip.type === "text" ? "text" : "clip"),
    start: clip.start + offset,
    duration: clip.duration - offset,
    // Congelado continua no mesmo quadro; o resto acompanha a origem.
    inPoint: frozen ? clip.inPoint : clip.inPoint + offset,
  };

  return withClips(
    project,
    project.clips.flatMap((item) => (item.id === clipId ? [left, right] : [item])),
  );
}

/** Divide todos os clipes que cruzam o playhead (modo "todas as trilhas"). */
export function splitAllAt(project: Project, at: number): Project {
  const crossing = project.clips.filter(
    (clip) =>
      at > clip.start + MIN_CLIP_DURATION && at < clip.start + clip.duration - MIN_CLIP_DURATION,
  );
  return crossing.reduce((current, clip) => splitClip(current, clip.id, at), project);
}

/**
 * Exclui um clipe (A09). Com `ripple`, o buraco fecha e tudo o que vinha depois
 * na mesma trilha anda para a esquerda, preservando a sincronia da trilha.
 */
export function deleteClip(project: Project, clipId: string, ripple: boolean): Project {
  const clip = project.clips.find((item) => item.id === clipId);
  if (!clip || clip.locked) return project;

  const end = clip.start + clip.duration;
  const remaining = project.clips.filter((item) => item.id !== clipId);
  if (!ripple) return withClips(project, remaining);

  return withClips(
    project,
    remaining.map((item) =>
      item.trackId === clip.trackId && item.start >= end - 0.001
        ? { ...item, start: Math.max(0, item.start - clip.duration) }
        : item,
    ),
  );
}

export function duplicateClip(project: Project, clipId: string): Project {
  const clip = project.clips.find((item) => item.id === clipId);
  if (!clip) return project;
  const copy: Clip = {
    ...clip,
    id: newId(clip.type === "text" ? "text" : "clip"),
    start: clip.start + clip.duration,
  };
  return withClips(project, [...project.clips, copy]);
}

/** Duração inicial de um quadro congelado, em segundos (A14). */
export const FREEZE_DURATION = 2;

/**
 * Congela o quadro do playhead num clipe próprio (A14).
 *
 * O clipe sob o playhead é dividido e o congelado entra entre as duas metades;
 * o que vinha depois, na mesma trilha, anda para a direita para abrir espaço.
 * O quadro fica guardado em `inPoint`, então zoom, filtro e duração continuam
 * editáveis como em qualquer outro clipe.
 */
export function freezeFrame(
  project: Project,
  clipId: string,
  at: number,
  duration: number = FREEZE_DURATION,
): Project {
  const clip = project.clips.find((item) => item.id === clipId);
  if (!clip || clip.locked || clip.type !== "media" || clip.freeze) return project;

  const inside =
    at > clip.start + MIN_CLIP_DURATION && at < clip.start + clip.duration - MIN_CLIP_DURATION;
  if (!inside) return project;

  const sourceTime = clip.inPoint + (at - clip.start);
  const held = Math.max(MIN_CLIP_DURATION, duration);
  const split = splitClip(project, clipId, at);

  const shifted: Project = {
    ...split,
    clips: split.clips.map((item) =>
      item.trackId === clip.trackId && item.start >= at - 0.001
        ? { ...item, start: item.start + held }
        : item,
    ),
  };

  const frozen: MediaClip = {
    ...clip,
    id: newId("clip"),
    start: at,
    duration: held,
    inPoint: sourceTime,
    transition: "none",
    muted: true,
    volume: 0,
    freeze: true,
    audioDetached: false,
    locked: false,
  };

  return withClips(shifted, [...shifted.clips, frozen]);
}

/**
 * Separa o áudio do vídeo numa trilha própria (A18).
 *
 * O clipe original fica mudo e marcado; a cópia na trilha de áudio nasce
 * sincronizada e depois anda sozinha. É uma operação só, então desfazer devolve
 * os dois lados de uma vez.
 */
export function detachAudio(
  project: Project,
  clipId: string,
): { project: Project; audioClipId?: string } {
  const clip = project.clips.find((item) => item.id === clipId);
  if (!clip || clip.locked || clip.type !== "media" || clip.freeze) return { project };

  const asset = project.assets[clip.assetId];
  if (!asset || !asset.hasAudio) return { project };

  const sourceTrack = project.tracks.find((item) => item.id === clip.trackId);
  if (!sourceTrack || sourceTrack.kind === "audio") return { project };

  const audioTrack = project.tracks.find((item) => item.kind === "audio");
  if (!audioTrack) return { project };

  const detached: MediaClip = {
    ...clip,
    id: newId("clip"),
    trackId: audioTrack.id,
    filter: "none",
    filterIntensity: 1,
    transition: "none",
    transform: { x: 0, y: 0, scale: 1 },
    freeze: false,
    audioDetached: false,
  };

  const next = withClips(project, [
    ...project.clips.map((item) =>
      item.id === clipId && item.type === "media"
        ? { ...item, muted: true, audioDetached: true }
        : item,
    ),
    detached,
  ]);

  return { project: next, audioClipId: detached.id };
}

export type MediaClipPatch = Partial<Omit<MediaClip, "id" | "type" | "trackId" | "assetId">>;

export function updateMediaClip(project: Project, clipId: string, patch: MediaClipPatch): Project {
  const clip = project.clips.find((item) => item.id === clipId);
  if (!clip || clip.type !== "media" || clip.locked) return project;
  return replaceClip(project, clipId, { ...clip, ...patch });
}

export type TextClipPatch = Partial<Omit<TextClip, "id" | "type" | "trackId">>;

export function updateTextClip(project: Project, clipId: string, patch: TextClipPatch): Project {
  const clip = project.clips.find((item) => item.id === clipId);
  if (!clip || clip.type !== "text") return project;
  return replaceClip(project, clipId, { ...clip, ...patch });
}

/** Duração final da timeline depois de uma operação — atalho para a UI. */
export function durationAfter(project: Project): number {
  return projectDuration(project);
}

/** Clipes que a operação de ripple deslocaria, exposto para a UI avisar. */
export function rippleAffected(project: Project, clipId: string): Clip[] {
  const clip = project.clips.find((item) => item.id === clipId);
  if (!clip) return [];
  const end = clip.start + clip.duration;
  return clipsOfTrack(project, clip.trackId).filter((item) => item.start >= end - 0.001);
}
