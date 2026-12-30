import type { FilterId, TransitionId } from "./types";

/**
 * Filtros e transições do F0.
 *
 * Os filtros são funções CSS: a mesma string alimenta o contexto da prévia e o
 * da exportação, então o que se vê é o que sai (E07, F01).
 */

export interface FilterPreset {
  id: FilterId;
  label: string;
  /** Função CSS para `ctx.filter`; intensidade de 0 a 1. */
  css: (intensity: number) => string;
}

export const FILTERS: FilterPreset[] = [
  { id: "none", label: "Original", css: () => "none" },
  {
    id: "vivido",
    label: "Vívido",
    css: (i) => `saturate(${1 + 0.6 * i}) contrast(${1 + 0.12 * i})`,
  },
  { id: "pb", label: "Preto e branco", css: (i) => `grayscale(${i})` },
  { id: "sepia", label: "Sépia", css: (i) => `sepia(${i})` },
  { id: "quente", label: "Quente", css: (i) => `sepia(${0.35 * i}) saturate(${1 + 0.18 * i})` },
  {
    id: "frio",
    label: "Frio",
    css: (i) => `hue-rotate(${-12 * i}deg) saturate(${1 - 0.1 * i}) brightness(${1 + 0.03 * i})`,
  },
];

export function filterCss(id: FilterId, intensity: number): string {
  const preset = FILTERS.find((item) => item.id === id) ?? FILTERS[0]!;
  return preset.css(Math.min(1, Math.max(0, intensity)));
}

export interface TransitionPreset {
  id: TransitionId;
  label: string;
}

export const TRANSITIONS: TransitionPreset[] = [
  { id: "none", label: "Corte seco" },
  { id: "fade", label: "Fundir" },
  { id: "deslizar", label: "Deslizar" },
];
