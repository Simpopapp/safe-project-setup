/**
 * Miniaturas e forma de onda (A28). Só desenho da timeline: não entra no
 * projeto nem na exportação.
 */

export interface Thumbnail {
  time: number;
  src: string;
}

export const PEAKS_PER_SECOND = 40;
const MAX_FRAMES = 30;
const FRAME_HEIGHT = 48;

function once(element: HTMLMediaElement, event: string, timeout = 2000): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      element.removeEventListener(event, done);
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(done, timeout);
    element.addEventListener(event, done);
  });
}

function toThumbnail(source: CanvasImageSource, width: number, height: number): string {
  const canvas = document.createElement("canvas");
  canvas.height = FRAME_HEIGHT;
  canvas.width = Math.max(1, Math.round((FRAME_HEIGHT * width) / Math.max(1, height)));
  canvas.getContext("2d")?.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.6);
}

export async function imageThumbnail(url: string): Promise<Thumbnail[]> {
  const image = new Image();
  image.src = url;
  await image.decode();
  return [{ time: 0, src: toThumbnail(image, image.naturalWidth, image.naturalHeight) }];
}

/** Entrega os quadros um a um para a timeline se preencher aos poucos. */
export async function videoThumbnails(
  url: string,
  duration: number,
  onFrames: (frames: Thumbnail[]) => void,
): Promise<void> {
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  video.src = url;
  await once(video, "loadeddata");

  const count = Math.min(MAX_FRAMES, Math.max(2, Math.ceil(duration)));
  const frames: Thumbnail[] = [];
  for (let index = 0; index < count; index += 1) {
    const time = (duration * index) / count;
    const seeked = once(video, "seeked");
    video.currentTime = time + 0.01;
    await seeked;
    frames.push({ time, src: toThumbnail(video, video.videoWidth, video.videoHeight) });
    onFrames([...frames]);
  }
  video.removeAttribute("src");
}

/** Picos de 0 a 1; vazio quando o arquivo não tem som decodificável. */
export async function waveformPeaks(blob: Blob): Promise<number[]> {
  const context = new AudioContext();
  try {
    const buffer = await context.decodeAudioData(await blob.arrayBuffer());
    const data = buffer.getChannelData(0);
    const size = Math.max(1, Math.floor(buffer.sampleRate / PEAKS_PER_SECOND));
    const peaks: number[] = [];
    for (let offset = 0; offset < data.length; offset += size) {
      let peak = 0;
      for (let i = offset; i < Math.min(data.length, offset + size); i += 1) {
        peak = Math.max(peak, Math.abs(data[i]!));
      }
      peaks.push(Math.min(1, peak));
    }
    return peaks;
  } catch {
    return [];
  } finally {
    void context.close();
  }
}
