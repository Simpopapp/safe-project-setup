import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { MARKER_COLORS, removeMarker, updateMarker } from "@/lib/editor/markers";
import { formatTime } from "@/lib/editor/project";
import type { Marker, Project } from "@/lib/editor/types";
import { cn } from "@/lib/utils";

/** Bandeiras na régua. */
export function MarkerFlags({
  markers,
  zoom,
  onPick,
}: {
  markers: Marker[];
  zoom: number;
  onPick: (marker: Marker) => void;
}) {
  return markers.map((marker) => (
    <button
      key={marker.id}
      type="button"
      data-testid="marker-flag"
      className="absolute bottom-0 h-3.5 w-2.5 -translate-x-1/2 rounded-t-sm border border-background"
      style={{ left: marker.time * zoom, backgroundColor: marker.color }}
      title={marker.note || formatTime(marker.time)}
      aria-label={`Marcador em ${formatTime(marker.time)}${marker.note ? `: ${marker.note}` : ""}`}
      onPointerDown={(event) => {
        event.stopPropagation();
        onPick(marker);
      }}
      onClick={() => onPick(marker)}
    />
  ));
}

/** Nota e cor do marcador escolhido. */
export function MarkerEditor({
  project,
  marker,
  onApply,
}: {
  project: Project;
  marker: Marker;
  onApply: (next: Project, label: string) => void;
}) {
  const saveNote = (note: string) => {
    const next = updateMarker(project, marker.id, { note });
    if (next !== project) onApply(next, "Anotar marcador");
  };

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-1.5 text-xs">
      <span className="font-mono text-muted-foreground">{formatTime(marker.time)}</span>
      <input
        key={`${marker.id}-${marker.note}`}
        defaultValue={marker.note}
        placeholder="Nota do marcador"
        aria-label="Nota do marcador"
        className="min-w-0 flex-1 rounded-md border border-input bg-background px-2 py-1"
        onBlur={(event) => saveNote(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") saveNote(event.currentTarget.value);
        }}
      />
      {MARKER_COLORS.map((color) => (
        <button
          key={color}
          type="button"
          className={cn("size-4 rounded-full", color === marker.color ? "ring-2 ring-ring" : "")}
          style={{ backgroundColor: color }}
          aria-label={`Cor ${color}`}
          aria-pressed={color === marker.color}
          onClick={() => onApply(updateMarker(project, marker.id, { color }), "Cor do marcador")}
        />
      ))}
      <Button
        size="sm"
        variant="ghost"
        aria-label="Excluir marcador"
        title="Excluir marcador"
        onClick={() => onApply(removeMarker(project, marker.id), "Excluir marcador")}
      >
        <Trash2 className="size-3.5" />
      </Button>
    </div>
  );
}
