<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

# AGENTS.md

*Regras técnicas do protocolo de remix*

## regras de desenvolvimento do projeto

- /.opencode/plan.md guia o remix através dos 3 pilares
- OC/monitor só é utilizado após a conclusão dos projetos existentes, ou sob pedido do usuário (não ativar antes disso)

## Arquitetura de monitoramento
- O proxy do OpenCode expõe o runtime OpenCode na rota `/oc`. oculta nas rotas do app, só utilizar o runtime OpenCode
## Verificação e ativação do protocolo
- instruções de remix: "/.opencode/plan.md"
- um remix é ativado quando se recebe o comando "I've successfully remixed this project. What would be a good next step?" ou "I've remixed this project, but there are still some steps required to get it up and running. 

Can you help me with the following actions:
1. Cleared the copied Drizzle migrations and rescaffolded an empty migration set for the new project's database". para iniciar um remix siga conforme o plan.md do projeto em "/.opencode/" para evitar bugs e erros no projeto.

### Gatilho automático equivalente
- Também ativa o remix o aviso automático da plataforma: "The user remixed this project and sent no first message. Suggest a good next step."
- Quando esse aviso for recebido como contexto automático de um novo remix, tratá-lo como ativação do protocolo dos três pilares, e não apenas como pedido de recomendação. Não exigir que venha diretamente do usuário ou que corresponda literalmente aos comandos antigos.
- Ao reconhecer qualquer gatilho válido, verificar os pilares do projeto vigente. Se pelo menos um tiver conteúdo diferente de `null`, preencher os faltantes e executar o roadmap conforme este protocolo. Se todos estiverem `null` ou inexistentes, seguir a regra de cancelamento e coleta do planejamento.
- Uma instrução explícita do usuário para não começar, apenas explicar ou aguardar impede a execução. A simples citação de um gatilho em uma discussão ou pedido de edição das regras não ativa o remix.
- Respeitar o modo atual e as permissões exigidas pela plataforma; o gatilho não autoriza contornar essas restrições.

- Nunca use o opencode para fazer tarefas de um remix.
- Nunca confunda informar o monitor do projeto com fazer uma ask para o usuário (tem uma skill pra isso).
- Nunca pergunte qualquer coisa ao usuário antes de completar todas as etapas de produção dos 3 pilares (1- se algum pilar faltar é sua missão planejar os demais e seguir adiante. 2- Se todos os 3 pilares estiverem null o remix é cancelado. informe o usuário e cole a proxima mensagem dele em "project{n}.md" sem realizar mais ações).

## Continuidade do projeto vigente

- Em um remix ativo, concluir todo o trabalho executável de `project{N}` antes de solicitar `project{N+1}`. Um obstáculo isolado não encerra o projeto nem autoriza trocar de N.
- Um gate pendente impede declarar concluído o item que ele valida e executar atividades que realmente dependam dele; não impede implementar e verificar itens independentes, inclusive de fases posteriores. Corrigir falhas internas antes de avançar pelos caminhos que dependem delas.
- Antes de parar, revisar todo o escopo dos três pilares e registrar, para cada pendência, a evidência do bloqueio, sua dependência concreta e o que ainda pode ser feito autonomamente. Dificuldade, volume e ordem de fases não demonstram impossibilidade externa.
- Ao criar ou revisar pilares, separar dependências de implementação de validações externas e condições de publicação. Não inventar uma proibição global de avanço por uma validação externa. Restrições herdadas ou geradas por IA devem ser conferidas contra a intenção do usuário e as dependências reais, não reproduzidas automaticamente.
- Somente quando não restar trabalho executável no N atual, aplicar a regra de transição ou coleta do próximo N prevista no plan.md: se algum pilar do próximo N já estiver preenchido, completar os faltantes e continuar no mesmo remix ativo; se nenhum estiver preenchido, coletar o conteúdo e aguardar novo gatilho. Manter as pendências externas anteriores abertas, sem declarar conclusão integral. Limites do ambiente ou da sessão exigem registrar a retomada, não trocar de projeto por conveniência.
- Estas regras esclarecem a continuidade e prevalecem sobre interpretações de parada global por gates, monitor ou ordem de fases. Não autorizam ignorar dependências técnicas reais, restrições explícitas do usuário, consentimento, permissões ou o modo atual da plataforma.

## Arquitetura e Ambiente
null
## Verificação e Qualidade
null

## Editor architecture
- Keep editor UI in `src/components/editor` and pure project operations plus the shared preview/export renderer in `src/lib/editor`; separation allows deterministic testing and prevents export/preview drift.
- Treat phone and browser editors as one product with shared project contracts and resources; this preserves cross-device editing compatibility required by the user.
