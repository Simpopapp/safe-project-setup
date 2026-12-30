import { DEFAULT_IMAGE_DURATION, type MediaAsset, type MediaKind, type Project } from "./types";
import { sourceTimeAt, type MediaResolver } from "./frame";

/** Um arquivo importado: metadados + blob + URL de objeto local. */
export interface LoadedAsset {
  asset: MediaAsset;
  blob: Blob;
  url: string;
}

export function kindFromFile(file: File): MediaKind | null {
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("audio/")) return "audio";
  return null;
}

function waitForMetadata(element: HTMLMediaElement): Promise<void> {
  return new Promise((resolve, reject) => {
    const done = () => {
      element.removeEventListener("loadedmetadata", done);
      element.removeEventListener("error", fail);
      resolve();
    };
    const fail = () => {
      element.removeEventListener("loadedmetadata", done);
      element.removeEventListener("error", fail);
      reject(new Error("Não foi possível ler este arquivo."));
    };
    element.addEventListener("loadedmetadata", done);
    element.addEventListener("error", fail);
  });
}

/** Lê duração e dimensões reais do arquivo — nada de valores fixos. */
export async function probeFile(file: File): Promise<LoadedAsset> {
  const kind = kindFromFile(file);
  if (!kind) throw new Error("Formato não suportado. Use vídeo, imagem ou áudio.");

  const url = URL.createObjectURL(file);
  const id = `asset-${crypto.randomUUID().slice(0, 8)}`;

  if (kind === "image") {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => undefined);
    const asset: MediaAsset = {
      id,
      name: file.name,
      kind,
      duration: DEFAULT_IMAGE_DURATION,
      width: image.naturalWidth || 1080,
      height: image.naturalHeight || 1920,
      hasAudio: false,
    };
    return { asset, blob: file, url };
  }

  // Um elemento de vídeo também toca áudio e informa dimensões: serve aos dois casos.
  const element = document.createElement("video");
  element.preload = "metadata";
  element.src = url;
  await waitForMetadata(element);

  let duration = element.duration;
  if (!Number.isFinite(duration)) {
    // Alguns contêineres só informam a duração depois de um salto grande.
    element.currentTime = 1e6;
    await new Promise<void>((resolve) => {
      const done = () => {
        element.removeEventListener("timeupdate", done);
        resolve();
      };
      element.addEventListener("timeupdate", done);
      window.setTimeout(done, 800);
    });
    duration = element.duration;
  }

  const asset: MediaAsset = {
    id,
    name: file.name,
    kind,
    duration: Number.isFinite(duration) && duration > 0 ? duration : 5,
    width: kind === "video" ? element.videoWidth || 1920 : 0,
    height: kind === "video" ? element.videoHeight || 1080 : 0,
    hasAudio: true,
  };
  element.removeAttribute("src");
  return { asset, blob: file, url };
}

/**
 * Registro de elementos de mídia da prévia. Um elemento por ativo; a prévia
 * apenas posiciona e desenha, nunca reescreve o arquivo (edição não destrutiva).
 */
export class MediaRegistry {
  private nodes = new Map<string, HTMLVideoElement | HTMLImageElement>();

  constructor(private readonly urls: Record<string, string>) {}

  ensure(project: Project): void {
    for (const asset of Object.values(project.assets)) {
      if (this.nodes.has(asset.id)) continue;
      const url = this.urls[asset.id];
      if (!url) continue;
      if (asset.kind === "image") {
        const image = new Image();
        image.src = url;
        this.nodes.set(asset.id, image);
      } else if (asset.kind === "video") {
        const video = document.createElement("video");
        video.src = url;
        video.preload = "auto";
        video.playsInline = true;
        video.muted = false;
        this.nodes.set(asset.id, video);
      } else {
        const audio = document.createElement("video");
        audio.src = url;
        audio.preload = "auto";
        this.nodes.set(asset.id, audio);
      }
    }
  }

  resolve: MediaResolver = (assetId) => this.nodes.get(assetId) ?? null;

  node(assetId: string): HTMLVideoElement | HTMLImageElement | undefined {
    return this.nodes.get(assetId);
  }

  /**
   * Posiciona cada elemento no instante certo e reproduz só o que está ativo.
   *
   * `rate` é a velocidade da prévia (A26): vale para a imagem e para o som, e
   * nunca chega à exportação. Clipe congelado (A14) nunca toca: fica parado no
   * quadro guardado em `inPoint`.
   */
  sync(project: Project, time: number, playing: boolean, rate = 1): void {
    for (const clip of project.clips) {
      if (clip.type !== "media") continue;
      const node = this.nodes.get(clip.assetId);
      if (!(node instanceof HTMLVideoElement)) continue;

      const active = time >= clip.start && time < clip.start + clip.duration;
      if (!active) {
        if (!node.paused) node.pause();
        continue;
      }

      node.muted = clip.muted;
      node.volume = Math.min(1, Math.max(0, clip.volume));
      node.playbackRate = Math.min(4, Math.max(0.25, rate));
      const target = sourceTimeAt(clip, time);

      if (playing && !clip.freeze) {
        if (Math.abs(node.currentTime - target) > 0.3) node.currentTime = target;
        if (node.paused) void node.play().catch(() => undefined);
      } else {
        if (!node.paused) node.pause();
        if (Math.abs(node.currentTime - target) > 0.02) node.currentTime = target;
      }
    }
  }

  pauseAll(): void {
    for (const node of this.nodes.values()) {
      if (node instanceof HTMLVideoElement && !node.paused) node.pause();
    }
  }

  dispose(): void {
    this.pauseAll();
    for (const node of this.nodes.values()) {
      if (node instanceof HTMLVideoElement) node.removeAttribute("src");
    }
    this.nodes.clear();
  }
}
