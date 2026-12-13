# Roteiro — novo design da Treinos (musculação)

Sem mockup. Base: análise visual de Início, Perfil e **Dieta** (padrão do sistema) + especificações de tema escuro e responsividade.
Prefixo: `tr-`. Escala `--u` própria em `.tr`. Área = **lime** (musculação). Roteiros anteriores: `roteiro-perfil.md`, `roteiro-dieta.md`.

---

## 0. Decisões

| Ponto | Decisão | Por quê |
|---|---|---|
| Layout geral | **Uma coluna**: Hoje → Rotina (abas + bloco + semana) → Semanas do mês → Ganhos do mês | a semana de 7 dias precisa da largura toda (um aside sticky deixaria ~190px por dia) |
| Semana | **Agenda**: cada dia é uma linha (trilho do dia à esquerda, exercícios em grade à direita); descanso vira linha fina. ≤860: **um dia por vez** com faixa de 7 chips sticky (`top: 56px`) | a grade 4+3 atual deixa buracos e no celular 7 cartões empilhados são uma rolagem enorme |
| "Hoje" | Cartão próprio só de musculação (`GymToday`), no topo, receita do `.tcard` da Início; **não** usa `DayActions` (que mostrava a corrida junto) | foco da página |
| Abas de blocos | horizontais com indicador deslizante (GSAP, receita do `.pf-ind`); ≤860 rolagem com scroll-snap | blocos são poucos e nomeados |
| Ações do bloco | visíveis com rótulo ≥1101 com mouse; "⋯" ≤1100 ou `hover: none` | igual à Dieta |
| Mês | **um único seletor** ‹ Mês › para "Semanas do mês" e "Ganhos do mês" | hoje são dois estados independentes |
| Exclusões | `ask(..., { danger: true })` para exercício e bloco; a linha recolhe antes do `update()` | padrão da Dieta |
| Corrida | `Planner` e `Run` ficam **intocados** (só `area="run"` usa o `Planner`); a Treinos ganha componentes novos em `src/components/gym/` | a Corrida será redesenhada depois |
| Componentes compartilhados | `MuscleThumb`/`ExerciseThumb`/`VideoModal`/`ExerciseForm` continuam em `Exercise.jsx` (usados pelo `DayModal`); a Treinos usa um formulário novo `GymExerciseForm` | não quebrar Início/Corrida |

## 1. Estrutura

```
.page.tr
├─ header.tr-head → Title xl "Treinos" + .tr-sub ("2ª semana de dezembro · bloco <chip Hipertrofia> · 4 treinos por semana")
├─ section.h-sec.tr-today → Title "Hoje" + .h-card.tr-hoje
│     título do dia · "5 exercícios · 18 séries · ~45 min" · fila de thumbs (vídeo) · .tbtn.tr-go "Marcar treino como feito"
│     feito: tinta lima + "Treino feito" + desfazer (receita .tbtn.is-done/.tbtn-undo) + burst · descanso: lua violeta
├─ section.h-sec.tr-routine → Title "Rotina" + sub
│     .tr-tabs (role=tablist, .tr-ind deslizante, "+ Novo bloco")
│     .tr-blockbar (tipo · MET · recuperação · "5 dias · 22 exercícios · 76 séries/sem." · Tornar padrão · Editar · Duplicar · Excluir | "⋯")
│     .tr-days (≤860: 7 chips sticky)  ·  ol.tr-week → li.tr-day (is-today / is-rest / is-done)
│        trilho: dia ("Segunda"), selo Hoje, título editável inline, chips de músculos, Toggle Descanso
│        corpo: ul.tr-exs → li.tr-ex (thumb 64u → vídeo · nome 2 linhas · "4 × 8–10" · máquina · ações hover / "⋯") + "+ Adicionar exercício"
├─ section.h-sec.tr-month → Title "Semanas de <mês>" + .tr-monthnav ‹ › · lista .tr-wk (S2 · 7–13 dez · ponto --c · select estilizado · "agora" · "3/4 feitos")
└─ section.h-sec.tr-gains → Title "Ganhos do mês" + 6 Kpi + .tr-vol (séries/semana por músculo, faixa 10–20 como retângulo) + treinos por semana
```

## 2. Comportamento (tudo o que existe hoje continua)

Blocos: criar, editar (nome, tipo `GYM_TYPES`, cor da paleta), duplicar, excluir (≥1 bloco; logs ficam), tornar padrão.
Semanas: `weekAssign[segunda]` por semana do mês; opção "Padrão · <bloco>". Dias: título editável, Descanso, exercícios
(adicionar, editar, ↑↓, remover, abrir vídeo). Exercício: nome (detecção automática de músculos até o usuário mexer), séries, reps
(texto), máquina, músculos (15 chips — mostrar selecionados + "Editar músculos"), imagem (URL/upload 360px), vídeo (link/arquivo no
IndexedDB), notas; "Salvar e adicionar outro" ao criar; "Excluir exercício" ao editar. Hoje: marcar/desfazer (lógica do `toggleGym`
do `Today.jsx`), datas futuras bloqueadas. Ganhos: `gymMonth` (feitos/planejados, aderência, kcal, horas, séries, gordura equivalente,
séries por músculo/semana com faixa 10–20, treinos por semana).

## 3. Cores (bloco de página; auditar como na Dieta)

- Botão concluir/salvar: `--tr-go: var(--pf-save)` / `--tr-go-hover: var(--pf-save-hover)` (o `--gym-btn` claro dá 3,46:1), sem `brightness`.
- **Cor do bloco `--c`** (dado do usuário): derivados calculados **na regra do elemento** que recebe `--c` (um `color-mix` com `--c` no `:root` é inválido):
  `--c-tx = color-mix(--c, --tr-tx-to --tr-tx-amt)` (escuro +12% branco, claro 60% preto → texto ≥ 4,8:1 com qualquer cor da paleta)
  e `--c-edge = color-mix(--c, #000 --tr-edge-amt)` (claro 50% → bordas/indicador ≥ 3,48:1). Pílula cheia: fundo `--c` + texto `--tr-on-c` #0b0e05 (≥ 6:1; **nunca** branco).
- Barras de volume: na faixa `--dt-carb-bar` (lime), abaixo `--dt-kcal-bar` (âmbar), acima `--dt-over` (o `--red` dava 2,48:1), trilho `--dt-trk`, faixa `--tr-band`.
- Descanso: `--violet` sobre `--tr-rest-bg`. Hoje: borda/pílula lime. Feito: tinta lima + check.
- `MuscleThumb` dentro de `.tr`: tokens `--tr-thumb-bg/--tr-fig/--tr-fig-line/--tr-mus/--tr-mus-on` (os globais somem: 1,12:1).
- Chips de músculo: off `--muted` sobre `--chip-bg` + borda `--pf-field-line`; on escuro `--lime-fill`+`--pf-on-neon`, claro `#477100`+branco + ícone check.
- Upload: input de arquivo visualmente oculto (não `hidden`), `label:focus-within` com outline.

## 4. Responsividade

| Faixa | Semana | Outros |
|---|---|---|
| ≥1101 | agenda: trilho `clamp(190px, 220u, 290px)` + exercícios `auto-fill minmax(min(300u,100%),1fr)` | KPIs 6/3 colunas; volume `1.7fr / 1fr` |
| 861–1100 | agenda com trilho 190px, exercícios 2 colunas | ações por "⋯" |
| ≤860 | **chips seg–dom sticky** (`top: 56px`, 7 × ≥44px) + só o dia ativo | Hoje empilhado; semanas em lista; KPIs 2 col.; barras com rótulo em cima |
| altura ≤820 (desktop) | — | título menor, padding-top 80px |
| ≤860 e altura ≤500 | chips sem sticky | — |

Modais (`.tr-form`, `.tr-bform`, `--u: 1px`): mesma receita/painel inferior/ações grudadas da Dieta (generalizar seletores `.dt-form` → `.dt-form, .tr-form, .tr-bform`). Vídeo: largura limitada pela altura no desktop; tela cheia ≤600px. Alvos ≥ 44px; `overflow-x: clip`; `minmax(0, …)`.

## 5. Animações

Entrada por `.h-sec` (receita da Início/Perfil/Dieta) · indicador das abas e dos chips de dia desliza · trocar de bloco/dia: cartões entram (y 12, stagger .04) · Descanso: altura anima · exercício novo entra / removido recolhe · concluir: burst lime + ponto do dia · barras `scaleX` · `prefers-reduced-motion`: instantâneo.

## 6. Arquivos e commits

`src/components/gym/` (`GymToday.jsx`, `GymRoutine.jsx`, `GymMonth.jsx`, `GymForms.jsx`), `Gym` reescrito em `src/pages/Training.jsx`,
CSS `tr-*` no fim de `styles.css`. Commits: roteiro · implementação · auditoria escuro · auditoria responsiva · docs.
