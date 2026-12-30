import { buildFramePlan, paintFrame, sourceTimeAt } from "./frame";
import { outputSize, projectDuration } from "./project";
import type { MediaClip, Project } from "./types";

/**
 * Exportação (F0.7).
 *
 * O arquivo é composto pelo mesmo `buildFramePlan`/`paintFrame` da prévia, em
 * um canvas do tamanho de saída. A gravação acontece em tempo real — o que
 * permite mixar o áudio de cada clipe no destino do MediaRecorder e mantém a
 * garantia de que o vídeo exportado é a composição que o usuário viu.
 */

export interface ExportRequest {
  project: Project;
  urls: Record<string, string>;
  /** Lado curto do vídeo final: 720 ou 1080. */
  targetShortSide: number;
  onProgress: (progress: number) => void;
  signal: AbortSignal | null;
}

export interface ExportResult {
  blob: Blob;
  mimeType: string;
  width: number;
  height: number;
  duration: number;
}

const MIME_CANDIDATES = [
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
  "video/mp4",
];

function pickMimeType(): string {
  if (typeof MediaRecorder === "undefined") {
    throw new Error(
      "Este navegador não sabe gravar vídeo. Tente Chrome, Edge ou Safari atualizado.",
    );
  }
  for (const type of MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return "";
}

function waitForMetadata(element: HTMLVideoElement): Promise<void> {
  if (element.readyState >= 1) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => resolve();
    element.addEventListener("loadedmetadata", done, { once: true });
    element.addEventListener("error", done, { once: true });
  });
}

export async function exportProject(request: ExportRequest): Promise<ExportResult> {
  const { project, urls, targetShortSide, onProgress, signal } = request;
  const duration = projectDuration(project);
  if (duration <= 0) throw new Error("Adicione mídia à timeline antes de exportar.");

  const size = outputSize(project, targetShortSide);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Não foi possível preparar o quadro de exportação.");

  const mediaClips = project.clips.filter((clip): clip is MediaClip => clip.type === "media");

  // Elementos usados para desenhar (um por ativo, sem som: o áudio tem o seu).
  const drawElements = new Map<string, HTMLVideoElement | HTMLImageElement>();
  for (const clip of mediaClips) {
    if (drawElements.has(clip.assetId)) continue;
    const asset = project.assets[clip.assetId];
    const url = urls[clip.assetId];
    if (!asset || !url) continue;
    if (asset.kind === "image") {
      const image = new Image();
      image.src = url;
      drawElements.set(clip.assetId, image);
    } else {
      const video = document.createElement("video");
      video.src = url;
      video.preload = "auto";
      video.playsInline = true;
      video.muted = true;
      drawElements.set(clip.assetId, video);
    }
  }
  await Promise.all(
    [...drawElements.values()].map((element) =>
      element instanceof HTMLVideoElement ? waitForMetadata(element) : Promise.resolve(),
    ),
  );

  const canvasStream = canvas.captureStream(project.fps);
  const audioContext = new AudioContext();
  const destination = audioContext.createMediaStreamDestination();

  // Um elemento de áudio por clipe: permite volume e silêncio independentes.
  const audioClips: { clip: MediaClip; element: HTMLVideoElement }[] = [];
  for (const clip of mediaClips) {
    const asset = project.assets[clip.assetId];
    const url = urls[clip.assetId];
    if (!asset || !url || !asset.hasAudio || clip.muted || clip.volume <= 0) continue;
    const element = document.createElement("video");
    element.src = url;
    element.preload = "auto";
    element.playsInline = true;
    try {
      const source = audioContext.createMediaElementSource(element);
      const gain = audioContext.createGain();
      gain.gain.value = Math.min(1, Math.max(0, clip.volume));
      source.connect(gain).connect(destination);
      audioClips.push({ clip, element });
    } catch {
      // Elemento não roteável (codec sem áudio): segue sem som para este clipe.
    }
  }
  await Promise.all(audioClips.map(({ element }) => waitForMetadata(element)));

  const mimeType = pickMimeType();
  const stream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...destination.stream.getAudioTracks(),
  ]);
  const recorder = new MediaRecorder(stream, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: targetShortSide >= 1080 ? 10_000_000 : 5_000_000,
    audioBitsPerSecond: 192_000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  const recorded = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || "video/webm" }));
  });

  // Sem gesto do usuário o contexto pode ficar suspenso; isso não pode travar a exportação.
  await Promise.race([
    audioContext.resume().catch(() => undefined),
    new Promise<void>((resolve) => window.setTimeout(resolve, 800)),
  ]);
  recorder.start(200);
  const startedAt = performance.now();

  const drawAt = (time: number) => {
    for (const clip of mediaClips) {
      const element = drawElements.get(clip.assetId);
      if (!(element instanceof HTMLVideoElement)) continue;
      const active = time >= clip.start && time < clip.start + clip.duration;
      if (!active) {
        if (!element.paused) element.pause();
        continue;
      }
      const target = sourceTimeAt(clip, time);
      // Congelado (A14) só precisa do quadro certo parado: nunca toca.
      if (Math.abs(element.currentTime - target) > (clip.freeze ? 0.02 : 0.3)) {
        element.currentTime = target;
      }
      if (clip.freeze) {
        if (!element.paused) element.pause();
        continue;
      }
      if (element.paused) void element.play().catch(() => undefined);
    }

    for (const { clip, element } of audioClips) {
      const active = time >= clip.start && time < clip.start + clip.duration;
      if (!active) {
        if (!element.paused) element.pause();
        continue;
      }
      const target = clip.inPoint + Math.max(0, time - clip.start);
      if (Math.abs(element.currentTime - target) > 0.3) element.currentTime = target;
      if (element.paused) void element.play().catch(() => undefined);
    }

    paintFrame(
      context,
      buildFramePlan(project, time),
      (assetId) => drawElements.get(assetId) ?? null,
      size.width,
      size.height,
    );
  };

  let frameHandle = 0;
  try {
    await new Promise<void>((resolve, reject) => {
      const step = () => {
        if (signal?.aborted) {
          reject(new Error("Exportação cancelada."));
          return;
        }
        const time = (performance.now() - startedAt) / 1000;
        if (time >= duration) {
          drawAt(Math.max(0, duration - 0.05));
          onProgress(1);
          resolve();
          return;
        }
        drawAt(time);
        onProgress(Math.min(1, time / duration));
        frameHandle = requestAnimationFrame(step);
      };
      frameHandle = requestAnimationFrame(step);
    });
  } finally {
    cancelAnimationFrame(frameHandle);
  }

  recorder.stop();
  const blob = await recorded;

  for (const element of drawElements.values()) {
    if (element instanceof HTMLVideoElement) element.pause();
  }
  for (const { element } of audioClips) {
    element.pause();
    element.removeAttribute("src");
  }
  for (const track of stream.getTracks()) track.stop();
  await audioContext.close();

  return {
    blob,
    mimeType: mimeType || "video/webm",
    width: size.width,
    height: size.height,
    duration,
  };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
