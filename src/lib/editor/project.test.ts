import { describe, expect, it } from "vitest";

import {
  ASPECTS,
  appendPosition,
  createProject,
  formatTime,
  outputSize,
  projectDuration,
} from "./project";

describe("outputSize", () => {
  it("trata o preset como lado curto num projeto vertical", () => {
    const project = createProject();
    expect(project.width).toBe(1080);
    expect(project.height).toBe(1920);

    expect(outputSize(project, 1080)).toEqual({ width: 1080, height: 1920 });
    expect(outputSize(project, 720)).toEqual({ width: 720, height: 1280 });
  });

  it("mantém a proporção num projeto horizontal", () => {
    const project = { ...createProject(), aspect: "16:9" as const, ...ASPECTS["16:9"] };
    expect(outputSize(project, 1080)).toEqual({ width: 1920, height: 1080 });
  });
});

describe("formatTime", () => {
  it("mostra minutos, segundos e centésimos", () => {
    expect(formatTime(0)).toBe("00:00.00");
    expect(formatTime(75.4)).toBe("01:15.40");
  });
});

describe("projectDuration", () => {
  it("é o fim do clipe mais distante, não a soma", () => {
    const base = createProject();
    const project = {
      ...base,
      clips: [
        {
          ...base.clips[0],
          id: "a",
          trackId: "track-video",
          type: "text" as const,
          start: 0,
          duration: 2,
          inPoint: 0,
          locked: false,
          text: "a",
          fontSize: 0.1,
          color: "#fff",
          background: false,
          positionY: 0.5,
        },
        {
          ...base.clips[0],
          id: "b",
          trackId: "track-video",
          type: "text" as const,
          start: 8,
          duration: 2,
          inPoint: 0,
          locked: false,
          text: "b",
          fontSize: 0.1,
          color: "#fff",
          background: false,
          positionY: 0.5,
        },
      ],
    };
    expect(projectDuration(project)).toBe(10);
    expect(appendPosition(project, "track-video")).toBe(10);
  });
});
