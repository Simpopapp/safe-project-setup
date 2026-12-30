import { useEffect, useMemo, useRef } from "react";

import { buildFramePlan, paintFrame } from "@/lib/editor/frame";
import { MediaRegistry } from "@/lib/editor/media";
import type { Project } from "@/lib/editor/types";

interface PreviewStageProps {
  project: Project;
  urls: Record<string, string>;
  time: number;
  playing: boolean;
  /** Velocidade da prévia (A26). Não altera a exportação. */
  rate?: number;
  /** Modo "só áudio" (A26): a prévia fica preta, o som continua. */
  audioOnly?: boolean;
}

/**
 * Palco da prévia. Desenha com o mesmo renderizador da exportação, então o
 * quadro visto aqui é o quadro que sai no arquivo final.
 */
export function PreviewStage({
  project,
  urls,
  time,
  playing,
  rate = 1,
  audioOnly = false,
}: PreviewStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timeRef = useRef(time);
  timeRef.current = time;
  const audioOnlyRef = useRef(audioOnly);
  audioOnlyRef.current = audioOnly;

  const registry = useMemo(() => new MediaRegistry(urls), [urls]);

  useEffect(() => {
    return () => registry.dispose();
  }, [registry]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    canvas.width = project.width;
    canvas.height = project.height;
    registry.ensure(project);
    registry.sync(project, time, playing, rate);
    // Só áudio: o som continua vindo dos elementos, mas nada é pintado.
    const plan = audioOnly ? { time, layers: [] } : buildFramePlan(project, time);
    paintFrame(context, plan, registry.resolve, project.width, project.height);
  }, [project, time, playing, rate, audioOnly, registry]);

  // Ao parar de arrastar a cabeça de reprodução, o quadro chega depois do seek.
  useEffect(() => {
    const repaint = () => {
      const canvas = canvasRef.current;
      const context = canvas?.getContext("2d");
      if (!canvas || !context) return;
      const at = timeRef.current;
      const plan = audioOnlyRef.current ? { time: at, layers: [] } : buildFramePlan(project, at);
      paintFrame(context, plan, registry.resolve, project.width, project.height);
    };
    // Sem salto (projeto restaurado em 00:00), é o carregamento que traz o quadro.
    const nodes = Object.keys(project.assets)
      .map((assetId) => registry.node(assetId))
      .filter((node) => node !== undefined);
    const events = ["seeked", "loadeddata", "load"];

    nodes.forEach((node) => events.forEach((name) => node.addEventListener(name, repaint)));
    return () =>
      nodes.forEach((node) => events.forEach((name) => node.removeEventListener(name, repaint)));
  }, [project, registry]);

  return (
    <div className="flex min-h-0 flex-1 items-center justify-center p-4">
      <div
        className="relative max-h-full max-w-full overflow-hidden rounded-lg border border-border bg-black shadow-sm"
        style={{ aspectRatio: `${project.width} / ${project.height}`, height: "100%" }}
      >
        <canvas
          ref={canvasRef}
          className="h-full w-full object-contain"
          aria-label="Prévia da composição"
          data-testid="preview-canvas"
        />
        {project.clips.length === 0 ? (
          <p className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-muted-foreground">
            Importe um vídeo ou uma imagem para começar.
          </p>
        ) : null}
        {audioOnly ? (
          <span
            className="pointer-events-none absolute left-2 top-2 rounded bg-background/80 px-2 py-1 text-[11px] text-foreground"
            data-testid="audio-only-badge"
          >
            Só áudio · a imagem está oculta
          </span>
        ) : null}
      </div>
    </div>
  );
}
