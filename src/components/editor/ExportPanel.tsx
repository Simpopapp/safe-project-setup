import { useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { downloadBlob, exportProject } from "@/lib/editor/export";
import { projectDuration } from "@/lib/editor/project";
import type { Project } from "@/lib/editor/types";

interface ExportPanelProps {
  project: Project;
  urls: Record<string, string>;
}

/**
 * Exportação em 720p ou 1080p. A composição vem do renderizador compartilhado;
 * aqui só escolhemos o tamanho e acompanhamos o progresso.
 */
export function ExportPanel({ project, urls }: ExportPanelProps) {
  const [height, setHeight] = useState(1080);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<{ blob: Blob; name: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const duration = projectDuration(project);
  const canExport = duration > 0 && !busy;

  const run = async () => {
    setBusy(true);
    setProgress(0);
    setResult(null);
    setMessage("Preparando a composição…");
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const output = await exportProject({
        project,
        urls,
        targetShortSide: height,
        onProgress: (value) => setProgress(value),
        signal: controller.signal,
      });
      const megabytes = output.blob.size / (1024 * 1024);
      setResult({
        blob: output.blob,
        name: `projeto-${output.height}p.${output.mimeType.includes("mp4") ? "mp4" : "webm"}`,
      });
      setMessage(
        `Pronto: ${output.width}×${output.height}, ${output.duration.toFixed(1)}s, ${megabytes.toFixed(1)} MB.`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível exportar.");
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        className="rounded-md border border-input bg-background px-2 py-1 text-xs"
        value={height}
        onChange={(event) => setHeight(Number(event.target.value))}
        aria-label="Resolução da exportação"
        disabled={busy}
      >
        <option value={1080}>1080p</option>
        <option value={720}>720p</option>
      </select>

      <Button size="sm" onClick={run} disabled={!canExport} data-testid="export-button">
        {busy ? (
          <Loader2 className="mr-1 size-4 animate-spin" />
        ) : (
          <Download className="mr-1 size-4" />
        )}
        {busy ? `${Math.round(progress * 100)}%` : "Exportar"}
      </Button>

      {busy ? (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => abortRef.current?.abort()}
          title="Cancelar exportação"
        >
          Cancelar
        </Button>
      ) : null}

      {result ? (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => downloadBlob(result.blob, result.name)}
          data-testid="download-button"
        >
          Baixar
        </Button>
      ) : null}

      <span className="text-[11px] text-muted-foreground" role="status" data-testid="export-status">
        {message}
      </span>
    </div>
  );
}
