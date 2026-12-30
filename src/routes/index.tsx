import { createFileRoute } from "@tanstack/react-router";

import { EditorShell } from "@/components/editor/EditorShell";

const title = "Editor de vídeo — corte, texto e exportação sem marca d'água";
const description =
  "Editor de vídeo no navegador: timeline multitrilha, corte com ripple, texto, filtros, transições, desfazer amplo e exportação em 720p ou 1080p. A edição é não destrutiva e a mídia fica no seu aparelho.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EditorShell,
});
