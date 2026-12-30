import { describe, expect, it } from "vitest";

import { deleteClips, duplicateClips, moveClips } from "./batch";
import { commit, createHistory, undo } from "./history";
import { addMarker, adjacentMarker, removeMarker, updateMarker } from "./markers";
import { addTextClip } from "./operations";
import { createProject, snapTime } from "./project";

function threeClips() {
  let project = createProject();
  for (const start of [0, 2, 4]) {
    project = addTextClip(project, { text: `t${start}`, start, duration: 2 });
  }
  return { project, ids: project.clips.map((clip) => clip.id) };
}

const starts = (project: ReturnType<typeof createProject>) =>
  project.clips.map((clip) => clip.start);

describe("ações em lote", () => {
  it("exclui vários em um único passo de desfazer", () => {
    const { project, ids } = threeClips();
    const history = commit(
      createHistory(project),
      deleteClips(project, ids.slice(0, 2), true),
      "Excluir 2 clipes",
    );
    expect(starts(history.present)).toEqual([0]);
    expect(undo(history).present.clips).toHaveLength(3);
  });

  it("duplica o bloco preservando o arranjo", () => {
    const { project, ids } = threeClips();
    const result = duplicateClips(project, ids.slice(0, 2));
    expect(result.ids).toHaveLength(2);
    expect(starts(result.project).slice(3)).toEqual([4, 6]);
  });

  it("move o bloco sem passar de zero", () => {
    const { project, ids } = threeClips();
    expect(starts(moveClips(project, ids.slice(1), -5))).toEqual([0, 0, 2]);
  });
});

describe("marcadores", () => {
  it("adiciona em ordem, anota, navega e remove", () => {
    let project = addMarker(addMarker(createProject(), 3), 1);
    expect(addMarker(project, 1)).toBe(project);
    const [first, second] = project.markers!;
    project = updateMarker(project, first!.id, { note: "batida" });
    expect(adjacentMarker(project, 0, 1)?.note).toBe("batida");
    expect(adjacentMarker(project, 3, -1)?.id).toBe(first!.id);
    expect(removeMarker(project, second!.id).markers).toHaveLength(1);
  });

  it("o ímã encaixa no marcador", () => {
    expect(snapTime(addMarker(createProject(), 2.5), 2.45)).toBe(2.5);
  });
});
