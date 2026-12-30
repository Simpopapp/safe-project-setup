import { AudioLines, Copy, Scissors, Snowflake, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FILTERS, TRANSITIONS } from "@/lib/editor/looks";
import { ASPECTS, formatTime, projectDuration } from "@/lib/editor/project";
import type { MediaClipPatch, TextClipPatch } from "@/lib/editor/operations";
import type { AspectId, Clip, MediaClip, Project, TextClip } from "@/lib/editor/types";

interface InspectorProps {
  project: Project;
  clip: Clip | null;
  onMediaPatch: (clipId: string, patch: MediaClipPatch, label: string) => void;
  onTextPatch: (clipId: string, patch: TextClipPatch, label: string) => void;
  onAspect: (aspect: AspectId) => void;
  onSplit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  /** A14 — congelar o quadro do playhead. */
  onFreeze: () => void;
  /** A18 — separar o áudio numa trilha própria. */
  onDetach: () => void;
}

const selectClass =
  "w-full rounded-md border border-input bg-background px-2 py-1 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const rangeClass = "w-full accent-primary";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function MediaControls({
  clip,
  project,
  onMediaPatch,
}: {
  clip: MediaClip;
  project: Project;
  onMediaPatch: InspectorProps["onMediaPatch"];
}) {
  const asset = project.assets[clip.assetId];
  return (
    <div className="flex flex-col gap-3">
      <p className="truncate text-xs font-medium">
        {clip.freeze ? `Quadro congelado · ${asset?.name ?? "clipe"}` : (asset?.name ?? "Clipe")}
      </p>
      <p className="text-[11px] text-muted-foreground">
        {formatTime(clip.start)} → {formatTime(clip.start + clip.duration)} · fonte em{" "}
        {formatTime(clip.inPoint)}
      </p>

      {clip.freeze ? (
        <Field label={`Duração do congelado · ${clip.duration.toFixed(1)}s`}>
          <input
            type="range"
            min={5}
            max={100}
            value={Math.round(clip.duration * 10)}
            className={rangeClass}
            aria-label="Duração do quadro congelado"
            data-testid="freeze-duration"
            onChange={(event) =>
              onMediaPatch(
                clip.id,
                { duration: Number(event.target.value) / 10 },
                "Duração do congelado",
              )
            }
          />
        </Field>
      ) : null}

      <Field label="Filtro">
        <select
          className={selectClass}
          value={clip.filter}
          onChange={(event) =>
            onMediaPatch(
              clip.id,
              { filter: event.target.value as MediaClip["filter"] },
              "Aplicar filtro",
            )
          }
        >
          {FILTERS.map((filter) => (
            <option key={filter.id} value={filter.id}>
              {filter.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label={`Intensidade · ${Math.round(clip.filterIntensity * 100)}%`}>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(clip.filterIntensity * 100)}
          className={rangeClass}
          onChange={(event) =>
            onMediaPatch(
              clip.id,
              { filterIntensity: Number(event.target.value) / 100 },
              "Ajustar intensidade do filtro",
            )
          }
        />
      </Field>

      <Field label="Entrada">
        <select
          className={selectClass}
          value={clip.transition}
          onChange={(event) =>
            onMediaPatch(
              clip.id,
              { transition: event.target.value as MediaClip["transition"] },
              "Alterar transição",
            )
          }
        >
          {TRANSITIONS.map((transition) => (
            <option key={transition.id} value={transition.id}>
              {transition.label}
            </option>
          ))}
        </select>
      </Field>

      <Field label={`Duração da transição · ${clip.transitionDuration.toFixed(1)}s`}>
        <input
          type="range"
          min={2}
          max={20}
          value={Math.round(clip.transitionDuration * 10)}
          className={rangeClass}
          onChange={(event) =>
            onMediaPatch(
              clip.id,
              { transitionDuration: Number(event.target.value) / 10 },
              "Ajustar transição",
            )
          }
        />
      </Field>

      <Field label={`Volume · ${Math.round(clip.volume * 100)}%`}>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(clip.volume * 100)}
          className={rangeClass}
          onChange={(event) =>
            onMediaPatch(clip.id, { volume: Number(event.target.value) / 100 }, "Ajustar volume")
          }
        />
      </Field>

      <Field label={`Escala · ${Math.round(clip.transform.scale * 100)}%`}>
        <input
          type="range"
          min={30}
          max={200}
          value={Math.round(clip.transform.scale * 100)}
          className={rangeClass}
          onChange={(event) =>
            onMediaPatch(
              clip.id,
              { transform: { ...clip.transform, scale: Number(event.target.value) / 100 } },
              "Redimensionar clipe",
            )
          }
        />
      </Field>

      <div className="grid grid-cols-2 gap-2">
        <Field label="Deslocar X">
          <input
            type="range"
            min={-50}
            max={50}
            value={Math.round(clip.transform.x * 100)}
            className={rangeClass}
            onChange={(event) =>
              onMediaPatch(
                clip.id,
                { transform: { ...clip.transform, x: Number(event.target.value) / 100 } },
                "Mover enquadramento",
              )
            }
          />
        </Field>
        <Field label="Deslocar Y">
          <input
            type="range"
            min={-50}
            max={50}
            value={Math.round(clip.transform.y * 100)}
            className={rangeClass}
            onChange={(event) =>
              onMediaPatch(
                clip.id,
                { transform: { ...clip.transform, y: Number(event.target.value) / 100 } },
                "Mover enquadramento",
              )
            }
          />
        </Field>
      </div>

      <label className="flex items-center gap-2 text-xs">
        <input
          type="checkbox"
          checked={clip.muted}
          onChange={(event) =>
            onMediaPatch(clip.id, { muted: event.target.checked }, "Silenciar clipe")
          }
        />
        Silenciar este clipe
      </label>
    </div>
  );
}

function TextControls({
  clip,
  onTextPatch,
}: {
  clip: TextClip;
  onTextPatch: InspectorProps["onTextPatch"];
}) {
  return (
    <div className="flex flex-col gap-3">
      <Field label="Texto">
        <textarea
          value={clip.text}
          rows={3}
          className="w-full rounded-md border border-input bg-background px-2 py-1 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onChange={(event) => onTextPatch(clip.id, { text: event.target.value }, "Editar texto")}
        />
      </Field>

      <Field label={`Tamanho · ${Math.round(clip.fontSize * 100)}`}>
        <input
          type="range"
          min={3}
          max={20}
          value={Math.round(clip.fontSize * 100)}
          className={rangeClass}
          onChange={(event) =>
            onTextPatch(clip.id, { fontSize: Number(event.target.value) / 100 }, "Tamanho do texto")
          }
        />
      </Field>

      <Field label="Cor">
        <input
          type="color"
          value={clip.color}
          className="h-8 w-full rounded-md border border-input bg-background"
          onChange={(event) => onTextPatch(clip.id, { color: event.target.value }, "Cor do texto")}
        />
      </Field>

      <Field label={`Posição vertical · ${Math.round(clip.positionY * 100)}%`}>
        <input
          type="range"
          min={5}
          max={95}
          value={Math.round(clip.positionY * 100)}
          className={rangeClass}
          onChange={(event) =>
            onTextPatch(
              clip.id,
              { positionY: Number(event.target.value) / 100 },
              "Posição do texto",
            )
          }
        />
      </Field>

      <label className="flex items-center gap-2 text-xs">
        <input
          type="checkbox"
          checked={clip.background}
          onChange={(event) =>
            onTextPatch(clip.id, { background: event.target.checked }, "Fundo do texto")
          }
        />
        Fundo atrás do texto
      </label>
    </div>
  );
}

export function Inspector({
  project,
  clip,
  onMediaPatch,
  onTextPatch,
  onAspect,
  onSplit,
  onDuplicate,
  onDelete,
  onFreeze,
  onDetach,
}: InspectorProps) {
  const asset = clip && clip.type === "media" ? project.assets[clip.assetId] : undefined;
  const track = clip ? project.tracks.find((item) => item.id === clip.trackId) : undefined;
  const canFreeze = clip?.type === "media" && !clip.freeze && asset?.kind === "video";
  const canDetach =
    clip?.type === "media" && !clip.freeze && (asset?.hasAudio ?? false) && track?.kind !== "audio";

  return (
    <aside className="flex w-full shrink-0 flex-col gap-3 overflow-y-auto border-l border-border bg-card p-3 md:w-72">
      <h2 className="text-sm font-semibold">Propriedades</h2>

      {clip ? (
        <>
          {clip.type === "media" ? (
            <MediaControls clip={clip} project={project} onMediaPatch={onMediaPatch} />
          ) : (
            <TextControls clip={clip} onTextPatch={onTextPatch} />
          )}

          <div className="mt-2 grid grid-cols-3 gap-1">
            <Button size="sm" variant="secondary" onClick={onSplit} title="Dividir no playhead">
              <Scissors className="size-3.5" />
            </Button>
            <Button size="sm" variant="secondary" onClick={onDuplicate} title="Duplicar clipe">
              <Copy className="size-3.5" />
            </Button>
            <Button size="sm" variant="destructive" onClick={onDelete} title="Excluir clipe">
              <Trash2 className="size-3.5" />
            </Button>
          </div>

          {clip.type === "media" ? (
            <div className="flex flex-col gap-1">
              {canFreeze ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={onFreeze}
                  title="Congelar o quadro do playhead num clipe próprio"
                  data-testid="freeze-button"
                >
                  <Snowflake className="mr-1 size-3.5" />
                  Congelar quadro
                </Button>
              ) : null}
              {canDetach ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={onDetach}
                  title="Jogar o áudio numa trilha própria"
                  data-testid="detach-button"
                >
                  <AudioLines className="mr-1 size-3.5" />
                  Separar áudio
                </Button>
              ) : null}
            </div>
          ) : null}
        </>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted-foreground">
            Nenhum clipe selecionado. Toque em um clipe da timeline para ajustar filtro, transição,
            áudio e enquadramento.
          </p>

          <Field label="Proporção do projeto">
            <select
              className={selectClass}
              value={project.aspect}
              onChange={(event) => onAspect(event.target.value as AspectId)}
            >
              {(Object.keys(ASPECTS) as AspectId[]).map((id) => (
                <option key={id} value={id}>
                  {ASPECTS[id].label}
                </option>
              ))}
            </select>
          </Field>

          <dl className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
            <div>
              <dt>Resolução</dt>
              <dd className="text-foreground">
                {project.width}×{project.height}
              </dd>
            </div>
            <div>
              <dt>Duração</dt>
              <dd className="text-foreground" data-testid="inspector-duration">
                {formatTime(projectDuration(project))}
              </dd>
            </div>
            <div>
              <dt>Clipes</dt>
              <dd className="text-foreground">{project.clips.length}</dd>
            </div>
            <div>
              <dt>Quadros/s</dt>
              <dd className="text-foreground">{project.fps}</dd>
            </div>
          </dl>
        </div>
      )}
    </aside>
  );
}
