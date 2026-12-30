import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Headphones,
  Pause,
  Play,
  Repeat,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatTime } from "@/lib/editor/project";
import { cn } from "@/lib/utils";

export const PREVIEW_RATES = [0.25, 0.5, 1, 1.5, 2] as const;

interface TransportBarProps {
  time: number;
  duration: number;
  playing: boolean;
  rate: number;
  loop: boolean;
  audioOnly: boolean;
  hasSelection: boolean;
  selectionLabel: string | null;
  canGoBack: boolean;
  canGoForward: boolean;
  onPlayPause: () => void;
  onSeek: (time: number) => void;
  onRate: (rate: number) => void;
  onToggleLoop: () => void;
  onToggleAudioOnly: () => void;
  onPlaySelection: () => void;
  onPreviousCut: () => void;
  onNextCut: () => void;
}

/**
 * Barra de transporte (A25, A26): tocar, pular cortes, loop de trecho,
 * velocidade da prévia e modo só áudio. Nada daqui entra na exportação.
 */
export function TransportBar({
  time,
  duration,
  playing,
  rate,
  loop,
  audioOnly,
  hasSelection,
  selectionLabel,
  canGoBack,
  canGoForward,
  onPlayPause,
  onSeek,
  onRate,
  onToggleLoop,
  onToggleAudioOnly,
  onPlaySelection,
  onPreviousCut,
  onNextCut,
}: TransportBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border bg-card px-3 py-2">
      <Button
        size="sm"
        onClick={onPlayPause}
        disabled={duration === 0}
        data-testid="play-button"
        title="Reproduzir (espaço)"
      >
        {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
      </Button>

      <div className="flex items-center gap-0.5" role="group" aria-label="Navegação rápida">
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onSeek(0)}
          title="Ir ao início"
          aria-label="Ir ao início"
          data-testid="go-start"
        >
          <ChevronsLeft className="size-4" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={onPreviousCut}
          disabled={!canGoBack}
          title="Corte anterior"
          aria-label="Corte anterior"
          data-testid="previous-cut"
        >
          <ChevronLeft className="size-4" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={onNextCut}
          disabled={!canGoForward}
          title="Próximo corte"
          aria-label="Próximo corte"
          data-testid="next-cut"
        >
          <ChevronRight className="size-4" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onSeek(duration)}
          disabled={duration === 0}
          title="Ir ao fim"
          aria-label="Ir ao fim"
          data-testid="go-end"
        >
          <ChevronsRight className="size-4" />
        </Button>
      </div>

      <span className="font-mono text-xs text-muted-foreground" data-testid="time-display">
        {formatTime(time)} / {formatTime(duration)}
      </span>

      <Button
        size="sm"
        variant={loop ? "secondary" : "ghost"}
        onClick={onToggleLoop}
        aria-pressed={loop}
        title={hasSelection ? "Loop do trecho selecionado" : "Loop do projeto"}
        data-testid="loop-toggle"
      >
        <Repeat className="mr-1 size-3.5" />
        Loop
      </Button>

      <Button
        size="sm"
        variant={audioOnly ? "secondary" : "ghost"}
        onClick={onToggleAudioOnly}
        aria-pressed={audioOnly}
        title="Ouvir só o áudio"
        data-testid="audio-only-toggle"
      >
        <Headphones className="mr-1 size-3.5" />
        Só áudio
      </Button>

      <Button
        size="sm"
        variant="ghost"
        onClick={onPlaySelection}
        disabled={!hasSelection}
        title="Reproduzir só a seleção"
        data-testid="play-selection"
      >
        <Play className="mr-1 size-3.5" />
        Tocar seleção
      </Button>

      <label className="flex items-center gap-1 text-xs text-muted-foreground">
        Velocidade
        <select
          value={rate}
          onChange={(event) => onRate(Number(event.target.value))}
          className="rounded-md border border-input bg-background px-1.5 py-1 text-xs text-foreground"
          aria-label="Velocidade da prévia"
          data-testid="rate-select"
        >
          {PREVIEW_RATES.map((value) => (
            <option key={value} value={value}>
              {value}×
            </option>
          ))}
        </select>
      </label>

      {selectionLabel ? (
        <span className={cn("truncate text-[11px] text-muted-foreground")}>{selectionLabel}</span>
      ) : null}
    </div>
  );
}
