import { describe, expect, it } from "vitest";

import { buildFramePlan } from "./frame";
import { addMediaClip, addTextClip, freezeFrame, updateMediaClip } from "./operations";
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

function setup(): { project: Project; videoTrack: Track; overlayTrack: Track } {
  const base = createProject();
  const project: Project = {
    ...base,
    assets: { a1: videoAsset("a1", 10), a2: videoAsset("a2", 10) },
  };
  const videoTrack = project.tracks.find((item) => item.kind === "video")!;
  const overlayTrack = project.tracks.find((item) => item.kind === "overlay")!;
  return { project, videoTrack, overlayTrack };
}

describe("buildFramePlan", () => {
  it("mostra o clipe ativo no instante pedido", () => {
    const { project, videoTrack } = setup();
    const withClip = addMediaClip(project, { assetId: "a1", trackId: videoTrack.id, start: 2 });
    const plan = buildFramePlan(withClip, 4);

    expect(plan.layers).toHaveLength(1);
    const layer = plan.layers[0];
    expect(layer?.kind).toBe("media");
    if (layer?.kind === "media") {
      expect(layer.asset.id).toBe("a1");
      expect(layer.sourceTime).toBeCloseTo(2);
      expect(layer.opacity).toBe(1);
    }
  });

  it("não desenha nada fora da duração dos clipes", () => {
    const { project, videoTrack } = setup();
    const withClip = addMediaClip(project, { assetId: "a1", trackId: videoTrack.id, start: 2 });
    expect(buildFramePlan(withClip, 0).layers).toHaveLength(0);
    expect(buildFramePlan(withClip, 40).layers).toHaveLength(0);
  });

  it("respeita a ordem das trilhas: sobreposição desenha sobre o vídeo", () => {
    const { project, videoTrack, overlayTrack } = setup();
    let edited = addMediaClip(project, { assetId: "a1", trackId: videoTrack.id, start: 0 });
    edited = addMediaClip(edited, { assetId: "a2", trackId: overlayTrack.id, start: 0 });

    const plan = buildFramePlan(edited, 1);
    expect(plan.layers).toHaveLength(2);
    expect(plan.layers.map((layer) => (layer.kind === "media" ? layer.asset.id : "text"))).toEqual([
      "a1",
      "a2",
    ]);
  });

  it("omite trilhas ocultas e trilhas de áudio", () => {
    const { project, videoTrack } = setup();
    let edited = addMediaClip(project, { assetId: "a1", trackId: videoTrack.id, start: 0 });
    edited = {
      ...edited,
      tracks: edited.tracks.map((track) =>
        track.kind === "video" ? { ...track, hidden: true } : track,
      ),
    };
    expect(buildFramePlan(edited, 1).layers).toHaveLength(0);

    const audioTrack = project.tracks.find((item) => item.kind === "audio")!;
    const withAudio = addMediaClip(project, { assetId: "a1", trackId: audioTrack.id, start: 0 });
    expect(buildFramePlan(withAudio, 1).layers).toHaveLength(0);
  });

  it("faz a transição de entrada misturar o clipe anterior com o atual", () => {
    const { project, videoTrack } = setup();
    let edited = addMediaClip(project, {
      assetId: "a1",
      trackId: videoTrack.id,
      start: 0,
      duration: 5,
    });
    edited = addMediaClip(edited, { assetId: "a2", trackId: videoTrack.id, start: 5, duration: 5 });
    const second = edited.clips.find((clip) => clip.start === 5) as MediaClip;
    edited = updateMediaClip(edited, second.id, { transition: "fade", transitionDuration: 2 });

    const halfway = buildFramePlan(edited, 6);
    expect(halfway.layers).toHaveLength(2);
    const [tail, current] = halfway.layers;
    expect(tail?.kind).toBe("media");
    if (tail?.kind === "media") expect(tail.asset.id).toBe("a1");
    if (current?.kind === "media") {
      expect(current.asset.id).toBe("a2");
      expect(current.opacity).toBeCloseTo(0.5);
    }
  });

  it("desliza o clipe novo durante a transição", () => {
    const { project, videoTrack } = setup();
    let edited = addMediaClip(project, {
      assetId: "a1",
      trackId: videoTrack.id,
      start: 0,
      duration: 5,
    });
    edited = addMediaClip(edited, { assetId: "a2", trackId: videoTrack.id, start: 5, duration: 5 });
    const second = edited.clips.find((clip) => clip.start === 5) as MediaClip;
    edited = updateMediaClip(edited, second.id, { transition: "deslizar", transitionDuration: 1 });

    const layer = buildFramePlan(edited, 5.5).layers.at(-1);
    if (layer?.kind === "media") expect(layer.slide).toBeCloseTo(-0.5);
  });

  it("congela o quadro: o instante da fonte não anda com a timeline", () => {
    const { project, videoTrack } = setup();
    const withClip = addMediaClip(project, { assetId: "a1", trackId: videoTrack.id, start: 0 });
    const clip = withClip.clips[0] as MediaClip;
    const frozen = freezeFrame(withClip, clip.id, 4, 2);
    const held = frozen.clips.find((item) => item.type === "media" && item.freeze);
    expect(held).toBeDefined();

    const first = buildFramePlan(frozen, 4.1).layers.find(
      (layer) => layer.kind === "media" && layer.clip.freeze,
    );
    const later = buildFramePlan(frozen, 5.9).layers.find(
      (layer) => layer.kind === "media" && layer.clip.freeze,
    );
    if (first?.kind === "media" && later?.kind === "media") {
      expect(first.sourceTime).toBeCloseTo(4);
      expect(later.sourceTime).toBeCloseTo(4);
    }
  });

  it("desenha texto por cima da composição", () => {
    const { project, videoTrack } = setup();
    let edited = addMediaClip(project, { assetId: "a1", trackId: videoTrack.id, start: 0 });
    edited = addTextClip(edited, { text: "Legenda", start: 0, duration: 2 });

    const plan = buildFramePlan(edited, 1);
    expect(plan.layers).toHaveLength(2);
    const text = plan.layers.at(-1);
    expect(text?.kind).toBe("text");
    if (text?.kind === "text") expect(text.clip.text).toBe("Legenda");
  });
});
