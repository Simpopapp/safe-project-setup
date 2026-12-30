/**
 * Ações em lote (A06). Cada uma devolve um único projeto novo, então o
 * histórico a registra como um só passo de desfazer.
 */

import { deleteClip, duplicateClip, updateMediaClip, type MediaClipPatch } from "./operations";
import type { Clip, Project } from "./types";

function editable(project: Project, ids: string[]): Clip[] {
  return project.clips.filter((clip) => ids.includes(clip.id) && !clip.locked);
}

export function deleteClips(project: Project, ids: string[], ripple: boolean): Project {
  return editable(project, ids).reduce(
    (current, clip) => deleteClip(current, clip.id, ripple),
    project,
  );
}

/** As cópias entram depois do bloco selecionado, mantendo o arranjo entre elas. */
export function duplicateClips(
  project: Project,
  ids: string[],
): { project: Project; ids: string[] } {
  const selected = editable(project, ids);
  if (selected.length === 0) return { project, ids: [] };

  const first = Math.min(...selected.map((clip) => clip.start));
  const span = Math.max(...selected.map((clip) => clip.start + clip.duration)) - first;
  const created: string[] = [];
  let next = project;
  for (const clip of selected) {
    next = duplicateClip(next, clip.id);
    const copy = next.clips.at(-1)!;
    created.push(copy.id);
    next = {
      ...next,
      clips: [...next.clips.slice(0, -1), { ...copy, start: clip.start + span }],
    };
  }
  return { project: next, ids: created };
}

/** Desloca o bloco inteiro, sem deixar nenhum clipe começar antes de zero. */
export function moveClips(project: Project, ids: string[], delta: number): Project {
  const selected = editable(project, ids);
  if (selected.length === 0) return project;
  const shift = Math.max(delta, -Math.min(...selected.map((clip) => clip.start)));
  if (shift === 0) return project;
  return {
    ...project,
    clips: project.clips.map((clip) =>
      selected.includes(clip) ? { ...clip, start: clip.start + shift } : clip,
    ),
    updatedAt: Date.now(),
  };
}

export function updateMediaClips(project: Project, ids: string[], patch: MediaClipPatch): Project {
  return ids.reduce((current, id) => updateMediaClip(current, id, patch), project);
}
