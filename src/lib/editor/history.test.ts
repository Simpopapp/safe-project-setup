import { describe, expect, it } from "vitest";

import {
  canRedo,
  canUndo,
  commit,
  createHistory,
  redo,
  redoLabel,
  undo,
  undoLabel,
} from "./history";

describe("histórico de desfazer/refazer", () => {
  it("desfaz e refaz na ordem correta", () => {
    let history = createHistory({ value: 0 });
    history = commit(history, { value: 1 }, "Avançar");
    history = commit(history, { value: 2 }, "Avançar de novo");

    expect(history.present.value).toBe(2);
    expect(undoLabel(history)).toBe("Avançar de novo");

    history = undo(history);
    expect(history.present.value).toBe(1);
    expect(redoLabel(history)).toBe("Avançar de novo");

    history = undo(history);
    expect(history.present.value).toBe(0);
    expect(canUndo(history)).toBe(false);

    history = redo(history);
    expect(history.present.value).toBe(1);
    expect(canRedo(history)).toBe(true);
  });

  it("descarta o futuro quando uma nova ação acontece depois de desfazer", () => {
    let history = createHistory(0);
    history = commit(history, 1, "um");
    history = commit(history, 2, "dois");
    history = undo(history);
    expect(canRedo(history)).toBe(true);

    history = commit(history, 99, "novo caminho");
    expect(canRedo(history)).toBe(false);
    expect(history.present).toBe(99);
  });

  it("guarda pelo menos 100 passos e respeita o limite configurado", () => {
    let history = createHistory(0, 200);
    for (let step = 1; step <= 150; step += 1) history = commit(history, step, `passo ${step}`);
    expect(history.past).toHaveLength(150);
    expect(history.present).toBe(150);

    let small = createHistory(0, 5);
    for (let step = 1; step <= 10; step += 1) small = commit(small, step, `passo ${step}`);
    expect(small.past).toHaveLength(5);
  });

  it("não registra um commit que não muda o estado", () => {
    const history = createHistory({ value: 1 });
    expect(commit(history, history.present, "nada")).toBe(history);
  });

  it("ignora desfazer sem passado e refazer sem futuro", () => {
    const history = createHistory(0);
    expect(undo(history)).toBe(history);
    expect(redo(history)).toBe(history);
  });
});
