import { useEffect, useRef, useState } from "react";

import {
  imageThumbnail,
  videoThumbnails,
  waveformPeaks,
  type Thumbnail,
} from "@/lib/editor/clip-art";
import type { MediaAsset } from "@/lib/editor/types";

export interface ClipArt {
  frames: Thumbnail[];
  peaks: number[];
}

/** Gera miniaturas e waveform uma vez por ativo, sem bloquear a edição. */
export function useClipArt(
  assets: Record<string, MediaAsset>,
  urls: Record<string, string>,
  blobs: Map<string, Blob>,
): Record<string, ClipArt> {
  const [art, setArt] = useState<Record<string, ClipArt>>({});
  const started = useRef(new Set<string>());

  useEffect(() => {
    const update = (id: string, patch: Partial<ClipArt>) => {
      setArt((current) => ({
        ...current,
        [id]: { ...(current[id] ?? { frames: [], peaks: [] }), ...patch },
      }));
    };

    for (const asset of Object.values(assets)) {
      const url = urls[asset.id];
      const blob = blobs.get(asset.id);
      if (!url || !blob || started.current.has(asset.id)) continue;
      started.current.add(asset.id);

      const onFrames = (frames: Thumbnail[]) => update(asset.id, { frames });
      if (asset.kind === "image") {
        void imageThumbnail(url)
          .then(onFrames)
          .catch(() => undefined);
        continue;
      }
      if (asset.kind === "video") void videoThumbnails(url, asset.duration, onFrames);
      void waveformPeaks(blob).then((peaks) => update(asset.id, { peaks }));
    }
  }, [assets, urls, blobs]);

  return art;
}
