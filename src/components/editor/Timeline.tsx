import { useEffect, useRef, useState } from "react";
import {
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  ListChecks,
  Magnet,
  Scissors,
  Trash2,
  Volume2,
  VolumeX,
  Waves,
} from "lucide-react";

import { MarkerEditor, MarkerFlags } from "@/components/editor/Markers";
import { TimelineClip } from "@/components/editor/TimelineClip";
import type { ClipArt } from "@/components/editor/useClipArt";
import { Button } from "@/components/ui/button";
import { moveClips } from "@/lib/editor/batch";
import { adjacentMarker } from "@/lib/editor/markers";
import { formatTime, projectDuration, snapTime } from "@/lib/editor/project";
import { moveClip, trimClip } from "@/lib/editor/operations";
import type { Marker, Project, Track } from "@/lib/editor/types";
import { cn } from "@/lib/utils";

type DragState =
  | {
      mode: "move";
      clipId: string;
      ids: string[];
      base: Project;
      startX: number;
      startStart: number;
    }
  | { mode: "box"; startX: number; startY: number; x: number; y: number }
  | { mode: "trim-start" | "trim-end"; clipId: string; base: Project; startX: number }
  | { mode: "seek" };

interface TimelineProps {
  project: Project;
  time: number;
  selectedIds: string[];
  clipArt: Record<string, ClipArt>;
  multiSelect: boolean;
  zoom: number;
  snapEnabled: boolean;
  ripple: boolean;
  onSeek: (time: number) => void;
  onSelect: (ids: string[]) => void;
  onDraft: (next: Project) => void;
  onCommitDraft: (label: string) => void;
  onApply: (next: Project, label: string) => void;
  onSplit: () => void;
  onDelete: () => void;
  onAddMarker: () => void;
  onToggleMultiSelect: () => void;
  onToggleSnap: () => void;
  onToggleRipple: () => void;
  onZoom: (zoom: number) => void;
  onTrackPatch: (trackId: string, patch: Partial<Track>) => void;
}

const ROW_HEIGHT: Record<Track["kind"], number> = {
  video: 56,
  overlay: 48,
  text: 36,
  audio: 40,
};

function trackIdAtPoint(x: number, y: number): string | null {
  const element = document.elementFromPoint(x, y);
  const row = element?.closest("[data-track-id]");
  return row?.getAttribute("data-track-id") ?? null;
}

export function Timeline({
  project,
  time,
  selectedIds,
  clipArt,
  multiSelect,
  zoom,
  snapEnabled,
  ripple,
  onSeek,
  onSelect,
  onDraft,
  onCommitDraft,
  onApply,
  onSplit,
  onDelete,
  onAddMarker,
  onToggleMultiSelect,
  onToggleSnap,
  onToggleRipple,
  onZoom,
  onTrackPatch,
}: TimelineProps) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  dragRef.current = drag;
  const [markerId, setMarkerId] = useState<string | null>(null);
  const markers = project.markers ?? [];
  const activeMarker = markers.find((marker) => marker.id === markerId);

  const goToMarker = (marker: Marker | undefined) => {
    if (!marker) return;
    setMarkerId(marker.id);
    onSeek(marker.time);
  };

  const duration = projectDuration(project);
  const contentSeconds = Math.max(duration + 6, 24);
  const contentWidth = Math.max(320, contentSeconds * zoom);
  const labelWidth = 112;

  useEffect(() => {
    if (!drag) return;

    const handleMove = (event: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;

      if (current.mode === "seek") {
        const ruler = document.querySelector<HTMLElement>("[data-timeline-ruler]");
        if (!ruler) return;
        const rect = ruler.getBoundingClientRect();
        onSeek(Math.max(0, (event.clientX - rect.left) / zoom));
        return;
      }

      if (current.mode === "box") {
        const next = { ...current, x: event.clientX, y: event.clientY };
        dragRef.current = next;
        setDrag(next);
        return;
      }

      const delta = (event.clientX - current.startX) / zoom;

      if (current.mode === "move") {
        let start = Math.max(0, current.startStart + delta);
        if (snapEnabled) {
          const others = current.base.clips.filter((item) => !current.ids.includes(item.id));
          start = snapTime({ ...current.base, clips: others }, start, { threshold: 0.12 });
        }
        // Em grupo, o bloco anda só no tempo; sozinho, também troca de trilha.
        if (current.ids.length > 1) {
          onDraft(moveClips(current.base, current.ids, start - current.startStart));
          return;
        }
        const clip = current.base.clips.find((item) => item.id === current.clipId);
        const targetTrack = trackIdAtPoint(event.clientX, event.clientY) ?? clip?.trackId;
        if (!targetTrack) return;
        onDraft(moveClip(current.base, current.clipId, { start, trackId: targetTrack }));
        return;
      }

      onDraft(
        trimClip(
          current.base,
          current.clipId,
          current.mode === "trim-start" ? "start" : "end",
          delta,
        ),
      );
    };

    const handleUp = (event: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
      if (current.mode === "box") {
        const left = Math.min(current.startX, event.clientX);
        const right = Math.max(current.startX, event.clientX);
        const top = Math.min(current.startY, event.clientY);
        const bottom = Math.max(current.startY, event.clientY);
        if (right - left > 4 || bottom - top > 4) {
          const hit = Array.from(document.querySelectorAll<HTMLElement>("[data-clip-id]"))
            .filter((element) => {
              const rect = element.getBoundingClientRect();
              return (
                rect.left < right && rect.right > left && rect.top < bottom && rect.bottom > top
              );
            })
            .map((element) => element.dataset["clipId"]!);
          onSelect(hit);
        } else {
          const ruler = document.querySelector<HTMLElement>("[data-timeline-ruler]");
          onSelect([]);
          if (ruler) {
            onSeek(Math.max(0, (current.startX - ruler.getBoundingClientRect().left) / zoom));
          }
        }
      } else if (current.mode !== "seek") {
        onCommitDraft(current.mode === "move" ? "Mover clipe" : "Aparar clipe");
      }
      setDrag(null);
    };

    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };
  }, [drag, zoom, snapEnabled, onSeek, onSelect, onDraft, onCommitDraft]);

  const tickStep = zoom >= 90 ? 1 : zoom >= 45 ? 2 : 5;
  const ticks: number[] = [];
  for (let second = 0; second <= contentSeconds; second += tickStep) ticks.push(second);

  return (
    <section className="flex flex-col border-t border-border bg-card" aria-label="Linha do tempo">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <span className="text-xs font-semibold">Linha do tempo</span>
        <span className="text-xs text-muted-foreground" data-testid="timeline-duration">
          {formatTime(duration)}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-1">
          <Button
            size="sm"
            variant={snapEnabled ? "secondary" : "ghost"}
            onClick={onToggleSnap}
            aria-pressed={snapEnabled}
            title="Ímã: encaixa em cortes e bordas"
          >
            <Magnet className="mr-1 size-3.5" />
            Ímã
          </Button>
          <Button
            size="sm"
            variant={ripple ? "secondary" : "ghost"}
            onClick={onToggleRipple}
            aria-pressed={ripple}
            title="Ripple: fecha o buraco ao excluir"
          >
            <Waves className="mr-1 size-3.5" />
            Ripple
          </Button>
          <Button size="sm" variant="ghost" onClick={onSplit} title="Dividir no playhead (S)">
            <Scissors className="mr-1 size-3.5" />
            Dividir
          </Button>
          <Button
            size="sm"
            variant={multiSelect ? "secondary" : "ghost"}
            onClick={onToggleMultiSelect}
            aria-pressed={multiSelect}
            title="Selecionar vários (ou Ctrl/Shift + clique)"
          >
            <ListChecks className="mr-1 size-3.5" />
            Vários
          </Button>
          <Button size="sm" variant="ghost" onClick={onAddMarker} title="Marcar no playhead (M)">
            <BookmarkPlus className="mr-1 size-3.5" />
            Marcador
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => goToMarker(adjacentMarker(project, time, -1))}
            disabled={!adjacentMarker(project, time, -1)}
            title="Marcador anterior"
            aria-label="Marcador anterior"
          >
            <ChevronLeft className="size-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => goToMarker(adjacentMarker(project, time, 1))}
            disabled={!adjacentMarker(project, time, 1)}
            title="Próximo marcador"
            aria-label="Próximo marcador"
          >
            <ChevronRight className="size-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={onDelete}
            disabled={selectedIds.length === 0}
            title="Excluir clipe (Delete)"
          >
            <Trash2 className="mr-1 size-3.5" />
            Excluir
          </Button>
          <label className="ml-2 flex items-center gap-1 text-xs text-muted-foreground">
            Zoom
            <input
              type="range"
              min={20}
              max={200}
              step={5}
              value={zoom}
              onChange={(event) => onZoom(Number(event.target.value))}
              className="w-24 accent-primary"
              aria-label="Zoom da timeline"
            />
          </label>
        </div>
      </div>

      {activeMarker ? (
        <MarkerEditor project={project} marker={activeMarker} onApply={onApply} />
      ) : null}

      <div className="relative max-h-72 overflow-auto">
        <div style={{ width: labelWidth + contentWidth }} className="relative">
          <div className="sticky top-0 z-20 flex bg-card">
            <div className="shrink-0 border-r border-border" style={{ width: labelWidth }} />
            <div
              data-timeline-ruler
              className="relative h-7 shrink-0 cursor-pointer border-b border-border"
              style={{ width: contentWidth }}
              onPointerDown={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                onSeek(Math.max(0, (event.clientX - rect.left) / zoom));
                setDrag({ mode: "seek" });
              }}
            >
              {ticks.map((second) => (
                <span
                  key={second}
                  className="absolute top-0 h-full border-l border-border pl-1 text-[10px] text-muted-foreground"
                  style={{ left: second * zoom }}
                >
                  {formatTime(second)}
                </span>
              ))}
              <MarkerFlags markers={markers} zoom={zoom} onPick={goToMarker} />
            </div>
          </div>

          {project.tracks.map((track) => (
            <div key={track.id} className="flex border-b border-border/60">
              <div
                className="flex shrink-0 items-center gap-1 border-r border-border px-2 text-xs"
                style={{ width: labelWidth }}
              >
                <span className="min-w-0 flex-1 truncate">{track.name}</span>
                <button
                  type="button"
                  className="text-muted-foreground hover:text-foreground"
                  onClick={() => onTrackPatch(track.id, { hidden: !track.hidden })}
                  title={track.hidden ? "Mostrar trilha" : "Ocultar trilha"}
                  aria-label={track.hidden ? `Mostrar ${track.name}` : `Ocultar ${track.name}`}
                >
                  {track.hidden ? <EyeOff className="size-3" /> : <Eye className="size-3" />}
                </button>
                {track.kind === "audio" || track.kind === "video" || track.kind === "overlay" ? (
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground"
                    onClick={() => onTrackPatch(track.id, { muted: !track.muted })}
                    title={track.muted ? "Ativar som" : "Silenciar trilha"}
                    aria-label={
                      track.muted ? `Ativar som de ${track.name}` : `Silenciar ${track.name}`
                    }
                  >
                    {track.muted ? <VolumeX className="size-3" /> : <Volume2 className="size-3" />}
                  </button>
                ) : null}
              </div>

              <div
                data-track-id={track.id}
                className={cn(
                  "relative shrink-0",
                  track.hidden ? "opacity-40" : "",
                  track.kind === "video" ? "bg-secondary/40" : "bg-muted/40",
                )}
                style={{ width: contentWidth, height: ROW_HEIGHT[track.kind] }}
                onPointerDown={(event) => {
                  if (event.target !== event.currentTarget) return;
                  const { clientX: x, clientY: y } = event;
                  setDrag({ mode: "box", startX: x, startY: y, x, y });
                }}
              >
                {project.clips
                  .filter((clip) => clip.trackId === track.id)
                  .map((clip) => (
                    <TimelineClip
                      key={clip.id}
                      clip={clip}
                      asset={clip.type === "media" ? project.assets[clip.assetId] : undefined}
                      art={clip.type === "media" ? clipArt[clip.assetId] : undefined}
                      trackKind={track.kind}
                      zoom={zoom}
                      selected={selectedIds.includes(clip.id)}
                      onActivate={() => onSelect([clip.id])}
                      onPress={(event) => {
                        event.stopPropagation();
                        if (multiSelect || event.shiftKey || event.ctrlKey || event.metaKey) {
                          onSelect(
                            selectedIds.includes(clip.id)
                              ? selectedIds.filter((id) => id !== clip.id)
                              : [...selectedIds, clip.id],
                          );
                          return;
                        }
                        const ids = selectedIds.includes(clip.id) ? selectedIds : [clip.id];
                        onSelect(ids);
                        setDrag({
                          mode: "move",
                          clipId: clip.id,
                          ids,
                          base: project,
                          startX: event.clientX,
                          startStart: clip.start,
                        });
                      }}
                      onTrim={(edge, event) => {
                        event.stopPropagation();
                        onSelect([clip.id]);
                        setDrag({
                          mode: edge === "start" ? "trim-start" : "trim-end",
                          clipId: clip.id,
                          base: project,
                          startX: event.clientX,
                        });
                      }}
                    />
                  ))}
              </div>
            </div>
          ))}

          <div
            className="pointer-events-none absolute bottom-0 top-0 z-10 w-px bg-destructive"
            style={{ left: labelWidth + time * zoom }}
            data-testid="playhead"
          >
            <span className="absolute -left-1.5 -top-0 size-3 rounded-full bg-destructive" />
          </div>
        </div>
      </div>

      {drag?.mode === "box" ? (
        <div
          className="pointer-events-none fixed z-30 border border-primary bg-primary/20"
          style={{
            left: Math.min(drag.startX, drag.x),
            top: Math.min(drag.startY, drag.y),
            width: Math.abs(drag.x - drag.startX),
            height: Math.abs(drag.y - drag.startY),
          }}
        />
      ) : null}
    </section>
  );
}
