import { describe, expect, it } from "vitest";

import { clipRange, cutPoints, nextCut, playbackRange, previousCut } from "./navigation";
import { addMediaClip } from "./operations";
import { createProject } from "./project";
import type { MediaAsset, MediaClip, Project, Track } from "./types";

function videoAsset(id: string, duration: number): MediaAsset {
  return {
    id,
    name: `${id}.mp4`,
    kind: "video",
    duration,
    width: 1080,
    height: 1920,
    hasAudio: true,
  };
}

function track(project: Project, kind: Track["kind"]): Track {
  const found = project.tracks.find((item) => item.kind === kind);
  if (!found) throw new Error(`trilha ${kind} ausente`);
  return found;
}

/** Dois clipes encadeados: 0–5 e 5–8 na trilha de vídeo. */
function twoClips(): { project: Project; clips: MediaClip[] } {
  const base = createProject();
  const project: Project = { ...base, assets: { a1: videoAsset("a1", 10) } };
  let edited = addMediaClip(project, {
    assetId: "a1",
    trackId: track(project, "video").id,
    start: 0,
    duration: 5,
  });
  edited = addMediaClip(edited, {
    assetId: "a1",
    trackId: track(project, "video").id,
    start: 5,
    duration: 3,
  });
  return { project: edited, clips: edited.clips as MediaClip[] };
}

describe("cutPoints", () => {
  it("devolve as bordas de todos os clipes em ordem, sem repetir", () => {
    const { project } = twoClips();
    expect(cutPoints(project)).toEqual([0, 5, 8]);
  });

  it("inclui as bordas de trilhas diferentes", () => {
    const { project } = twoClips();
    const withOverlay = addMediaClip(project, {
      assetId: "a1",
      trackId: track(project, "overlay").id,
      start: 2,
      duration: 1,
    });
    expect(cutPoints(withOverlay)).toEqual([0, 2, 3, 5, 8]);
  });
});

describe("previousCut / nextCut", () => {
  it("encontra o corte anterior e o próximo em relação ao playhead", () => {
    const { project } = twoClips();
    expect(previousCut(project, 6)).toBeCloseTo(5);
    expect(previousCut(project, 8)).toBeCloseTo(5);
    expect(nextCut(project, 6)).toBeCloseTo(8);
    expect(nextCut(project, 0)).toBeCloseTo(5);
  });

  it("não devolve nada nos extremos", () => {
    const { project } = twoClips();
    expect(previousCut(project, 0)).toBeUndefined();
    expect(nextCut(project, 8)).toBeUndefined();
  });
});

describe("clipRange", () => {
  it("devolve o trecho coberto pela seleção", () => {
    const { project, clips } = twoClips();
    const range = clipRange(
      project,
      clips.map((clip) => clip.id),
    );
    expect(range?.start).toBeCloseTo(0);
    expect(range?.end).toBeCloseTo(8);
  });

  it("devolve só o clipe escolhido e nada quando a seleção está vazia", () => {
    const { project, clips } = twoClips();
    const range = clipRange(project, [clips[1]!.id]);
    expect(range?.start).toBeCloseTo(5);
    expect(range?.end).toBeCloseTo(8);
    expect(clipRange(project, [])).toBeNull();
    expect(clipRange(project, ["inexistente"])).toBeNull();
  });
});

describe("playbackRange", () => {
  it("usa o trecho escolhido ou a timeline inteira", () => {
    const { project } = twoClips();
    expect(playbackRange(project, { start: 2, end: 3 })).toEqual({ start: 2, end: 3 });
    expect(playbackRange(project, null)).toEqual({ start: 0, end: 8 });
  });
});
