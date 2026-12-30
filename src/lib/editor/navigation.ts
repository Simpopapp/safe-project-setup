/**
 * Navegação rápida (A25).
 *
 * Os "cortes" são as bordas de todos os clipes: é onde a imagem muda, então é
 * onde o usuário quer pular. Tudo aqui é leitura do projeto — nada muda o
 * projeto, e por isso não entra no histórico.
 */

import { projectDuration } from "./project";
import type { Project } from "./types";

const EPSILON = 0.01;

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export interface TimeRange {
  start: number;
  end: number;
}

/** Bordas de todos os clipes, ordenadas e sem repetição. */
export function cutPoints(project: Project): number[] {
  const times = new Set<number>();
  for (const clip of project.clips) {
    times.add(round(clip.start));
    times.add(round(clip.start + clip.duration));
  }
  return [...times].sort((a, b) => a - b);
}

/** Corte imediatamente antes do instante dado. */
export function previousCut(project: Project, time: number): number | undefined {
  return cutPoints(project)
    .reverse()
    .find((point) => point < time - EPSILON);
}

/** Próximo corte depois do instante dado. */
export function nextCut(project: Project, time: number): number | undefined {
  return cutPoints(project).find((point) => point > time + EPSILON);
}

/** Trecho ocupado pelos clipes indicados; `null` quando não há seleção válida. */
export function clipRange(project: Project, ids: string[]): TimeRange | null {
  const clips = project.clips.filter((clip) => ids.includes(clip.id));
  if (clips.length === 0) return null;
  const start = Math.min(...clips.map((clip) => clip.start));
  const end = Math.max(...clips.map((clip) => clip.start + clip.duration));
  if (end - start < EPSILON) return null;
  return { start, end };
}

/** Limites da reprodução: o trecho escolhido ou a timeline inteira. */
export function playbackRange(project: Project, range: TimeRange | null): TimeRange {
  return range ?? { start: 0, end: projectDuration(project) };
}
