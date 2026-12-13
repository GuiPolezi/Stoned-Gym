# Roteiro — novo design da Corrida

Sem mockup. Base: análise visual de Início, Perfil, Dieta e **Treinos** + especificações de tema escuro e responsividade.
Prefixo: `rn-`. Escala `--u` própria em `.rn`. Área = **cyan**. Roteiros anteriores: perfil, dieta, treinos.

---

## 0. Decisões

| Ponto | Decisão | Por quê |
|---|---|---|
| Layout | **Uma coluna**: Hoje → **Percurso do mês** → Rotina → Semanas do mês → Ganhos do mês | mesmo esqueleto da Treinos; o percurso é a peça principal |
| Mês | **um único estado** em `Run()` para Percurso, Semanas e Ganhos; `MonthNav` aparece no Percurso e nas Semanas | hoje são três estados independentes |
| Hoje | `RunToday` só de corrida (planejada / feita / extra / descanso), receita do `GymToday` | o atual mostrava a musculação junto |
| Registro | um formulário só, `RunLogForm` (tipo, distância com vírgula, tempo `min`/`mm:ss`/`h:mm:ss`, FC; prévia de pace, kcal, VDOT), usado também pela Início e pelo `DayActions` no lugar do `RunDoneForm` | consistência |
| Tipos | `RUN_META`: sigla + **zona de intensidade** (Regenerativo REG z1 · Base/Leve LEV z2 · Longão LON z2 · Fartlek FRT z3 · Resistência/Tempo TMP z4 · Subidas SUB z4 · Velocidade/Intervalado INT z5 · Prova PRV z5). Cor = `--pf-zN` (texto e barra; no claro é a tinta escura — o neon `-fill` reprova contra o cartão); a **sigla** garante que a cor não é a única pista | escala que o usuário já conhece do Perfil, contraste já medido |
| Percurso | `RunRoute` novo: **viewBox = tamanho real do cartão** (ResizeObserver, caminho normalizado com a mesma semente) → rótulos com tamanho real em qualquer tela; marcadores em **JSX** (sem `innerHTML`), dia do mês alternando acima/abaixo e escondido se colidir, tooltip/foco com detalhes; planejadas futuras como pontos vazados; bandeira por `Icon` + "Meta N km"; progresso **cyan sólido** (sem lime); ao marcar/desfazer anima do valor anterior ao novo | o atual fica com rótulos de ~5px no celular, sobrepostos, gradiente lime e reanima do zero |
| Semana | ≥1101 **7 colunas** (tipo, km grande, pace, estrutura, barra de km na cor do tipo); ≤1100 **lista** (um item por dia; sem chips sticky); descanso fino; desligar Descanso num dia sem plano abre o formulário do dia | um item por dia cabe em colunas |
| Genéricos | extrair de `gym/` para `src/components/plan/`: `shared.js` (`PALETTE`, `reduced`, `plural`, `useIndicator`, `useDismiss`), `MonthNav`, `BlockTabs`, `BlockBar`, `WeekAssign`, `BlockForm` (tipos por `area`); a Treinos passa a usá-los **sem mudar de aparência** (classes `tr-*` mantidas, destaque da área por variável) | evitar duplicar tudo |
| Botão | `--rn-go` #0b7680 / claro **#0a6d77**, hover `--rn-go-hover` #0c828d / #085d66 (sem `brightness`); corrigir também `--run-btn` claro (hoje 3,88:1, afeta a Início) | contraste |
| Limpeza | `Planner.jsx`, `RunStats`/`RunRoute`/`GymStats` antigos, `RunDoneForm`, CSS antigo — **em etapa separada**, depois das auditorias | diffs revisáveis |

## 1. Estrutura

```
.page.rn
├─ header.rn-head → Title xl "Corrida" + .rn-sub ("2ª semana de dezembro · bloco <pílula> · 30 km por semana")
├─ section.h-sec.rn-today   → .h-card.rn-hoje (chip do tipo · "7,0 km · alvo 5:40/km · ~40 min" · estrutura · .tbtn.rn-go)
├─ section.h-sec.rn-route   → "Percurso de <mês>" + MonthNav · .h-card (67,0 / 131 km · 51% · "faltam 64 km · no ritmo / 3 km atrás") + SVG
├─ section.h-sec.rn-routine → BlockTabs · BlockBar (km/sem · corridas · maior · carga + barra empilhada por tipo) · .rn-week
├─ section.h-sec.rn-month   → "Semanas de <mês>" + MonthNav · WeekAssign(area="run") (km planejados por semana)
└─ section.h-sec.rn-gains   → 6 Kpi (distância, corridas, tempo/pace, kcal, VO₂ VDOT com +/− vs mês anterior, carga "km × intensidade")
                               · km por semana (colunas cyan + meta) · km por tipo (barras na cor do tipo, com sigla) · previsões (5k/10k/meia/maratona)
```

## 2. Comportamento (tudo continua)

Blocos de corrida (criar/editar com tipo em texto livre + sugestões/duplicar/excluir com `ask` danger/tornar padrão), `weekAssign`,
dias (tipo, distância, pace alvo, estrutura, descanso), registrar corrida planejada ou extra, desfazer/editar registro, datas futuras
bloqueadas, `runMonth` (km, tempo, pace, kcal, maior, VDOT, VO₂ ganho vs mês anterior, km por semana/tipo, carga), previsões Riegel.

## 3. Cores e tokens (bloco de página)

`--rn-go/-hover/-on`, `--rn-route` (trilha base #313b4d / #ddd8ce — o `--route-base` atual some: 1,02:1), `--rn-route-dash`, `--rn-trk: var(--dt-trk)`,
`--rn-halo`, `--rn-glow` (só escuro), `--rn-done-bg/-edge`, `--rn-chip-on-bg/-tx` (cyan sobre chip no claro reprova: 4,49).
Marcadores: `--card-soft` com traço na cor do tipo; datas com `paint-order: stroke` em `--card-soft`. VO₂ em `--violet`; kcal `--amber`.

## 4. Responsividade

| Faixa | Percurso (altura) | Semana | Ganhos |
|---|---|---|---|
| ≥1101 | `clamp(240px, 36vh, 330u)` | 7 colunas | KPIs 3 col.; gráficos 2 col.; previsões 4 |
| 861–1100 | `clamp(220px, 30vh, 300px)` | lista | gráficos 2 col. |
| 600–860 | `clamp(220px, 40vw, 280px)` | lista | empilhado; previsões 2 |
| ≤599 | `clamp(220px, 64vw, 280px)`; nós do caminho ∝ largura | lista (estrutura na 2ª linha) | KPIs 2 col. |
| altura ≤500 | `min(200px, 52vh)` | — | — |

Altura ≤820 no desktop: título menor, padding-top 80px. Formulários `.rn-form` na receita `.tr-form` (painel inferior ≤600, ações grudadas).
Alvos ≥ 44px; `overflow-x: clip`; tipos longos quebram na "/" (`hyphens: auto`), sem `nowrap` fora das abas.

## 5. Animações

Entrada por `.h-sec` · percurso: progresso de 0 (entrada) ou do valor anterior (mudança) com o corredor por `getPointAtLength`, marcadores em stagger, burst cyan ao registrar · trocar de bloco: colunas entram e barras crescem · `prefers-reduced-motion`: instantâneo.

## 6. Commits

roteiro · genéricos `plan/` (Treinos sem mudança visual) · implementação da Corrida · auditoria escuro · auditoria responsiva · limpeza do código antigo · docs.
