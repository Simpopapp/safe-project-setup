import type { PointerEvent } from "react";

import type { ClipArt } from "@/components/editor/useClipArt";
import { PEAKS_PER_SECOND } from "@/lib/editor/clip-art";
import { formatTime } from "@/lib/editor/project";
import type { Clip, MediaAsset, Track } from "@/lib/editor/types";
import { cn } from "@/lib/utils";

const TILE_WIDTH = 32;

function Frames({ clip, art, zoom }: { clip: Clip; art: ClipArt; zoom: number }) {
  if (art.frames.length === 0) return null;
  const count = Math.ceil((clip.duration * zoom) / TILE_WIDTH);
  return (
    <span className="pointer-events-none absolute inset-0 flex" data-testid="clip-thumbnails">
      {Array.from({ length: count }, (_, index) => {
        const time = clip.inPoint + (index * TILE_WIDTH) / zoom;
        const frame = [...art.frames].reverse().find((item) => item.time <= time) ?? art.frames[0]!;
        return (
          <img
            key={index}
            src={frame.src}
            alt=""
            draggable={false}
            className="h-full shrink-0 object-cover opacity-80"
            style={{ width: TILE_WIDTH }}
          />
        );
      })}
    </span>
  );
}

function Waveform({ clip, peaks }: { clip: Clip; peaks: number[] }) {
  const slice = peaks.slice(
    Math.floor(clip.inPoint * PEAKS_PER_SECOND),
    Math.ceil((clip.inPoint + clip.duration) * PEAKS_PER_SECOND),
  );
  if (slice.length === 0) return null;
  const step = Math.ceil(slice.length / 600);
  let path = "";
  for (let i = 0, x = 0; i < slice.length; i += step, x += 1) {
    const height = Math.max(0.04, Math.max(...slice.slice(i, i + step)));
    path += `M${x + 0.5} ${1 - height}V1`;
  }
  return (
    <svg
      className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 w-full text-foreground/60"
      viewBox={`0 0 ${Math.ceil(slice.length / step)} 1`}
      preserveAspectRatio="none"
      data-testid="clip-waveform"
    >
      <path d={path} stroke="currentColor" strokeWidth={0.8} fill="none" />
    </svg>
  );
}

interface TimelineClipProps {
  clip: Clip;
  asset: MediaAsset | undefined;
  art: ClipArt | undefined;
  trackKind: Track["kind"];
  zoom: number;
  selected: boolean;
  onPress: (event: PointerEvent) => void;
  onActivate: () => void;
  onTrim: (edge: "start" | "end", event: PointerEvent) => void;
}

export function TimelineClip({
  clip,
  asset,
  art,
  trackKind,
  zoom,
  selected,
  onPress,
  onActivate,
  onTrim,
}: TimelineClipProps) {
  const base = clip.type === "text" ? clip.text || "Texto" : (asset?.name ?? "Clipe");
  const frozen = clip.type === "media" && clip.freeze === true;
  const label = frozen ? `${base} · congelado` : base;
  return (
    <div
      data-testid={`clip-${clip.id}`}
      data-clip-id={clip.id}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${label} em ${formatTime(clip.start)}`}
      className={cn(
        "absolute bottom-1 top-1 flex cursor-grab items-center overflow-hidden rounded-md border text-[11px]",
        clip.type === "text"
          ? "border-chart-4/60 bg-chart-4/20"
          : trackKind === "audio"
            ? "border-chart-2/60 bg-chart-2/20"
            : "border-primary/50 bg-primary/15",
        selected ? "ring-2 ring-ring" : "",
        clip.locked ? "cursor-not-allowed opacity-70" : "",
      )}
      style={{ left: clip.start * zoom, width: Math.max(10, clip.duration * zoom) }}
      onPointerDown={onPress}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onActivate();
        }
      }}
    >
      {art && trackKind !== "audio" ? <Frames clip={clip} art={art} zoom={zoom} /> : null}
      {art ? <Waveform clip={clip} peaks={art.peaks} /> : null}
      <span className="pointer-events-none relative max-w-full truncate rounded bg-background/70 px-1.5">
        {label}
      </span>
      <span
        role="presentation"
        className="absolute inset-y-0 left-0 w-1.5 cursor-ew-resize bg-foreground/30"
        onPointerDown={(event) => onTrim("start", event)}
      />
      <span
        role="presentation"
        className="absolute inset-y-0 right-0 w-1.5 cursor-ew-resize bg-foreground/30"
        onPointerDown={(event) => onTrim("end", event)}
      />
    </div>
  );
}
