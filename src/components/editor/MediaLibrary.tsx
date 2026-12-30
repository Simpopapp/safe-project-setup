import { useRef } from "react";
import { Film, Image as ImageIcon, Music, Plus, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatTime } from "@/lib/editor/project";
import type { MediaAsset, Project } from "@/lib/editor/types";

interface MediaLibraryProps {
  project: Project;
  busy: boolean;
  onImport: (files: FileList) => void;
  onAdd: (assetId: string) => void;
}

const ICONS = {
  video: Film,
  image: ImageIcon,
  audio: Music,
} as const;

export function MediaLibrary({ project, busy, onImport, onAdd }: MediaLibraryProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const assets: MediaAsset[] = Object.values(project.assets);

  return (
    <aside className="flex w-full shrink-0 flex-col gap-3 border-r border-border bg-card p-3 md:w-64">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Mídia</h2>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
        >
          <Upload className="mr-1 size-4" />
          {busy ? "Lendo…" : "Importar"}
        </Button>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="video/*,image/*,audio/*"
        multiple
        className="sr-only"
        data-testid="media-input"
        onChange={(event) => {
          const files = event.target.files;
          if (files && files.length > 0) onImport(files);
          event.target.value = "";
        }}
      />

      {assets.length === 0 ? (
        <p className="rounded-md border border-dashed border-border p-3 text-xs text-muted-foreground">
          Nada importado ainda. Os arquivos ficam no seu aparelho: nada é enviado para servidor.
        </p>
      ) : (
        <ul className="flex flex-col gap-2 overflow-y-auto">
          {assets.map((asset) => {
            const Icon = ICONS[asset.kind];
            return (
              <li key={asset.id}>
                <button
                  type="button"
                  onClick={() => onAdd(asset.id)}
                  className="flex w-full items-center gap-2 rounded-md border border-border bg-background p-2 text-left transition-colors hover:bg-accent"
                  data-testid={`asset-${asset.id}`}
                  title="Adicionar à timeline"
                >
                  <Icon className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">{asset.name}</span>
                    <span className="block text-[11px] text-muted-foreground">
                      {asset.kind === "image" ? "imagem" : formatTime(asset.duration)}
                    </span>
                  </span>
                  <Plus className="size-3.5 shrink-0 text-muted-foreground" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
