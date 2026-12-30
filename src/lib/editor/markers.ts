/** Marcadores (A24): operações puras, para entrarem no histórico como o resto. */

import type { Marker, Project } from "./types";

export const MARKER_COLORS = ["#f59e0b", "#ef4444", "#22c55e", "#3b82f6"] as const;

const EPSILON = 0.01;

function withMarkers(project: Project, markers: Marker[]): Project {
  const sorted = [...markers].sort((a, b) => a.time - b.time);
  return { ...project, markers: sorted, updatedAt: Date.now() };
}

/** Não empilha dois marcadores no mesmo instante. */
export function addMarker(project: Project, time: number): Project {
  const markers = project.markers ?? [];
  const at = Math.max(0, time);
  if (markers.some((marker) => Math.abs(marker.time - at) < EPSILON)) return project;
  const marker: Marker = {
    id: `marker-${crypto.randomUUID().slice(0, 8)}`,
    time: at,
    color: MARKER_COLORS[0],
    note: "",
  };
  return withMarkers(project, [...markers, marker]);
}

export function updateMarker(
  project: Project,
  id: string,
  patch: Partial<Pick<Marker, "color" | "note">>,
): Project {
  const markers = project.markers ?? [];
  const current = markers.find((marker) => marker.id === id);
  if (!current) return project;
  const next = { ...current, ...patch };
  if (next.color === current.color && next.note === current.note) return project;
  return withMarkers(
    project,
    markers.map((marker) => (marker.id === id ? next : marker)),
  );
}

export function removeMarker(project: Project, id: string): Project {
  const markers = project.markers ?? [];
  if (!markers.some((marker) => marker.id === id)) return project;
  return withMarkers(
    project,
    markers.filter((marker) => marker.id !== id),
  );
}

/** Marcador anterior (-1) ou próximo (1) em relação ao tempo atual. */
export function adjacentMarker(
  project: Project,
  time: number,
  direction: -1 | 1,
): Marker | undefined {
  const markers = project.markers ?? [];
  return direction === 1
    ? markers.find((marker) => marker.time > time + EPSILON)
    : [...markers].reverse().find((marker) => marker.time < time - EPSILON);
}
