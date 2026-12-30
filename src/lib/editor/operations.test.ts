import { describe, expect, it } from "vitest";

import {
  addMediaClip,
  addTextClip,
  canPlace,
  deleteClip,
  detachAudio,
  freezeFrame,
  moveClip,
  splitAllAt,
  splitClip,
  trimClip,
} from "./operations";
import { createProject, projectDuration, snapTime } from "./project";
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

function audioAsset(id: string, duration: number): MediaAsset {
  return { id, name: `${id}.mp3`, kind: "audio", duration, width: 0, height: 0, hasAudio: true };
}

function withAssets(project: Project, assets: MediaAsset[]): Project {
  const map: Record<string, MediaAsset> = { ...project.assets };
  for (const asset of assets) map[asset.id] = asset;
  return { ...project, assets: map };
}

function track(project: Project, kind: Track["kind"]): Track {
  const found = project.tracks.find((item) => item.kind === kind);
  if (!found) throw new Error(`trilha ${kind} ausente`);
  return found;
}

function onlyClip(project: Project): MediaClip {
  const clip = project.clips[0];
  if (!clip || clip.type !== "media") throw new Error("clipe de mídia esperado");
  return clip;
}

describe("addMediaClip", () => {
  it("coloca o clipe na trilha de vídeo com a duração do ativo", () => {
    const base = withAssets(createProject(), [videoAsset("a1", 12)]);
    const project = addMediaClip(base, {
      assetId: "a1",
      trackId: track(base, "video").id,
      start: 3,
    });
    const clip = onlyClip(project);

    expect(clip.start).toBe(3);
    expect(clip.duration).toBe(12);
    expect(clip.inPoint).toBe(0);
  });

  it("recusa áudio na trilha de vídeo e mídia na trilha de texto", () => {
    const base = withAssets(createProject(), [audioAsset("s1", 30), videoAsset("a1", 5)]);
    expect(canPlace("audio", track(base, "video"))).toBe(false);
    expect(canPlace("video", track(base, "text"))).toBe(false);
    expect(canPlace("audio", track(base, "audio"))).toBe(true);

    const rejected = addMediaClip(base, {
      assetId: "s1",
      trackId: track(base, "video").id,
      start: 0,
    });
    expect(rejected).toBe(base);
  });
});

describe("trimClip", () => {
  it("apara o fim sem passar além da mídia de origem", () => {
    const base = withAssets(createProject(), [videoAsset("a1", 10)]);
    const added = addMediaClip(base, { assetId: "a1", trackId: track(base, "video").id, start: 0 });
    const clip = onlyClip(added);

    const shortened = trimClip(added, clip.id, "end", -3);
    expect(onlyClip(shortened).duration).toBeCloseTo(7);

    const stretched = trimClip(added, clip.id, "end", 5);
    expect(onlyClip(stretched).duration).toBeCloseTo(10);
  });

  it("apara o início movendo o ponto de entrada da origem", () => {
    const base = withAssets(createProject(), [videoAsset("a1", 10)]);
    const added = addMediaClip(base, { assetId: "a1", trackId: track(base, "video").id, start: 2 });
    const clip = onlyClip(added);

    const trimmed = onlyClip(trimClip(added, clip.id, "start", 1));
    expect(trimmed.start).toBeCloseTo(3);
    expect(trimmed.inPoint).toBeCloseTo(1);
    expect(trimmed.duration).toBeCloseTo(9);
  });

  it("nunca deixa o clipe menor que o mínimo", () => {
    const base = withAssets(createProject(), [videoAsset("a1", 10)]);
    const added = addMediaClip(base, { assetId: "a1", trackId: track(base, "video").id, start: 0 });
    const clip = onlyClip(added);
    const squashed = onlyClip(trimClip(added, clip.id, "end", -50));
    expect(squashed.duration).toBeGreaterThan(0);
  });
});

describe("splitClip", () => {
  it("divide no playhead preservando a mídia de origem", () => {
    const base = withAssets(createProject(), [videoAsset("a1", 10)]);
    const added = addMediaClip(base, { assetId: "a1", trackId: track(base, "video").id, start: 0 });
    const clip = onlyClip(added);

    const split = splitClip(added, clip.id, 4);
    expect(split.clips).toHaveLength(2);

    const [left, right] = split.clips as MediaClip[];
    expect(left?.duration).toBeCloseTo(4);
    expect(right?.start).toBeCloseTo(4);
    expect(right?.inPoint).toBeCloseTo(4);
    expect(right?.duration).toBeCloseTo(6);
    expect(projectDuration(split)).toBeCloseTo(10);
  });

  it("não divide fora do clipe", () => {
    const base = withAssets(createProject(), [videoAsset("a1", 10)]);
    const added = addMediaClip(base, { assetId: "a1", trackId: track(base, "video").id, start: 0 });
    const clip = onlyClip(added);
    expect(splitClip(added, clip.id, 20)).toBe(added);
    expect(splitClip(added, clip.id, 0)).toBe(added);
  });

  it("divide todas as trilhas de uma vez", () => {
    let project = withAssets(createProject(), [videoAsset("a1", 10)]);
    project = addMediaClip(project, {
      assetId: "a1",
      trackId: track(project, "video").id,
      start: 0,
    });
    project = addMediaClip(project, {
      assetId: "a1",
      trackId: track(project, "overlay").id,
      start: 0,
    });

    const split = splitAllAt(project, 5);
    expect(split.clips).toHaveLength(4);
  });
});

describe("deleteClip", () => {
  function twoClips(): { project: Project; first: MediaClip; second: MediaClip } {
    let project = withAssets(createProject(), [videoAsset("a1", 5)]);
    project = addMediaClip(project, {
      assetId: "a1",
      trackId: track(project, "video").id,
      start: 0,
    });
    project = addMediaClip(project, {
      assetId: "a1",
      trackId: track(project, "video").id,
      start: 5,
    });
    const clips = project.clips as MediaClip[];
    return { project, first: clips[0]!, second: clips[1]! };
  }

  it("com ripple fecha o buraco e mantém a sincronia da trilha", () => {
    const { project, first, second } = twoClips();
    const result = deleteClip(project, first.id, true);
    expect(result.clips).toHaveLength(1);
    const remaining = result.clips[0] as MediaClip;
    expect(remaining.id).toBe(second.id);
    expect(remaining.start).toBeCloseTo(0);
  });

  it("sem ripple preserva a posição dos outros clipes", () => {
    const { project, first, second } = twoClips();
    const result = deleteClip(project, first.id, false);
    const remaining = result.clips[0] as MediaClip;
    expect(remaining.id).toBe(second.id);
    expect(remaining.start).toBeCloseTo(5);
  });

  it("não mexe em clipes de outras trilhas", () => {
    const { project, first } = twoClips();
    const withOverlay = addMediaClip(project, {
      assetId: "a1",
      trackId: track(project, "overlay").id,
      start: 6,
    });
    const overlayClip = withOverlay.clips.at(-1) as MediaClip;
    const result = deleteClip(withOverlay, first.id, true);
    const stillThere = result.clips.find((clip) => clip.id === overlayClip.id) as MediaClip;
    expect(stillThere.start).toBeCloseTo(6);
  });
});

describe("moveClip", () => {
  it("move no tempo e entre trilhas compatíveis", () => {
    const base = withAssets(createProject(), [videoAsset("a1", 5)]);
    const added = addMediaClip(base, { assetId: "a1", trackId: track(base, "video").id, start: 0 });
    const clip = onlyClip(added);

    const moved = onlyClip(
      moveClip(added, clip.id, { start: 4, trackId: track(base, "overlay").id }),
    );
    expect(moved.start).toBe(4);
    expect(moved.trackId).toBe(track(base, "overlay").id);
  });

  it("recusa mover mídia para a trilha de texto", () => {
    const base = withAssets(createProject(), [videoAsset("a1", 5)]);
    const added = addMediaClip(base, { assetId: "a1", trackId: track(base, "video").id, start: 0 });
    const clip = onlyClip(added);
    expect(moveClip(added, clip.id, { start: 2, trackId: track(base, "text").id })).toBe(added);
  });
});

describe("snapTime", () => {
  it("encaixa na borda mais próxima dentro do limite", () => {
    const base = withAssets(createProject(), [videoAsset("a1", 5)]);
    const added = addMediaClip(base, { assetId: "a1", trackId: track(base, "video").id, start: 2 });
    expect(snapTime(added, 2.05)).toBeCloseTo(2);
    expect(snapTime(added, 7.04)).toBeCloseTo(7);
    expect(snapTime(added, 4)).toBeCloseTo(4);
  });

  it("ignora o próprio clipe ao encaixar", () => {
    const base = withAssets(createProject(), [videoAsset("a1", 5)]);
    const added = addMediaClip(base, { assetId: "a1", trackId: track(base, "video").id, start: 2 });
    const clip = onlyClip(added);
    // Sem o próprio clipe, a única borda restante é o zero: o tempo não encaixa.
    expect(snapTime(added, 2.05, { excludeClipId: clip.id })).toBeCloseTo(2.05);
  });
});

describe("addTextClip", () => {
  it("cria o texto na trilha de texto com o conteúdo informado", () => {
    const project = addTextClip(createProject(), { text: "Olá", start: 1 });
    const clip = project.clips[0];
    expect(clip?.type).toBe("text");
    if (clip?.type === "text") expect(clip.text).toBe("Olá");
    expect(projectDuration(project)).toBeCloseTo(clip ? clip.start + clip.duration : 0);
  });
});

describe("freezeFrame", () => {
  function single(duration = 10): Project {
    const base = withAssets(createProject(), [videoAsset("a1", duration)]);
    return addMediaClip(base, { assetId: "a1", trackId: track(base, "video").id, start: 0 });
  }

  it("cria o congelado no playhead e abre espaço na trilha", () => {
    const project = single(10);
    const clip = onlyClip(project);
    const result = freezeFrame(project, clip.id, 4, 2);
    const frozen = result.clips.find((item) => item.type === "media" && item.freeze);

    expect(frozen).toBeDefined();
    if (frozen?.type !== "media") throw new Error("clipe congelado esperado");
    expect(frozen.start).toBeCloseTo(4);
    expect(frozen.duration).toBeCloseTo(2);
    expect(frozen.inPoint).toBeCloseTo(4);
    expect(frozen.muted).toBe(true);

    const right = result.clips.find(
      (item) => item.type === "media" && !item.freeze && item.start >= 6,
    );
    expect(right?.start).toBeCloseTo(6);
    expect(projectDuration(result)).toBeCloseTo(12);
  });

  it("recusa congelar fora do clipe e congelar um congelado", () => {
    const project = single(10);
    const clip = onlyClip(project);
    expect(freezeFrame(project, clip.id, 20)).toBe(project);
    expect(freezeFrame(project, clip.id, 0)).toBe(project);

    const withFreeze = freezeFrame(project, clip.id, 4);
    const frozen = withFreeze.clips.find((item) => item.type === "media" && item.freeze);
    expect(frozen).toBeDefined();
    if (frozen) expect(freezeFrame(withFreeze, frozen.id, 5)).toBe(withFreeze);
  });

  it("mantém o mesmo quadro ao aparar e ao dividir o congelado", () => {
    const project = single(10);
    const clip = onlyClip(project);
    const withFreeze = freezeFrame(project, clip.id, 4, 3);
    const frozen = withFreeze.clips.find((item) => item.type === "media" && item.freeze);
    if (!frozen) throw new Error("clipe congelado esperado");

    const trimmed = withFreeze.clips.find((item) => item.id === frozen.id) as MediaClip;
    const shortened = trimClip(withFreeze, frozen.id, "start", 1);
    const afterTrim = shortened.clips.find((item) => item.id === frozen.id) as MediaClip;
    expect(afterTrim.inPoint).toBeCloseTo(trimmed.inPoint);
    expect(afterTrim.start).toBeCloseTo(5);
    expect(afterTrim.duration).toBeCloseTo(2);

    const stretched = trimClip(withFreeze, frozen.id, "end", 10);
    const afterStretch = stretched.clips.find((item) => item.id === frozen.id) as MediaClip;
    expect(afterStretch.duration).toBeCloseTo(13);

    const split = splitClip(withFreeze, frozen.id, 5.5);
    const halves = split.clips.filter((item) => item.type === "media" && item.freeze);
    expect(halves).toHaveLength(2);
    for (const half of halves) {
      if (half.type === "media") expect(half.inPoint).toBeCloseTo(frozen.inPoint);
    }
  });
});

describe("detachAudio", () => {
  it("joga o áudio para a trilha de áudio e silencia o vídeo", () => {
    const base = withAssets(createProject(), [videoAsset("a1", 10)]);
    const added = addMediaClip(base, {
      assetId: "a1",
      trackId: track(base, "video").id,
      start: 1,
    });
    const clip = onlyClip(added);
    const result = detachAudio(added, clip.id);

    expect(result.project).not.toBe(added);
    expect(result.project.clips).toHaveLength(2);

    const original = result.project.clips.find((item) => item.id === clip.id) as MediaClip;
    expect(original.muted).toBe(true);
    expect(original.audioDetached).toBe(true);

    const audioClip = result.project.clips.find(
      (item) => item.id === result.audioClipId,
    ) as MediaClip;
    expect(audioClip.trackId).toBe(track(base, "audio").id);
    expect(audioClip.start).toBeCloseTo(1);
    expect(audioClip.duration).toBeCloseTo(10);
    expect(audioClip.muted).toBe(false);
    expect(audioClip.freeze).toBe(false);
  });

  it("recusa clipe sem áudio, clipe já na trilha de áudio e quadro congelado", () => {
    const silent: MediaAsset = {
      id: "mudo",
      name: "mudo.mp4",
      kind: "video",
      duration: 8,
      width: 1080,
      height: 1920,
      hasAudio: false,
    };
    const base = withAssets(createProject(), [silent, audioAsset("s1", 6)]);
    const video = addMediaClip(base, {
      assetId: "mudo",
      trackId: track(base, "video").id,
      start: 0,
    });
    expect(detachAudio(video, onlyClip(video).id).project).toBe(video);

    const withSound = withAssets(createProject(), [audioAsset("s1", 6)]);
    const audio = addMediaClip(withSound, {
      assetId: "s1",
      trackId: track(withSound, "audio").id,
      start: 0,
    });
    expect(detachAudio(audio, onlyClip(audio).id).project).toBe(audio);

    const videoBase = withAssets(createProject(), [videoAsset("a1", 10)]);
    const added = addMediaClip(videoBase, {
      assetId: "a1",
      trackId: track(videoBase, "video").id,
      start: 0,
    });
    const frozenProject = freezeFrame(added, onlyClip(added).id, 4);
    const frozen = frozenProject.clips.find((item) => item.type === "media" && item.freeze);
    if (frozen) expect(detachAudio(frozenProject, frozen.id).project).toBe(frozenProject);
  });
});
