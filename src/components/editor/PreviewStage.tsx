import { useEffect, useMemo, useRef } from "react";

import { buildFramePlan, paintFrame } from "@/lib/editor/frame";
import { MediaRegistry } from "@/lib/editor/media";
import type { Project } from "@/lib/editor/types";

interface PreviewStageProps {
  project: Project;
  urls: Record<string, string>;
  time: number;
  playing: boolean;
}

/**
 * Palco da prévia. Desenha com o mesmo renderizador da exportação, então o
 * quadro visto aqui é o quadro que sai no arquivo final.
 */
export function PreviewStage({ project, urls, time, playing }: PreviewStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timeRef = useRef(time);
  timeRef.current = time;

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
    registry.sync(project, time, playing);
    paintFrame(
      context,
      buildFramePlan(project, time),
      registry.resolve,
      project.width,
      project.height,
    );
  }, [project, time, playing, registry]);

  // Ao parar de arrastar a cabeça de reprodução, o quadro chega depois do seek.
  useEffect(() => {
    const repaint = () => {
      const canvas = canvasRef.current;
      const context = canvas?.getContext("2d");
      if (!canvas || !context) return;
      paintFrame(
        context,
        buildFramePlan(project, timeRef.current),
        registry.resolve,
        project.width,
        project.height,
      );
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
      </div>
    </div>
  );
}
