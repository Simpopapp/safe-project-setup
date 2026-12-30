/**
 * Modelo de domínio do editor.
 *
 * Regra de ouro do produto (PRD §1): a edição nunca destrói o original. Por isso
 * um clipe guarda apenas `inPoint` e `duration` — o ativo de mídia nunca é
 * alterado nem recortado de verdade.
 */

export type MediaKind = "video" | "image" | "audio";

export type TrackKind = "video" | "overlay" | "text" | "audio";

export type AspectId = "9:16" | "16:9" | "1:1" | "4:5" | "4:3" | "21:9";

export type FilterId = "none" | "pb" | "sepia" | "vivido" | "quente" | "frio";

export type TransitionId = "none" | "fade" | "deslizar";

/** Metadados de um arquivo importado. O blob vive no IndexedDB, não aqui. */
export interface MediaAsset {
  id: string;
  name: string;
  kind: MediaKind;
  /** Duração em segundos; imagens recebem uma duração padrão. */
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
}

export interface ClipTransform {
  /** Deslocamento horizontal, fração da largura do quadro. */
  x: number;
  /** Deslocamento vertical, fração da altura do quadro. */
  y: number;
  scale: number;
}

interface ClipBase {
  id: string;
  trackId: string;
  /** Posição na timeline, em segundos. */
  start: number;
  /** Duração na timeline, em segundos. */
  duration: number;
  /** Deslocamento dentro do ativo, em segundos. */
  inPoint: number;
  /** Clipe travado não se move, não se apara e não se exclui (A31). */
  locked: boolean;
}

export interface MediaClip extends ClipBase {
  type: "media";
  assetId: string;
  filter: FilterId;
  filterIntensity: number;
  transition: TransitionId;
  transitionDuration: number;
  volume: number;
  muted: boolean;
  hidden: boolean;
  transform: ClipTransform;
  /** Quadro congelado (A14): desenha sempre o quadro em `inPoint`, sem som. */
  freeze?: boolean;
  /** Marca o vídeo cujo áudio já foi jogado numa trilha própria (A18). */
  audioDetached?: boolean;
}

export interface TextClip extends ClipBase {
  type: "text";
  text: string;
  /** Tamanho da fonte como fração da altura do quadro. */
  fontSize: number;
  color: string;
  background: boolean;
  /** Centro vertical do texto, fração da altura. */
  positionY: number;
}

export type Clip = MediaClip | TextClip;

export interface Track {
  id: string;
  kind: TrackKind;
  name: string;
  muted: boolean;
  hidden: boolean;
}

/** Ponto anotado na timeline (A24). */
export interface Marker {
  id: string;
  time: number;
  color: string;
  note: string;
}

export interface Project {
  id: string;
  name: string;
  aspect: AspectId;
  width: number;
  height: number;
  fps: number;
  /** Da camada de baixo para a de cima: a ordem do array é a ordem z. */
  tracks: Track[];
  clips: Clip[];
  assets: Record<string, MediaAsset>;
  /** Opcional: projetos salvos antes dos marcadores não têm o campo. */
  markers?: Marker[];
  updatedAt: number;
}

export const MIN_CLIP_DURATION = 0.1;
export const DEFAULT_IMAGE_DURATION = 5;
