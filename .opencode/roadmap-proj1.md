# roadmap-proj1 — fases, checkboxes e gates

> Pilares: `.opencode/project1.md` (escopo) · `.opencode/prd-project1.md` (técnica e aceite) · este arquivo (ordem e progresso).
> Legenda de gates: **G-I** implementação (código + gates locais) · **G-E** validação externa (recurso que não existe na sandbox) · **G-P** publicação (loja/hosting).
> Um item só recebe `[x]` com os gates aplicáveis verdes e a evidência escrita nesta linha. Gate externo pendente mantém a fase aberta e **não** bloqueia itens independentes de fases seguintes.

## F0 — Prova técnica (fundação)

- [x] **F0.1** Modelo de projeto serializável e não destrutivo: projeto, trilhas (vídeo, sobreposição, texto, áudio), clipes com `inPoint`/`duration`, ativos de mídia por id (PRD §5, regra 4). — Evidência: `src/lib/editor/types.ts`, `project.ts`; `project.test.ts` (proporções, duração, `appendPosition`).
- [x] **F0.2** Motor de operações puras: adicionar, mover, aparar, dividir, excluir com e sem ripple, propriedades de clipe, texto; histórico de desfazer/refazer ≥100 passos (A07, A08, A09, A10, A12, A31). — Evidência: `operations.ts`, `history.ts`; `operations.test.ts` (12 casos) e `history.test.ts` (5 casos, limite de 200 passos).
- [x] **F0.3** Renderizador único: `buildFramePlan` + `paintFrame` usados pela prévia **e** pela exportação (camadas, ordem z, opacidade, filtros, transição de entrada) — prévia = exportação por construção. — Evidência: `frame.ts`; consumido por `PreviewStage.tsx` e `export.ts`; `frame.test.ts` (7 casos: ordem z, trilha oculta, áudio, fade, deslizar, texto).
- [x] **F0.4** Importação real de mídia local (vídeo, imagem, áudio) com leitura de duração/dimensões, miniaturas e objeto local; nada sai do aparelho. — Evidência: `media.ts` (`probeFile`); no app, dois webm gerados no navegador entraram com a duração real (1,37 s cada) e a biblioteca mostrou os dois ativos.
- [x] **F0.5** Interface do editor em pt-BR: biblioteca de mídia, palco de prévia com playhead, timeline multitrilha com ímã, zoom e régua, painel de propriedades. — Evidência: `EditorShell.tsx`, `Timeline.tsx`, `PreviewStage.tsx`, `Inspector.tsx`, `MediaLibrary.tsx`; verificado no app (dois clipes, playhead, ímã/ripple, zoom).
- [x] **F0.6** Texto, transição e filtros aplicáveis com prévia imediata (G01+, F01, E07 básico). — Evidência: `looks.ts` (6 filtros, 3 entradas) + painel de propriedades; no app, o texto entrou como camada própria e a exportação compôs vídeo + texto.
- [x] **F0.7** Exportação 720p/1080p composta pelo mesmo renderizador, com áudio mixado e download do arquivo (L01 essencial). — Evidência: `export.ts`; no app, "Pronto: 1080×1920, 3.0s" com botão Baixar (o preset vale como lado curto: vertical 1080p sai 1080×1920).
- [x] **F0.8** Autosave local (IndexedDB: projeto + blobs) e retomada após recarregar (U10 parcial, M01 parcial). — Evidência: `storage.ts`; no app, uma nova instância na mesma origem (quadro que recarrega `/`) voltou com 3 clipes, marcador, miniaturas e waveform, e a prévia pintou o quadro em 00:00 (pixel conferido).
- [x] **F0.9** Gates locais: testes do motor e do renderizador, `tsc --noEmit`, build de produção e verificação do fluxo no app em execução. — Evidência: 33 testes em 5 arquivos, `tsc --noEmit` limpo, lint sem erros (6 avisos herdados de `components/ui`), `bun run build` verde.

**Gates F0:** G-I — testes verdes ✅, build verde ✅, fluxo verificado no app ✅ (importar 2 clipes, dividir, excluir com ripple, desfazer, exportar). Retomada após recarregar verificada (F0.8). G-E — nenhum. G-P — nenhum (nada publicado nesta fase).

## F1 — MVP de edição (área A, B básico, C01/C05/C11, E01/E02/E14, F01, G texto/SRT, L export)

- [ ] Timeline completa: seleção múltipla em lote, marcadores, navegação rápida, loop e velocidade de prévia, miniaturas e waveform, congelar quadro, reverter, separar áudio (A06, A14, A15, A18, A24, A25, A26, A28). — Parcial: **A06**, **A24** e **A28** (sessão anterior: 38 testes, `tsc`, lint e build verdes) e agora **A14** (`operations.freezeFrame`: divide no playhead, insere o congelado com o quadro em `inPoint`, empurra o resto da trilha, duração editável, sem som), **A18** (`operations.detachAudio`: cópia sincronizada na trilha de áudio e vídeo marcado como mudo/`audioDetached`, um passo de desfazer), **A25** (`navigation.ts` + `TransportBar`: cortes, anterior/próximo, início/fim, tocar seleção) e **A26** (loop de trecho/seleção, velocidade 0,25×–2× e modo só áudio, todos restritos à prévia). Evidência: 51 testes em 7 arquivos, `tsc --noEmit` limpo, lint sem erros (6 avisos herdados de `components/ui`), `bun run build` verde; no app, congelado com quadro idêntico em 00:01,2 e 00:02,6, duração 2,0 s→3,0 s alterada no painel, áudio separado caindo na trilha `Áudio`, próximo/anterior corte levando a 00:01,97/00:00,00, loop voltando ao início, 2× rendendo 1,36 s em 0,7 s e exportação 720p "Pronto: 720×1280, 4.0s". **Falta A15 (reverter)**: a exportação é gravada em tempo real pelo `MediaRecorder`, que não toca mídia de trás para frente; reverter exige pipeline quadro a quadro (decisão registrada no PRD §13.4).
- [ ] Transformação e composição: posição/escala/rotação/âncora, recortar, proporções, PiP, tela dividida, formas e bordas (B01, B03, B04, B18, B19, B25, B27, B28).
- [ ] Texto e legendas: estilos, animação, zona segura, SRT manual, queimar legendas (área G).
- [ ] Áudio: música da biblioteca livre, fade in/out, ducking básico, volume por clipe (área H básica).
- [ ] Cor: os 11 ajustes, nitidez/vinheta/grão, filtros com intensidade e selo de plano, copiar/colar cor (E01, E02, E07, E12).
- [ ] Exportação avançada: presets por rede, resolução/bitrate, exportar trecho, compartilhar (área L básica).

**Gates F1:** G-I — testes verdes, build verde, fluxo de edição exercido no app com mídia real. G-E — nenhum. G-P — nenhum.

## F2 — Edição completa (máscaras, keyframes, velocidade, qualidade, VFX)

- [ ] Máscaras (B06–B09), chroma/luma key, blend modes, remover fundo local (B11–B15), keyframes de opacidade e máscara.
- [ ] Curvas de velocidade, time-lapse, frame echo, loop editável (C02–C12).
- [ ] Qualidade de vídeo: estabilização, ruído, flicker/banding, lente, LOG→709, HDR→SDR, auto reframe, zona segura (D01–D17).
- [ ] Cor avançada: HSL, curvas, rodas, escopos, LUTs, duotone, gradiente, cor por máscara (E03–E20).
- [ ] VFX, transições por máscara e por som, overlays (F02–F26).

**Gates F2:** G-I — testes verdes, build verde, fluxo verificado. G-E — nenhum. G-P — nenhum.

## F3 — IA útil (estúdio, transcrição, segmentação, geração)

- [ ] Estúdio de IA com fila, custo/tempo anunciados, estorno automático em falha (I01–I33).
- [ ] Legendas automáticas, auto cut por silêncio, remover vícios de fala (A16, A17, G).
- [ ] Segmentação/cutout em nuvem, remoção de objeto, upscale, relight, dublagem e vozes (B10, B24, D03, D05, H).
- [ ] Paywall de créditos separado do paywall de qualidade (PRD §4).

**Gates F3:** G-I — implementação e testes locais com provedor simulado. **G-E — credencial de modelo (chave de IA) e teto de custo definido pelo usuário; sem ela a integração fica inativa e a fase aberta.** G-P — termos de uso de IA.

## F4 — Nuvem, conta, equipe, comunidade e biblioteca

- [ ] Conta, projetos na nuvem, sincronização e retomada entre aparelhos (área M).
- [ ] Equipe: convite, papéis, comentários no tempo, aprovação, brand kit, versões (área N).
- [ ] Comunidade e modelos: publicar, usar modelo, seguir, desafios (área J).
- [ ] Biblioteca licenciada com selo de plano e licença válida (área K).

**Gates F4:** G-I — implementação local com backend simulado. **G-E — backend/autenticação gerenciados e licenças de ativos fechadas.** G-P — revisão jurídica das licenças.

## F5 — Planos, créditos e pagamento

- [ ] Tela de planos comparável em 10 segundos, preço local, anual, família/estudante, cancelar em dois toques, restaurar compra (PRD §4).
- [ ] Pacotes de crédito avulsos sem exigir upgrade; selo de plano na biblioteca e na timeline.

**Gates F5:** G-I — fluxo completo com provedor em modo de teste. **G-E — conta de pagamento do usuário e preços aprovados.** G-P — conformidade fiscal e lojas.

## F6 — Android nativo e validação em aparelhos reais (área P)

- [ ] Perfis de desempenho, modo leve, formatos do aparelho, compartilhamento do sistema, segundo plano, privacidade, pt-BR (P01–P12).
- [ ] Laboratório de 10–15 aparelhos, prévia contra exportação, teste de calor, páginas de 16 KB.

**Gates F6:** G-I — código e build local. **G-E — aparelhos físicos e autorização de publicação nas lojas.** G-P — publicação.

**Próximo remix:** F1 — transformação e composição (B01, B03, B04, B18, B19, B25, B27, B28) sobre `src/lib/editor`; A15 (reverter) só depois do pipeline de exportação quadro a quadro descrito no PRD §13.4. F3–F6 dependem de gates externos e ficam abertas.
