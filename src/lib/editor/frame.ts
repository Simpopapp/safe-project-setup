/**
 * Renderizador único (F0.3).
 *
 * `buildFramePlan` decide o que aparece em um instante; `paintFrame` desenha.
 * A prévia e a exportação chamam exatamente estas duas funções — é isso que
 * garante "prévia igual à exportação" por construção, e não por disciplina.
 */

import { filterCss } from "./looks";
import type { Clip, MediaAsset, MediaClip, Project, TextClip } from "./types";

/** Cor de fundo do quadro quando não há mídia: preto de vídeo, não um token de UI. */
export const FRAME_BACKGROUND = "#000000";

export interface MediaLayer {
  kind: "media";
  clip: MediaClip;
  asset: MediaAsset;
  /** Instante do ativo que deve ser desenhado. */
  sourceTime: number;
  opacity: number;
  /** Deslocamento horizontal em fração do quadro (transição de deslizar). */
  slide: number;
}

export interface TextLayer {
  kind: "text";
  clip: TextClip;
  opacity: number;
}

export type FrameLayer = MediaLayer | TextLayer;

export interface FramePlan {
  time: number;
  layers: FrameLayer[];
}

/**
 * Instante da mídia que corresponde a um clipe num tempo da timeline.
 *
 * É a única regra de mapeamento do editor: prévia, exportação e navegação usam
 * esta função, então um clipe congelado (A14) mostra o mesmo quadro em todos
 * os lugares e um clipe normal anda junto com a timeline.
 */
export function sourceTimeAt(clip: MediaClip, time: number): number {
  if (clip.freeze) return clip.inPoint;
  return clip.inPoint + Math.max(0, time - clip.start);
}

/** Clipe visível em um instante numa trilha; o último início vence. */
export function activeClipAt(project: Project, trackId: string, time: number): Clip | undefined {
  let active: Clip | undefined;
  for (const clip of project.clips) {
    if (clip.trackId !== trackId) continue;
    const inside = time >= clip.start && time < clip.start + clip.duration;
    if (!inside) continue;
    if (!active || clip.start > active.start) active = clip;
  }
  return active;
}

function previousClipOn(project: Project, clip: Clip): Clip | undefined {
  let previous: Clip | undefined;
  for (const item of project.clips) {
    if (item.trackId !== clip.trackId || item.id === clip.id) continue;
    if (item.start + item.duration <= clip.start + 0.001 && item.start < clip.start) {
      if (!previous || item.start > previous.start) previous = item;
    }
  }
  return previous;
}

function mediaLayer(
  project: Project,
  clip: MediaClip,
  sourceTime: number,
  opacity: number,
  slide: number,
): MediaLayer | undefined {
  const asset = project.assets[clip.assetId];
  if (!asset || clip.hidden) return undefined;
  return { kind: "media", clip, asset, sourceTime, opacity, slide };
}

export function buildFramePlan(project: Project, time: number): FramePlan {
  const layers: FrameLayer[] = [];
  const safeTime = Math.max(0, time);

  for (const track of project.tracks) {
    if (track.hidden || track.kind === "audio") continue;
    const clip = activeClipAt(project, track.id, safeTime);
    if (!clip) continue;

    if (clip.type === "text") {
      layers.push({ kind: "text", clip, opacity: 1 });
      continue;
    }

    const transitionLength = clip.transition === "none" ? 0 : clip.transitionDuration;
    const elapsed = safeTime - clip.start;
    const inTransition = transitionLength > 0 && elapsed < transitionLength;
    const previous = inTransition ? previousClipOn(project, clip) : undefined;

    if (inTransition && previous && previous.type === "media") {
      const tail: MediaClip = previous;
      const tailTime = sourceTimeAt(tail, tail.start + Math.max(0, tail.duration - 0.05));
      const tailLayer = mediaLayer(project, tail, tailTime, 1, 0);
      if (tailLayer) layers.push(tailLayer);
    }

    const progress = inTransition ? Math.min(1, Math.max(0, elapsed / transitionLength)) : 1;
    const sourceTime = sourceTimeAt(clip, safeTime);
    const slide = clip.transition === "deslizar" && inTransition ? -1 + progress : 0;
    const layer = mediaLayer(project, clip, sourceTime, progress, slide);
    if (layer) layers.push(layer);
  }

  return { time: safeTime, layers };
}

/** Fonte visual resolvida por ativo (vídeo ou imagem já carregados). */
export type MediaResolver = (assetId: string) => CanvasImageSource | null;

function isDrawable(source: CanvasImageSource): boolean {
  if (source instanceof HTMLVideoElement) return source.readyState >= 2 && source.videoWidth > 0;
  return true;
}

function sourceSize(source: CanvasImageSource): { width: number; height: number } {
  if (source instanceof HTMLVideoElement) {
    return { width: source.videoWidth, height: source.videoHeight };
  }
  if (source instanceof HTMLImageElement) {
    return { width: source.naturalWidth, height: source.naturalHeight };
  }
  return { width: 0, height: 0 };
}

function drawMediaLayer(
  ctx: CanvasRenderingContext2D,
  layer: MediaLayer,
  resolve: MediaResolver,
  width: number,
  height: number,
): void {
  const source = resolve(layer.clip.assetId);
  if (!source || !isDrawable(source)) return;

  const size = sourceSize(source);
  if (!size.width || !size.height) return;

  const cover = Math.max(width / size.width, height / size.height);
  const scale = cover * layer.clip.transform.scale;
  const drawWidth = size.width * scale;
  const drawHeight = size.height * scale;
  const x = (width - drawWidth) / 2 + layer.clip.transform.x * width + layer.slide * width;
  const y = (height - drawHeight) / 2 + layer.clip.transform.y * height;

  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0, layer.opacity));
  ctx.filter = filterCss(layer.clip.filter, layer.clip.filterIntensity);
  ctx.drawImage(source, x, y, drawWidth, drawHeight);
  ctx.restore();
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [text];
}

function drawTextLayer(
  ctx: CanvasRenderingContext2D,
  layer: TextLayer,
  width: number,
  height: number,
): void {
  const fontSize = Math.max(12, Math.round(layer.clip.fontSize * height));
  const lineHeight = fontSize * 1.22;
  ctx.save();
  ctx.globalAlpha = Math.min(1, Math.max(0, layer.opacity));
  ctx.filter = "none";
  ctx.font = `600 ${fontSize}px "Inter", system-ui, -apple-system, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const lines = wrapLines(ctx, layer.clip.text, width * 0.9);
  const blockHeight = lines.length * lineHeight;
  const centerY = layer.clip.positionY * height;
  const firstY = centerY - blockHeight / 2 + lineHeight / 2;

  lines.forEach((line, index) => {
    const y = firstY + index * lineHeight;
    if (layer.clip.background) {
      const metrics = ctx.measureText(line);
      const padding = fontSize * 0.35;
      ctx.save();
      ctx.globalAlpha = ctx.globalAlpha * 0.62;
      ctx.fillStyle = FRAME_BACKGROUND;
      ctx.fillRect(
        width / 2 - metrics.width / 2 - padding,
        y - lineHeight / 2,
        metrics.width + padding * 2,
        lineHeight,
      );
      ctx.restore();
    }
    ctx.fillStyle = layer.clip.color;
    ctx.fillText(line, width / 2, y);
  });

  ctx.restore();
}

export function paintFrame(
  ctx: CanvasRenderingContext2D,
  plan: FramePlan,
  resolve: MediaResolver,
  width: number,
  height: number,
): void {
  ctx.save();
  ctx.filter = "none";
  ctx.globalAlpha = 1;
  ctx.fillStyle = FRAME_BACKGROUND;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  for (const layer of plan.layers) {
    if (layer.kind === "media") {
      drawMediaLayer(ctx, layer, resolve, width, height);
    } else {
      drawTextLayer(ctx, layer, width, height);
    }
  }
}
