import { Copy, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FILTERS } from "@/lib/editor/looks";
import type { FilterId } from "@/lib/editor/types";

/** Painel de propriedades quando há mais de um clipe selecionado. */
export function BatchPanel({
  count,
  onFilter,
  onDuplicate,
  onDelete,
}: {
  count: number;
  onFilter: (filter: FilterId) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  return (
    <aside className="flex w-full shrink-0 flex-col gap-3 overflow-y-auto border-l border-border bg-card p-3 md:w-72">
      <h2 className="text-sm font-semibold">{count} clipes selecionados</h2>
      <label className="flex flex-col gap-1 text-xs">
        Filtro em todos
        <select
          className="rounded-md border border-input bg-background px-2 py-1"
          value=""
          onChange={(event) => onFilter(event.target.value as FilterId)}
        >
          <option value="" disabled>
            Escolher filtro…
          </option>
          {FILTERS.map((filter) => (
            <option key={filter.id} value={filter.id}>
              {filter.label}
            </option>
          ))}
        </select>
      </label>
      <Button size="sm" variant="secondary" onClick={onDuplicate}>
        <Copy className="mr-1 size-3.5" />
        Duplicar selecionados
      </Button>
      <Button size="sm" variant="destructive" onClick={onDelete}>
        <Trash2 className="mr-1 size-3.5" />
        Excluir selecionados
      </Button>
    </aside>
  );
}
