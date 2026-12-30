import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Redo2, Type, Undo2 } from "lucide-react";

import { BatchPanel } from "@/components/editor/BatchPanel";
import { ExportPanel } from "@/components/editor/ExportPanel";
import { Inspector } from "@/components/editor/Inspector";
import { MediaLibrary } from "@/components/editor/MediaLibrary";
import { PreviewStage } from "@/components/editor/PreviewStage";
import { Timeline } from "@/components/editor/Timeline";
import { TransportBar } from "@/components/editor/TransportBar";
import { useClipArt } from "@/components/editor/useClipArt";
import { Button } from "@/components/ui/button";
import { deleteClips, duplicateClips, updateMediaClips } from "@/lib/editor/batch";
import { addMarker } from "@/lib/editor/markers";
import { clipRange, nextCut, previousCut, type TimeRange } from "@/lib/editor/navigation";
import {
  addMediaClip,
  addTextClip,
  detachAudio,
  freezeFrame,
  splitAllAt,
  splitClip,
  updateMediaClip,
  updateTextClip,
  type MediaClipPatch,
  type TextClipPatch,
} from "@/lib/editor/operations";
import {
  canRedo,
  canUndo,
  commit,
  createHistory,
  redo,
  redoLabel,
  undo,
  undoLabel,
} from "@/lib/editor/history";
import { probeFile, type LoadedAsset } from "@/lib/editor/media";
import {
  ASPECTS,
  appendPosition,
  createProject,
  formatTime,
  projectDuration,
} from "@/lib/editor/project";
import { loadProject, saveProject } from "@/lib/editor/storage";
import {
  MIN_CLIP_DURATION,
  type AspectId,
  type FilterId,
  type Project,
  type Track,
} from "@/lib/editor/types";

export function EditorShell() {
  const [history, setHistory] = useState(() => createHistory(createProject()));
  const project = history.present;

  const [draft, setDraft] = useState<Project | null>(null);
  const draftRef = useRef<Project | null>(null);
  const view = draft ?? project;

  const [urls, setUrls] = useState<Record<string, string>>({});
  const [blobs, setBlobs] = useState<Map<string, Blob>>(new Map());
  const [selection, setSelectedIds] = useState<string[]>([]);
  const [multiSelect, setMultiSelect] = useState(false);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [loop, setLoop] = useState(false);
  const [audioOnly, setAudioOnly] = useState(false);
  const [playRange, setPlayRange] = useState<TimeRange | null>(null);
  const [zoom, setZoom] = useState(90);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [ripple, setRipple] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(
    "Projeto novo. Importe um vídeo ou uma imagem para começar.",
  );
  const [restored, setRestored] = useState(false);

  const duration = projectDuration(project);
  // Desfazer pode remover clipes que estavam selecionados.
  const selectedIds = useMemo(
    () => selection.filter((id) => project.clips.some((clip) => clip.id === id)),
    [project.clips, selection],
  );
  const selectedId = selectedIds.length === 1 ? selectedIds[0]! : null;
  const selectionRange = useMemo(() => clipRange(project, selectedIds), [project, selectedIds]);
  const selectedClip = useMemo(
    () => project.clips.find((clip) => clip.id === selectedId) ?? null,
    [project.clips, selectedId],
  );
  const clipArt = useClipArt(project.assets, urls, blobs);

  const apply = useCallback((next: Project, label: string) => {
    setHistory((current) => commit(current, next, label));
  }, []);

  const applyFromView = useCallback((next: Project, label: string) => {
    draftRef.current = null;
    setDraft(null);
    setHistory((current) => commit(current, next, label));
  }, []);

  // ---- Autosave / retomada (F0.8) -----------------------------------------
  useEffect(() => {
    let cancelled = false;
    void loadProject()
      .then((saved) => {
        if (cancelled) return;
        if (
          saved &&
          (saved.project.clips.length > 0 ||
            Object.keys(saved.project.assets).length > 0 ||
            saved.project.markers?.length)
        ) {
          setHistory(createHistory(saved.project));
          setUrls(saved.urls);
          setBlobs(saved.blobs);
          setStatus("Projeto restaurado do autosave deste aparelho.");
        }
        setRestored(true);
      })
      .catch(() => setRestored(true));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!restored) return;
    // Projeto vazio não vale um autosave: evita sobrescrever um projeto salvo.
    const empty =
      project.clips.length === 0 &&
      Object.keys(project.assets).length === 0 &&
      !project.markers?.length;
    if (empty) return;
    const timer = window.setTimeout(() => {
      void saveProject(project, blobs).catch(() => undefined);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [project, blobs, restored]);

  // ---- Reprodução (A25, A26) ----------------------------------------------
  // Trecho tocado: a seleção explícita ("tocar seleção"), o trecho selecionado
  // quando o loop está ligado, ou a timeline inteira.
  const playbackBounds = useMemo<TimeRange>(() => {
    if (playRange) return playRange;
    if (loop && selectionRange) return selectionRange;
    return { start: 0, end: duration };
  }, [playRange, loop, selectionRange, duration]);

  useEffect(() => {
    if (!playing) return;
    let handle = 0;
    const start = playbackBounds.start;
    const end = Math.max(start + 0.01, playbackBounds.end);
    let base = time < start || time >= end ? start : time;
    let startedAt = performance.now();

    const step = () => {
      // A velocidade vale só para a prévia: a exportação tem o seu próprio relógio.
      const next = base + ((performance.now() - startedAt) / 1000) * rate;
      if (next >= end) {
        if (loop) {
          base = start;
          startedAt = performance.now();
          setTime(start);
          handle = requestAnimationFrame(step);
          return;
        }
        setTime(end);
        setPlaying(false);
        return;
      }
      setTime(next);
      handle = requestAnimationFrame(step);
    };
    handle = requestAnimationFrame(step);
    return () => cancelAnimationFrame(handle);
    // `time` de propósito fora das dependências: é o ponto de partida do relógio.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, playbackBounds, rate, loop]);

  const seek = useCallback(
    (next: number) => {
      setPlaying(false);
      setPlayRange(null);
      setTime(Math.min(Math.max(0, next), Math.max(0, duration)));
    },
    [duration],
  );

  const handlePlayPause = useCallback(() => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (time < playbackBounds.start || time >= playbackBounds.end) setTime(playbackBounds.start);
    setPlaying(true);
  }, [playing, time, playbackBounds]);

  const previousCutTime = previousCut(project, time);
  const nextCutTime = nextCut(project, time);

  const handlePlaySelection = () => {
    if (!selectionRange) {
      setStatus("Selecione um clipe na timeline para tocar só ele.");
      return;
    }
    setPlayRange(selectionRange);
    setTime(selectionRange.start);
    setPlaying(true);
    setStatus(
      `Tocando a seleção de ${formatTime(selectionRange.start)} a ${formatTime(selectionRange.end)}.`,
    );
  };

  // ---- Ações --------------------------------------------------------------
  const handleImport = async (files: FileList) => {
    setBusy(true);
    setStatus("Lendo arquivos…");
    try {
      const loaded: LoadedAsset[] = [];
      for (const file of Array.from(files)) {
        try {
          loaded.push(await probeFile(file));
        } catch (error) {
          setStatus(error instanceof Error ? error.message : "Arquivo não suportado.");
        }
      }
      if (loaded.length === 0) return;

      setUrls((current) => {
        const next = { ...current };
        for (const item of loaded) next[item.asset.id] = item.url;
        return next;
      });
      setBlobs((current) => {
        const next = new Map(current);
        for (const item of loaded) next.set(item.asset.id, item.blob);
        return next;
      });
      setHistory((current) => {
        const assets = { ...current.present.assets };
        for (const item of loaded) assets[item.asset.id] = item.asset;
        return commit(
          current,
          { ...current.present, assets, updatedAt: Date.now() },
          loaded.length > 1 ? `Importar ${loaded.length} arquivos` : "Importar mídia",
        );
      });
      setStatus(
        `${loaded.length} arquivo(s) importado(s). Toque na mídia para colocar na timeline.`,
      );
    } finally {
      setBusy(false);
    }
  };

  const handleAddAsset = (assetId: string) => {
    const asset = project.assets[assetId];
    if (!asset) return;
    const track =
      asset.kind === "audio"
        ? project.tracks.find((item) => item.kind === "audio")
        : project.tracks.find((item) => item.kind === "video");
    if (!track) return;

    const start = appendPosition(project, track.id);
    const next = addMediaClip(project, { assetId, trackId: track.id, start });
    if (next === project) return;
    apply(next, "Adicionar clipe");
    setTime(start);
    setStatus(`${asset.name} adicionado em ${formatTime(start)}.`);
  };

  const handleAddText = () => {
    const next = addTextClip(project, { text: "Seu texto aqui", start: Math.max(0, time) });
    if (next === project) return;
    apply(next, "Adicionar texto");
    const created = next.clips.at(-1);
    if (created) setSelectedIds([created.id]);
  };

  const handleSplit = () => {
    const clip = project.clips.find((item) => item.id === selectedId);
    const inside =
      clip &&
      time > clip.start + MIN_CLIP_DURATION &&
      time < clip.start + clip.duration - MIN_CLIP_DURATION;
    const next = clip && inside ? splitClip(project, clip.id, time) : splitAllAt(project, time);
    if (next === project) {
      setStatus("Coloque a cabeça de reprodução dentro de um clipe para dividir.");
      return;
    }
    apply(next, "Dividir clipe");
    setStatus("Clipe dividido no playhead.");
  };

  const handleDelete = () => {
    const next = deleteClips(project, selectedIds, ripple);
    if (next === project) return;
    const base = ripple ? "Excluir com ripple" : "Excluir clipe";
    apply(next, selectedIds.length > 1 ? `Excluir ${selectedIds.length} clipes` : base);
    setSelectedIds([]);
  };

  const handleDuplicate = () => {
    const result = duplicateClips(project, selectedIds);
    if (result.project === project) return;
    apply(
      result.project,
      result.ids.length > 1 ? `Duplicar ${result.ids.length} clipes` : "Duplicar clipe",
    );
    setSelectedIds(result.ids);
  };

  const handleBatchFilter = (filter: FilterId) => {
    const next = updateMediaClips(project, selectedIds, { filter });
    if (next !== project) apply(next, "Filtro em lote");
  };

  const handleAddMarker = () => {
    const next = addMarker(project, time);
    if (next === project) return;
    apply(next, "Adicionar marcador");
    setStatus(`Marcador em ${formatTime(time)}. Toque na bandeira para anotar.`);
  };

  const handleMediaPatch = (clipId: string, patch: MediaClipPatch, label: string) => {
    const next = updateMediaClip(project, clipId, patch);
    if (next !== project) apply(next, label);
  };

  const handleTextPatch = (clipId: string, patch: TextClipPatch, label: string) => {
    const next = updateTextClip(project, clipId, patch);
    if (next !== project) apply(next, label);
  };

  const handleFreeze = () => {
    if (!selectedClip || selectedClip.type !== "media") return;
    const next = freezeFrame(project, selectedClip.id, time);
    if (next === project) {
      setStatus("Coloque a cabeça de reprodução dentro do clipe para congelar o quadro.");
      return;
    }
    const created = next.clips.find(
      (clip) =>
        clip.type === "media" && clip.freeze && !project.clips.some((item) => item.id === clip.id),
    );
    apply(next, "Congelar quadro");
    if (created) setSelectedIds([created.id]);
    setStatus("Quadro congelado criado. Arraste a borda do clipe para mudar a duração.");
  };

  const handleDetach = () => {
    if (!selectedClip || selectedClip.type !== "media") return;
    const result = detachAudio(project, selectedClip.id);
    if (result.project === project) {
      setStatus("Este clipe não tem áudio para separar.");
      return;
    }
    apply(result.project, "Separar áudio");
    if (result.audioClipId) setSelectedIds([result.audioClipId]);
    setStatus("Áudio separado: agora ele anda na própria trilha.");
  };

  const handleAspect = (aspect: AspectId) => {
    const size = ASPECTS[aspect];
    apply(
      { ...project, aspect, width: size.width, height: size.height, updatedAt: Date.now() },
      "Mudar proporção",
    );
  };

  const handleTrackPatch = (trackId: string, patch: Partial<Track>) => {
    apply(
      {
        ...project,
        tracks: project.tracks.map((track) =>
          track.id === trackId ? { ...track, ...patch } : track,
        ),
        updatedAt: Date.now(),
      },
      "Ajustar trilha",
    );
  };

  const handleDraft = (next: Project) => {
    draftRef.current = next;
    setDraft(next);
  };

  const handleCommitDraft = (label: string) => {
    const next = draftRef.current;
    draftRef.current = null;
    setDraft(null);
    if (next) setHistory((current) => commit(current, next, label));
  };

  // ---- Atalhos ------------------------------------------------------------
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

      if (event.key === " ") {
        event.preventDefault();
        handlePlayPause();
        return;
      }
      if (event.key === "Home") {
        event.preventDefault();
        seek(0);
        return;
      }
      if (event.key === "End") {
        event.preventDefault();
        seek(duration);
        return;
      }
      if (event.key === "ArrowLeft" && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
        event.preventDefault();
        seek(previousCut(project, time) ?? 0);
        return;
      }
      if (event.key === "ArrowRight" && !event.metaKey && !event.ctrlKey && !event.shiftKey) {
        event.preventDefault();
        seek(nextCut(project, time) ?? duration);
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        if (selectedIds.length === 0) return;
        event.preventDefault();
        handleDelete();
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        setHistory((current) => (event.shiftKey ? redo(current) : undo(current)));
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "y") {
        event.preventDefault();
        setHistory((current) => redo(current));
        return;
      }
      if (event.key.toLowerCase() === "m" && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        handleAddMarker();
        return;
      }
      if (event.key.toLowerCase() === "s" && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        handleSplit();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <div className="flex h-screen min-h-0 flex-col bg-background text-foreground">
      <header className="flex flex-wrap items-center gap-2 border-b border-border bg-card px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">Editor de vídeo</span>
          <input
            value={project.name}
            aria-label="Nome do projeto"
            onChange={(event) =>
              apply(
                { ...project, name: event.target.value, updatedAt: Date.now() },
                "Renomear projeto",
              )
            }
            className="w-40 rounded-md border border-input bg-background px-2 py-1 text-xs"
          />
        </div>

        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setHistory((current) => undo(current))}
            disabled={!canUndo(history)}
            title={undoLabel(history) ? `Desfazer: ${undoLabel(history)}` : "Nada para desfazer"}
            data-testid="undo-button"
          >
            <Undo2 className="size-4" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setHistory((current) => redo(current))}
            disabled={!canRedo(history)}
            title={redoLabel(history) ? `Refazer: ${redoLabel(history)}` : "Nada para refazer"}
            data-testid="redo-button"
          >
            <Redo2 className="size-4" />
          </Button>
        </div>

        <Button size="sm" variant="secondary" onClick={handleAddText} data-testid="add-text-button">
          <Type className="mr-1 size-4" />
          Texto
        </Button>

        <div className="ml-auto">
          <ExportPanel project={project} urls={urls} />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <MediaLibrary
          project={project}
          busy={busy}
          onImport={handleImport}
          onAdd={handleAddAsset}
        />

        <div className="flex min-h-0 flex-1 flex-col bg-muted/30">
          <PreviewStage
            project={view}
            urls={urls}
            time={time}
            playing={playing}
            rate={rate}
            audioOnly={audioOnly}
          />

          <TransportBar
            time={time}
            duration={duration}
            playing={playing}
            rate={rate}
            loop={loop}
            audioOnly={audioOnly}
            hasSelection={selectionRange !== null}
            selectionLabel={
              selectedClip
                ? `Selecionado: ${
                    selectedClip.type === "text"
                      ? selectedClip.text
                      : project.assets[selectedClip.assetId]?.name
                  }`
                : null
            }
            canGoBack={previousCutTime !== undefined}
            canGoForward={nextCutTime !== undefined}
            onPlayPause={handlePlayPause}
            onSeek={seek}
            onRate={setRate}
            onToggleLoop={() => setLoop((current) => !current)}
            onToggleAudioOnly={() => setAudioOnly((current) => !current)}
            onPlaySelection={handlePlaySelection}
            onPreviousCut={() => seek(previousCutTime ?? 0)}
            onNextCut={() => seek(nextCutTime ?? duration)}
          />
        </div>

        {selectedIds.length > 1 ? (
          <BatchPanel
            count={selectedIds.length}
            onFilter={handleBatchFilter}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
          />
        ) : (
          <Inspector
            project={project}
            clip={selectedClip}
            onMediaPatch={handleMediaPatch}
            onTextPatch={handleTextPatch}
            onAspect={handleAspect}
            onSplit={handleSplit}
            onDuplicate={handleDuplicate}
            onDelete={handleDelete}
            onFreeze={handleFreeze}
            onDetach={handleDetach}
          />
        )}
      </div>

      <Timeline
        project={view}
        time={time}
        selectedIds={selectedIds}
        clipArt={clipArt}
        multiSelect={multiSelect}
        zoom={zoom}
        snapEnabled={snapEnabled}
        ripple={ripple}
        onSeek={seek}
        onSelect={setSelectedIds}
        onDelete={handleDelete}
        onAddMarker={handleAddMarker}
        onToggleMultiSelect={() => setMultiSelect((current) => !current)}
        onDraft={handleDraft}
        onCommitDraft={handleCommitDraft}
        onApply={applyFromView}
        onSplit={handleSplit}
        onToggleSnap={() => setSnapEnabled((current) => !current)}
        onToggleRipple={() => setRipple((current) => !current)}
        onZoom={setZoom}
        onTrackPatch={handleTrackPatch}
      />

      <footer className="flex items-center gap-2 border-t border-border bg-card px-3 py-1.5">
        <span className="text-[11px] text-muted-foreground" role="status" data-testid="status-line">
          {status}
        </span>
        <span className="ml-auto text-[11px] text-muted-foreground">
          Autosave local · nada sai do seu aparelho
        </span>
      </footer>
    </div>
  );
}
