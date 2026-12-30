# project1 — planejamento: editor de vídeo que entrega vídeo profissional em minutos

> Reconstrução do planejamento a partir de `prd-project1.md` (o PRD é a fonte do "como"; este arquivo é a fonte do "quê" e do "por quê").
> Precedência de escopo: este planejamento > PRD > roadmap. Precedência de técnica: PRD.

## 1. O problema real

Quem grava no celular quer publicar. Entre gravar e publicar existe um deserto de ferramentas: editores de celular que travam em 4K, escondem o preço até a exportação, marcam o vídeo com marca d'água no primeiro projeto, ou entregam uma timeline de brinquedo que não faz o básico (cortar no quadro, fechar o buraco, desfazer de verdade). Editores de desktop resolvem, mas exigem sentar no computador — e o vídeo está no celular.

As dores concretas que aparecem nas avaliações dos líderes de mercado:

1. **Trava surpresa e preço que sobe sem aviso.** O usuário edita 20 minutos e descobre na exportação que precisa de assinatura, ou que o plano mudou.
2. **Marca d'água intrusiva.** O primeiro vídeo sai marcado, então o app nunca é "usável de verdade" de graça.
3. **Travamento com mídia grande.** 4K, HEVC, arquivos longos derrubam o app ou o navegador.
4. **Créditos confusos.** Não se sabe quanto custa uma geração antes de gerar, e falha não devolve.
5. **Privacidade opaca.** Não fica claro o que sobe para a nuvem e o que fica no aparelho.
6. **Timeline insuficiente.** Falta ímã, ripple, zoom, marcadores, desfazer amplo — o "essencial" que separa edição de recorte.

## 2. A direção do produto

Um editor **não destrutivo** onde o original nunca muda, a prévia é exatamente o que sai na exportação, e o custo (em plano e em crédito) aparece **antes** de qualquer ação que gaste dinheiro ou servidor.

Oito pilares (detalhados no PRD, seção 1): simples por padrão e poderoso por trás; modelos que levam ao viral; IA em todos os passos; timeline de desktop no celular; biblioteca licenciada; rápido e estável; exporta do jeito que cada rede pede; sem pegadinha de plano e custo.

Cinco regras de ouro que nenhuma fase pode violar:

1. O primeiro vídeo sai limpo, sem marca d'água.
2. O que custa servidor por uso é crédito, com custo anunciado antes.
3. Sem paywall surpresa.
4. Edição não destrutiva: o original nunca muda.
5. Privacidade primeiro: o local fica local; o que sobe é explicado.

## 3. Ordem lógica (por que esta e não outra)

A ordem é de **dependência técnica**, não de atratividade comercial:

1. **Antes de qualquer recurso:** um modelo de projeto serializável e um renderizador único usado pela prévia e pela exportação. Sem isso, todo recurso novo cria duas verdades (a tela e o arquivo final) que divergem — e a divergência é a reclamação número um de editores web.
2. **Antes da IA:** a timeline. IA sem timeline é brinquedo: o resultado precisa cair numa timeline manual para ser corrigido.
3. **Antes da nuvem e do pagamento:** o editor funcionando localmente e de graça. Monetizar o que ainda não existe gera paywall surpresa — proibido pela regra 3.
4. **Antes do Android nativo:** a prova técnica na web (F0). Se a composição quadro a quadro não se sustenta em tempo real no navegador, ela também não se sustenta no aparelho, e o desenho precisa mudar antes de existir app nativo.
5. **IA, nuvem, colaboração e planos:** só depois, e cada uma com gate externo explícito (chave de modelo, backend, pagamento). Falta de credencial externa **não** bloqueia o trabalho local independente.

## 4. Escopo

O catálogo do PRD (áreas A a P, ~300 itens) é escopo integral, nenhum item removido em silêncio. A forma de entrega é do agente: a base atual é web (TanStack Start + React 19), e o produto pede Android — a decisão registrada no PRD é entregar primeiro a experiência completa na web, que já atende "abre no celular e no navegador", e tratar o app nativo como fase posterior com gate de dispositivo real.

Nada neste planejamento autoriza reduzir o catálogo. Um item só conta como pronto quando funciona com mídia real, respeita plano e selo, entra no desfazer e no salvamento, tem prévia igual à exportação, trata erro e falta de internet, é acessível e está em pt-BR.

## 5. O que este remix precisa provar

A base do repositório é um placeholder: nenhum recurso do catálogo existe ainda (o protótipo citado na seção 12 do PRD não veio no remix). Portanto a primeira fase executável é a **F0 — prova técnica**, e ela precisa provar três coisas observáveis:

1. Importar mídia real, montar timeline multitrilha e ver a composição na prévia.
2. Editar sem destruir: cortar, dividir, excluir com ripple, desfazer/refazer amplo, com autosave que sobrevive ao recarregamento.
3. Exportar um arquivo cuja composição venha do **mesmo** renderizador da prévia, em 720p e 1080p.
