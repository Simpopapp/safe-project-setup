/**
 * Histórico de desfazer/refazer (A12).
 *
 * O PRD exige pelo menos 100 passos com o nome da ação visível antes de
 * confirmar. O histórico guarda estados imutáveis do projeto — nada de mutação
 * no lugar, para que desfazer nunca dependa de "quem mexeu em quê".
 */

export interface HistoryEntry<T> {
  state: T;
  label: string;
}

export interface History<T> {
  past: HistoryEntry<T>[];
  present: T;
  future: HistoryEntry<T>[];
  limit: number;
}

export const HISTORY_LIMIT = 200;

export function createHistory<T>(initial: T, limit: number = HISTORY_LIMIT): History<T> {
  return { past: [], present: initial, future: [], limit };
}

export function commit<T>(history: History<T>, next: T, label: string): History<T> {
  if (next === history.present) return history;
  const past = [...history.past, { state: history.present, label }];
  const overflow = Math.max(0, past.length - history.limit);
  return {
    past: overflow > 0 ? past.slice(overflow) : past,
    present: next,
    future: [],
    limit: history.limit,
  };
}

export function undo<T>(history: History<T>): History<T> {
  const entry = history.past.at(-1);
  if (!entry) return history;
  return {
    past: history.past.slice(0, -1),
    present: entry.state,
    future: [{ state: history.present, label: entry.label }, ...history.future],
    limit: history.limit,
  };
}

export function redo<T>(history: History<T>): History<T> {
  const entry = history.future[0];
  if (!entry) return history;
  return {
    past: [...history.past, { state: history.present, label: entry.label }],
    present: entry.state,
    future: history.future.slice(1),
    limit: history.limit,
  };
}

export function canUndo<T>(history: History<T>): boolean {
  return history.past.length > 0;
}

export function canRedo<T>(history: History<T>): boolean {
  return history.future.length > 0;
}

/** Nome da ação que o próximo "desfazer" reverte. */
export function undoLabel<T>(history: History<T>): string | undefined {
  return history.past.at(-1)?.label;
}

/** Nome da ação que o próximo "refazer" reaplica. */
export function redoLabel<T>(history: History<T>): string | undefined {
  return history.future[0]?.label;
}
