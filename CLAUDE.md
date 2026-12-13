# CLAUDE.md — Stoned Gym

Contexto do projeto para o Claude Code. Leia antes de qualquer alteração.

> Idioma: toda a interface, textos, comentários e mensagens de commit do projeto são em **português do Brasil**. Responda ao usuário em português.

---

## 1. O que é o projeto

**Stoned Gym** é um sistema web para uma pessoa (ou várias, cada uma com login) acompanhar seus esforços na **academia (musculação)** e na **corrida**, com estatísticas mensais estimadas e um **corpo humano 3D em efeito raio-x** que mostra quais músculos foram treinados e precisam descansar.

Stack: **React 19 + Vite 8 + GSAP 3 (animações) + Three.js (3D)**. Sem backend próprio (por enquanto). Sem TypeScript, sem framework de CSS, sem roteador, sem biblioteca de estado.

---

## 2. Pedido original do usuário (requisitos)

Resumo fiel do que foi pedido — use como fonte da verdade para decisões de produto:

1. **Sistema web com React e GSAP** com animações elegantes e estilizadas.
2. **Usuário e senha** — qualquer pessoa pode criar conta e acompanhar seus próprios esforços.
3. **Rotina de treino por dia da semana** (treino de segunda, terça, quarta…).
   - Cada exercício: **nome**, **quantidade de repetições** (texto livre: `10-12`, `6-8`, `45s`) e **máquina opcional**.
   - Cada exercício mostra uma **pequena imagem** e, ao clicar, abre um **vídeo tutorial** (por **URL** ou **arquivo baixado/enviado**).
4. **Separar treino por semana**: marcar semanas como treino de **Força**, **Resistência**, **Regenerativo** etc.
5. Na página inicial: **calendário estilizado** marcando os dias de treino feitos e **em qual semana do mês estamos**.
6. Poder **marcar o treino do dia como feito**.
7. Poder marcar qualquer dia da semana como **"Descanso"**.
8. **Área de corrida**, semelhante à de treinos:
   - Marcar os dias de corrida e a **distância** desejada.
   - **Visualização de um percurso** que vai aumentando conforme os dias corridos são marcados.
   - Tipos de corrida: **regenerativo, longão, resistência, velocidade**, etc.
   - Visualização **mensal** somando os dias feitos: **calorias** gastas (média), **distância**, **VO₂ ganho**, e outras métricas "ganhas" correndo.
9. **Área de treino** também com visualização mensal dos **ganhos** (médias).
10. Na página inicial, em destaque: **corpo humano 3D com Three.js em efeito raio-x** (referência: imagem anatômica muscular frontal, pose em "A"). Se o treino de segunda (perna: quadríceps e posterior) foi feito, essas áreas devem aparecer **em vermelho** indicando que devem descansar.
11. **Dados do usuário** para cálculos: peso, altura, idade — e outros campos levantados por pesquisa para melhorar a precisão (ver §7).

---

## 3. Como rodar

```bash
npm install
npm run dev       # servidor de desenvolvimento (Vite)
npm run build     # gera dist/index.html — UM arquivo autocontido (vite-plugin-singlefile)
npm run preview
npm run lint      # oxlint
npm run build:anatomy  # regenera public/models/anatomy.glb a partir do Z-Anatomy (raramente necessário)
```

O build em **arquivo único** existe porque o app foi publicado como *artifact* do Claude (página hospedada em claude.ai). Se o projeto passar a ser hospedado normalmente (Vercel, Netlify, etc.), o `viteSingleFile()` em `vite.config.js` pode ser removido.
A exceção é o modelo 3D: `public/models/anatomy.glb` (~1,4 MB) é copiado para `dist/models/` e baixado pela URL relativa `models/anatomy.glb` — publique a pasta `dist/` inteira, não só o `index.html`.

Fontes são self-hosted via `@fontsource` (subset `latin-*`): **Unbounded** (display), **Manrope** (texto), **JetBrains Mono** (números/rótulos técnicos).

---

## 4. Estrutura de arquivos

```
src/
├── main.jsx                 # entrada: importa fontes, styles.css, renderiza <App/>
├── App.jsx                  # StoreProvider + Shell (TopNav, troca de página, onboarding)
├── store.jsx                # React Context: user, data, login/register/logout, update(fn), replaceData
├── styles.css               # TODO o CSS (tokens em :root, sem CSS modules)
├── lib/
│   ├── dates.js             # helpers de data (semana começa na SEGUNDA), nomes PT-BR
│   ├── calc.js              # todas as fórmulas fisiológicas + formatação (pace, duração, números pt-BR)
│   ├── muscles.js           # 15 grupos musculares, detecção por nome do exercício (regex), horas de recuperação
│   ├── model.js             # modelo de dados, seed inicial, resolução de plano por data, logs, estado muscular, sequência
│   ├── storage.js           # localStorage + sync em nuvem (db do artifact) + IndexedDB (vídeos) + hash de senha
│   ├── theme.js             # tema claro/escuro (useTheme, toggleTheme, initTheme)
│   ├── media.js             # resizeImage (upload de imagem 360px) e safeUrl (só https)
│   ├── stats.js             # gymMonth/runMonth: agregações mensais (Início, Treinos, Corrida)
│   ├── burst.js             # partículas GSAP ao concluir treino/corrida
│   └── anatomyMap.json      # gerado pelo build:anatomy (nome no FBX → grupo/nome PT-BR/camada); só referência
├── components/
│   ├── ui.jsx               # Icon, ThemeToggle, Modal, Counter, Title, Kpi, Toggle, ask/notify, inArtifact
│   ├── Body3D.jsx           # corpo humano 3D (raio-x / anatômico): cena, câmera, HUD, card, legenda — carregado com lazy()
│   ├── body3d/
│   │   ├── anatomy.js       # baixa e monta o .glb (BVH, material raio-x + gêmeo realista por mesh)
│   │   ├── procedural.js    # corpo procedural antigo: placeholder enquanto o .glb baixa e fallback se falhar
│   │   ├── xray.js          # ShaderMaterial raio-x (fresnel, varredura, pulso, fibras, uClip)
│   │   ├── flesh.js         # modo Anatômico: luz/environment, cor por estado, varredura da troca de modo
│   │   ├── picking.js       # hover, clique/toque sem arrastar, camadas visíveis, alvos do contorno
│   │   ├── female.js        # corpo feminino: deformação por altura, braços pelo eixo, mamas (tecido, não músculo)
│   │   ├── eyes.js          # olhos procedurais nas órbitas (raio-x: globo + íris em anel; anatômico: esclera/íris/pupila)
│   │   ├── heat.js          # mapa de calor por séries da semana (cor + gradiente CSS)
│   │   └── MuscleCard.jsx   # card do músculo selecionado (estado + exercícios do plano)
│   ├── Calendar.jsx         # calendário mensal com coluna de semanas S1–S5
│   ├── DayPanel.jsx         # DayActions (cards "treino/corrida do dia" + concluir), DayModal (registro de corrida = RunLogForm)
│   ├── Backdrop.jsx         # fundo do app: gradiente + manchas de luz que derivam (GSAP) + grão (feTurbulence)
│   ├── TopNav.jsx           # menu fixo no topo (todas as páginas): página atual, marca, tema, sair, lista de páginas
│   ├── home/Today.jsx       # cards "treino de hoje" e "corrida de hoje" da Home (concluir/desfazer, Ver Detalhes)
│   ├── Exercise.jsx         # MuscleThumb (SVG), ExerciseThumb, VideoModal, youtubeId (o formulário é o GymExerciseForm)
│   ├── GlassIcons.jsx       # ícones de vidro da faixa do login (ordem = história planta → treino → descanso) + GlassDefs
│   ├── plan/                # genéricos de planejamento (area="gym"|"run"): BlockTabs (+BlockPanel), BlockBar, BlockForm, WeekAssign, MonthNav, shared.js (PALETTE, AREA, useBlockOps…)
│   ├── run/                 # Corrida: RunToday, RunRoute (percurso), RunRoutine, RunGains, RunForms (RunDayForm, RunLogForm), TypeChip, shared.js
│   └── gym/                 # Treinos: GymToday (Hoje), GymRoutine (abas, barra do bloco, agenda/chips de dia, exercícios), GymMonth (semanas do mês + ganhos), GymForms (exercício e bloco), shared.js
└── pages/
    ├── Auth.jsx             # login / criar conta: metade esquerda (letreiro do Loader + faixa de vidro) segue o tema, painel direito é ilha escura
    ├── Home.jsx             # duas colunas: conteúdo que rola (Hoje, estado muscular, estatísticas, calendário, atalhos) + corpo 3D fixo
    ├── Training.jsx         # exporta <Gym/> (Treinos, monta components/gym/) e <Run/> (Corrida, monta components/run/)
    ├── Diet.jsx             # Dieta: linha do tempo de refeições, resumo do dia (anel kcal × meta, proteína, macros), modais, observações
    └── Profile.jsx          # "Meus Dados" e Primeiro passo: abas de seções, autosave, avanço automático, Zonas Cardíacas, Números, modal "Como calculamos"
```

---

## 5. Arquitetura

### 5.1 Navegação
Não há roteador. `Shell` (em `App.jsx`) mantém `page` em `useState` (`'home' | 'gym' | 'run' | 'diet' | 'profile'`). Se o perfil não tem nome/idade/peso/altura, força a tela de **onboarding** (`<Profile onboarding/>`). Como o Perfil salva sozinho, os obrigatórios são gravados no meio do preenchimento: `onbUser` (ajustado durante o render, sem effect) trava o Primeiro passo até `onDone()` ("Salvar e entrar"). Ao trocar de usuário, volta para `home`.

**Menu (`TopNav`)**: fixo no topo em todas as páginas (`position: fixed`, não some ao rolar). À esquerda, a página atual + `SyncBadge` (ganham vidro quando o conteúdo rola por baixo); à direita, "Stoned Gym", `ThemeToggle`, sair e a lista de páginas alinhada à direita. Ao focar um item (mouse ou teclado), ele cresce e os outros encolhem — altura de cada `.tn-row` e `fontSize` animados com GSAP num único `useLayoutEffect` (o estado decide, o GSAP só anima até lá). Fora da Home, ao rolar (> 40px) a lista recolhe e mostra só a página atual sobre vidro; volta a abrir no hover. ≤860px a lista fica escondida e abre pelo botão de menu (`.tn-burger`). Durante o onboarding os itens ficam desabilitados. ≤860px, com a página rolada, uma faixa de vidro de ponta a ponta (`.tn-band`, 56px; mesma `useLayoutEffect` do `.tn-left-glass`) cobre crumb, marca e botões — a faixa de abas sticky do Perfil começa exatamente em `top: 56px`. Páginas internas têm `padding-top: 92px` (72px ≤860px).

### 5.2 Estado
- `StoreProvider` (`store.jsx`) guarda `user` (username minúsculo) e `data` (objeto inteiro do usuário).
- **Toda mutação passa por `update(fn)`**: faz `structuredClone` de `data`, aplica `fn(draft)`, seta `updatedAt = Date.now()`, persiste com `saveData` e atualiza o estado. Escreva mutações no estilo "imperativo sobre o draft":
  ```js
  update((d) => { d.gym.blocks.push(novoBloco) })
  ```
- `replaceData(d)` substitui tudo (usado pela importação de backup — hoje sem botão na UI).
- Não há memoização global; componentes derivam o que precisam de `data` com `useMemo`.

### 5.3 Persistência (`lib/storage.js`)
Três camadas:
1. **localStorage** (sempre):
   - `sg:accounts` → `{ [username]: { salt, hash, createdAt } }`
   - `sg:data:<username>` → objeto de dados do usuário
   - `sg:session` → username logado
2. **Nuvem opcional** — só funciona quando o app roda como artifact do Claude (`window.claude.use('db')` + `use('user')`). Documentos privados do visitante em `data/users/<uid>/sg_accounts` e `data/users/<uid>/sg_u_<username>` (`{ json, updatedAt }`). Regra de conflito: **o mais recente por `updatedAt` vence**. Escritas com debounce de 1,2s e fila de uma escrita por documento. Se o JSON passar de ~240 KB, envia sem imagens `data:` dos exercícios. Fora do Claude, `initCloud()` retorna `null` e tudo segue local.
3. **IndexedDB** (`stoned-gym-media`, store `files`) para **arquivos de vídeo** enviados (`putMedia/getMedia`). Ficam só no dispositivo.

Status de sync é emitido por `onSyncStatus` e exibido em `<SyncBadge/>` (`local`, `cloud`, `cloud-saving`, `cloud-error`, `local-full`).

**Senhas:** PBKDF2-SHA256, 120.000 iterações, salt aleatório de 16 bytes (Web Crypto). Isso é autenticação **local** — não é segurança de servidor. Para produção multiusuário real, ver §10.

### 5.4 Modelo de dados (`lib/model.js`)

```js
{
  version: 1,
  updatedAt: number,
  profile: {
    name, sex: 'm'|'f', age, weight /*kg*/, height /*cm*/,
    restHR, maxHR, neck, waist, hip /*cm*/,
    activity /*1.2..1.9*/, goal: 'cut'|'maintain'|'bulk'|'perf',
    experience: 'ini'|'inter'|'adv', sleep, cooper /*m em 12min*/, best5k /*'mm:ss'*/, weeklyKm
  },
  weights: [{ date: 'YYYY-MM-DD', weight }],          // histórico (1 por dia), gravado ao salvar o perfil
  gym: {
    blocks: [{
      id, name, type /*GYM_TYPES*/, color,
      days: [ /* 7 itens, índice 0 = SEGUNDA … 6 = DOMINGO */
        { rest: bool, title, exercises: [{
            id, name, sets, reps /*string*/, machine, muscles: [muscleKey],
            image /*'' | dataURL | https URL*/,
            video: null | { kind: 'url', url } | { kind: 'file', fileId, name },
            notes
        }] }
      ]
    }],
    defaultBlock: blockId,
    weekAssign: { 'YYYY-MM-DD(da segunda)': blockId }   // override por semana
  },
  run: {
    blocks: [{ id, name, type /*texto livre*/, color,
      days: [ { rest, type /*RUN_TYPES*/, distance /*km*/, pace /*'m:ss'*/, notes } ×7 ] }],
    defaultBlock, weekAssign
  },
  logs: {
    'YYYY-MM-DD': {
      gym?: { blockId, blockName, type, title, muscles, sets: {muscle: n}, totalSets, minutes, met, kcal, at /*ISO*/ },
      run?: { type, distance, minutes, avgHR, kcal, at }
    }
  },
  diet?: {                                            // ausente em contas criadas antes da área de dieta
    meals: [{ id, name, time /*'HH:MM' ou ''*/,
      foods: [{ id, name, qty /*texto livre*/, kcal /*null = 4P+4C+9G*/, protein, carbs, fat /*g ou null*/ }] }],
    notes
  }
}
```

Conceitos-chave:
- **Bloco** = rotina semanal de 7 dias (ex.: "Força", "Hipertrofia"). É assim que "separar treino por semana" foi implementado: cada semana do mês usa o `weekAssign[segundaDaSemana]` ou cai no `defaultBlock`.
- `blockFor(area, date)` / `planFor(data, date)` resolvem o plano de qualquer data.
- **Logs guardam um snapshot** (músculos, séries, kcal) no momento em que o treino é marcado — editar o plano depois não altera o histórico.
- `gymLogFrom` estima a duração como `max(20, totalSeries × 2,6 min)` quando não informada.
- `muscleStatus(data)` calcula, para cada músculo: `level: 'fresh'|'week'|'recovering'`, `amount` (0–1, intensidade da recuperação pendente), `left` (horas restantes), `weekSets`. Corridas também "cansam" quadríceps, posterior, panturrilhas e glúteos, com recuperação por tipo (`RUN_RECOVERY_H`). Horas de recuperação da musculação por tipo de bloco: `RECOVERY_H` em `muscles.js`.
- `streak(data)` conta dias seguidos cumprindo o plano; dias sem nada planejado não quebram.
- **Dieta**: um plano único (vale para todos os dias). Leia sempre com `dietOf(data)` (devolve o padrão de 4 refeições com IDs fixos se `data.diet` não existe) e escreva com `update((d) => { const dt = ensureDiet(d); … })`. Totais: `mealTotals`, `dietTotals`; `foodKcal` usa o kcal informado ou 4·P + 4·C + 9·G. A página compara com `calorieTarget(profile)` (±5%) e proteína 1,6–2,2 g/kg.
- `seedData()` cria conta nova já com 4 blocos de musculação (Força, Hipertrofia, Resistência, Regenerativo — mesma divisão, faixas de repetição diferentes) e 2 de corrida (Base aeróbica, Construção), além da dieta padrão (Café da manhã, Almoço, Lanche da tarde, Jantar, sem alimentos).

### 5.5 Datas (`lib/dates.js`)
- **Semana começa na segunda.** `dow(d)` retorna 0=segunda … 6=domingo (diferente de `Date.getDay()`).
- Chaves de data são strings locais `YYYY-MM-DD` (`ymd`) — **nunca** use `toISOString()` para chave de dia (fuso America/Sao_Paulo quebraria).
- `weekKey(d)` = `ymd` da segunda-feira da semana.
- `monthWeeks(y, m)` = semanas (seg→dom) que cobrem o mês; `weekOfMonth(d)` = S1…S5.

### 5.6 Grupos musculares (`lib/muscles.js`)
Chaves: `chest, shoulders, biceps, triceps, forearms, abs, obliques, traps, lats, lowerback, glutes, quads, hamstrings, adductors, calves` (rótulos em PT-BR em `MUSCLES`).
`detectMuscles(nome)` aplica uma lista de regex (`RULES`) em português/inglês — ex.: "agach|leg press|extensora" → quadríceps + glúteos. O formulário de exercício detecta automaticamente até o usuário mexer manualmente nos chips.
**Ao adicionar um grupo muscular novo**: atualize `MUSCLES`, as regex, o `MAP` em `scripts/build-anatomy.mjs` (e rode `npm run build:anatomy`), os meshes de `body3d/procedural.js` (`buildBody`) e as elipses de `FRONT/BACK` em `Exercise.jsx` (`MuscleThumb`).

---

## 6. Componentes principais

### Body3D (`components/Body3D.jsx` + `components/body3d/`)
Props: `status` (`muscleStatus`), `exercises` (`exercisesByMuscle`), `onPlan` (abre Treinos), `height`, `sex` (`'m'|'f'`, do perfil), `highlight` (chave de músculo contornada, vinda do hover na lista "Estado Muscular"), `surface` (`'card'` padrão | `'float'`). A Home importa com `lazy()`: Three.js só carrega quando a Home abre.
- **Superfície `float`** (a Home usa): sem cartão — o canvas é **transparente** (`alpha: true`, clear alpha 0) e a página aparece atrás. **Sem zoom** (`controls.enableZoom = false`): a distância é a do enquadramento (`frameFor`, corpo inteiro) e a roda do mouse sobre o corpo rola a página; arrastar continua girando. No toque, o canvas usa `touch-action: pan-y` (o `OrbitControls` põe `none` no `connect()`): deslizar na vertical sobre o corpo rola a página e arrastar na horizontal gira. Não limpe com a cor da página: depois do pós-processamento ela sai mais clara que o fundo e mostra a borda do retângulo. As bordas do canvas esmaecem por `mask-image` (grade/partículas/brilho não terminam num corte reto). Segue o tema da página (`useTheme` → `applyTheme`): no **claro** o raio-x vira "tinta" (`setInk` em `xray.js`: `uInk` + `NormalBlending`, já que o brilho aditivo some no branco), sem bloom, e o contorno vira traço escuro com mistura normal. Grade e partículas ficam desligadas no `float` nos dois temas, e os anéis do chão só aparecem no claro (no escuro eram ruído tracejado em volta do corpo); a superfície `card` mantém os três. Layout: legenda + Raio-X/Anatômico embaixo à direita; tag do modo, Frente/Costas/Lado e Estado/Volume/camadas num `.body3d-dock` embaixo à esquerda, que aparece com GSAP ao passar o mouse (sempre visível em `hover: none`). A bolinha "Pronto para treinar" muda de cor por modo (raio-x claro `#237cbd`, raio-x escuro `COLORS.fresh`, anatômico `FLESH_DOT`). O tooltip/card continuam ilhas escuras; dentro da ilha, use os tokens `--pg-*` para cores que devem seguir o tema da página.
- **Modelo**: músculos individuais do **Z-Anatomy** (CC BY-SA 4.0, derivado do BodyParts3D) em `public/models/anatomy.glb` — ~215 meshes (incluindo ~50 músculos da face e do pescoço, `HEAD_MAP`, todos `neutral`), ~280 mil triângulos, quantizado (`KHR_mesh_quantization`) e comprimido com meshopt (`MeshoptDecoder`). Gerado por `scripts/build-anatomy.mjs` (FBX em commit fixo + SHA-256, cache em `scripts/.cache/`, fora do git). Cada nó traz em `extras` → `userData`: `muscle` (chave de `MUSCLES`, `'neutral'` = fora dos grupos, `'tendon'`), `part` (nome PT-BR), `side` (`L`/`R`), `layer` (`sup`/`deep`/`tendon`), `axis` (eixo das fibras). Créditos em `public/models/ATTRIBUTION.md` e no Perfil ("Como calculamos").
- **Topologia**: o lado esquerdo do Z-Anatomy é o direito espelhado. O pipeline (`fixWinding`) e o `fixTopology` de `anatomy.js` (na carga) dão a cada malha um índice **próprio** (o `computeBoundsTree` reordena o índice no lugar; índice compartilhado corrompe a BVH da outra malha) e viram os triângulos de malhas com volume negativo. Sem isso o hover atravessa os músculos de um dos lados.
- **Rosto**: músculos faciais reais do Z-Anatomy (camada `sup`, fora dos 15 grupos) + olhos procedurais (`eyes.js`, posicionados pela parte palpebral do orbicular do olho). Os olhos entram em `meshes` (seguem a camada superficial), não são selecionáveis, e seus materiais realistas vão em `fleshExtra` (só para o corte da varredura).
- **Corpo feminino** (`female.js`, preparado no `loadAnatomy` em espaço do modelo): `a.setSex('f'|'m')` deforma as posições (viram Float32; o original fica guardado) → normais → BVH de novo, e devolve o topo do corpo para o enquadramento. Altura × 0,93, perfil de largura por altura (`SX`: ombros/cintura estreitos, quadril largo, volta a 1 no joelho); tronco escala em x limitado a `|x| ≤ E` e o braço inteiro só se desloca com o ombro e afina em torno do eixo (centroides por faixa de altura), para não entortar. Mamas: volume aproximado sobre o peitoral maior, `neutral`/`sup`, selecionáveis como "Mama (tecido mamário)"; ficam sempre na árvore (o dispose as alcança) e só entram em `meshes`/`pickables` no feminino. Trocar o sexo no Perfil troca o corpo sem recarregar o `.glb` (~250 ms); o procedural do carregamento é sempre masculino.
- **Carregamento**: o corpo **procedural** (`procedural.js`) aparece na hora; quando o `.glb` chega (progresso real por `Content-Length`), o procedural some e o anatômico cresce. Se o download falhar, o procedural fica ("modo simplificado"). O fetch é cancelado com `AbortController` no unmount.
- **Dois modos por mesh**: material raio-x (`xray.js`: fresnel + varredura `uScanY` + pulso + hover + estrias de fibra `uPerp`/`uFiber` + corte `uClip`, `AdditiveBlending`, `depthWrite: false`) e um **gêmeo** `MeshPhysicalMaterial` (carne, tendões marfim) que compartilha a geometria e o BVH (`mesh.userData.twin`). Troca Raio-X ↔ Anatômico com uma linha de varredura (`createModeSwitch` em `flesh.js`: plano de clipping no realista, `uClip` no raio-x; inverte sem salto se clicar no meio). Preferência em `localStorage` `sg:body3d-mode` (por dispositivo). O Anatômico liga `RoomEnvironment` + luz key/rim e tone mapping ACES; o bloom muda por modo.
- **Estado**: `applyAll` → uniforms do raio-x (`TONE` por corpo, para a mistura aditiva não estourar no bloom) + `userData` dos gêmeos (`week/hot/amount/heat/heatMix`), pintados a cada quadro por `paintFlesh`. **Estado | Volume**: no Volume a cor vem de `heatColor(séries da semana)` (frio → lime na faixa 10–20 → âmbar/vermelho), com legenda em gradiente.
- **Interação** (`picking.js`): hover com raycast acelerado (`three-mesh-bvh`, `firstHitOnly`) → tooltip; **clique/toque sem arrastar** (< 6 px, < 500 ms, um dedo) fixa o músculo e abre o `MuscleCard` (estado + exercícios do plano; fecha no X, Esc ou clique fora). `OutlinePass` contorna hover/seleção (o gêmeo no Anatômico; desligado ≤860px como o bloom). Toggles de **camadas** (superficial/profundo/tendões) mudam `visible` no raio-x e no gêmeo e tiram do raycast o que sumiu (o `Raycaster` ignora `visible`).
- **Câmera**: `OrbitControls` (autoRotate, sem pan), Frente/Costas/Lado com GSAP. `frameFor()` enquadra o corpo inteiro (`HEAD` = folga acima do topo da cabeça) na área livre entre o HUD e o rodapé medidos; `ResizeObserver` no canvas, HUD e rodapé — mudança de HUD/legenda que não altera o enquadramento não mexe na câmera (preserva zoom). Também grava `--hud-b`/`--foot-h` para o card.
- **Desempenho**: render só com o card visível (`IntersectionObserver`) e a aba em primeiro plano; bloom e contorno desligados ≤860px.
- O `useEffect` de montagem cria tudo uma vez e faz **dispose completo** no unmount (geometrias, BVH, materiais, environment, cada pass do composer — o `EffectComposer` não libera os passes —, `forceContextLoss`); tweens GSAP são mortos. Um segundo `useEffect([status])` só reaplica o estado. Mantenha essa separação. Em DEV, `window.__body3d` (`status(s)`, `memory()`) e `window.__body3dLastMemory` ajudam a testar estados e vazamento de GPU sem mexer nos dados (após o unmount, sobra 1 textura: o DFG_LUT global do three).

### Planejamento (`components/plan/`)
Genéricos com `area="gym"|"run"` (diferenças em `AREA` de `plan/shared.js`), usados pela Treinos e pela Corrida: `BlockTabs`/`BlockPanel` (abas dos blocos com indicador deslizante e "+ Novo bloco"), `BlockBar` (bloco selecionado + Tornar padrão/Editar/Duplicar/Excluir, no menu "⋯" ≤1100px), `BlockForm` (nome, tipo, cor da `PALETTE`), `WeekAssign` ("Semanas de <mês>": bloco de cada semana em `weekAssign`), `MonthNav` (‹ mês ›). `useBlockOps` concentra criar/duplicar/excluir (`ask` danger)/tornar padrão.

### Corrida (`components/run/`)
`RunToday` (Hoje), `RunRoute` (percurso do mês em SVG no tamanho do cartão: trilha com semente por mês, progresso = km feitos ÷ km planejados, corredor e marcadores com rótulos sem colisão), `RunRoutine` (abas + barra do bloco + semana), `RunGains` (KPIs, km por semana/tipo, VO₂ ganho vs mês anterior, previsões Riegel), `TypeChip` (sigla + cor da zona `--pf-zN`). `RunForms.jsx`: `RunDayForm` (dia do plano: tipo, distância, pace alvo, estrutura) e **`RunLogForm`** (registro de corrida planejada ou extra: tipo, distância, tempo em min/mm:ss/h:mm:ss, FC média, prévia de pace/kcal/VDOT, "Excluir registro") — usado pela Corrida, pela Início e pelo `DayActions`.

### DayPanel (`components/DayPanel.jsx`)
`DayActions({date, compact, only})` mostra treino e corrida planejados da data (`only: 'gym' | 'run'` mostra só um cartão) e os botões **"Marcar treino como feito"** (toggle) e **"Marcar corrida como feita"** (abre o `RunLogForm` de `run/RunForms.jsx`). Datas futuras ficam bloqueadas. Corrida extra (sem plano) pode ser registrada. Efeito `burst()` (`lib/burst.js`) de partículas com GSAP ao concluir. `DayModal({date, only})` é o popup do dia: o calendário abre o dia completo; os "Ver Detalhes" de treino/corrida da Início abrem hoje com `only` (título "Treino · …" / "Corrida · …").

### Agregações (`lib/stats.js`)
- `gymMonth(data, y, m)`: feitos vs planejados, aderência, kcal, minutos, séries totais, séries por músculo (média semanal; faixa de referência 10–20 séries/semana), treinos por semana.
- `runMonth(data, y, m)`: km, tempo, pace, kcal, maior corrida, melhor VDOT (VO₂) do mês, km por semana e por tipo, carga (`km × RUN_LOAD[tipo]`).

### Exercise (`components/Exercise.jsx`)
- `MuscleThumb`: mini silhueta SVG frente/costas com os músculos do exercício acesos — é a **imagem padrão** quando não há imagem.
- `ExerciseThumb`: prioridade de imagem → upload (`data:`) ou URL `https` → thumb do YouTube → `MuscleThumb` (fallback em `onError`).
- `VideoModal`: YouTube/Vimeo via iframe; `.mp4`/URL direta via `<video>`; arquivo do IndexedDB via `URL.createObjectURL`. **Dentro do artifact do Claude** (`inArtifact()`), iframes externos são bloqueados — mostra um card com link "Assistir no YouTube ↗".
- O formulário de exercício é o `GymExerciseForm` (`gym/GymForms.jsx`): imagens enviadas são redimensionadas para 360px JPEG (`resizeImage`) e guardadas como dataURL; vídeos enviados vão para o IndexedDB.

### ui.jsx
`Icon` (paths SVG inline em `P`), `Modal` (portal + animação GSAP + Esc), `Counter` (número animado com GSAP, formato pt-BR), `ThemeToggle`, `Title` (título em máscara), `Kpi` (cartão de número), `Toggle` (Descanso na Treinos/Corrida), **`ask()` / `notify()`** (`ask(msg, { danger: true })` deixa o botão de confirmar vermelho — `.btn.danger-fill`, tokens `--danger*` — para exclusões; substitutos de `confirm`/`alert`, que o sandbox do artifact bloqueia — **não use `alert/confirm/prompt` nativos**), `inArtifact()`.

---

## 7. Fórmulas (`lib/calc.js`) — todas são estimativas

| Métrica | Fórmula |
|---|---|
| IMC | peso / altura(m)² |
| % gordura | Marinha dos EUA (métrica). Homem: `495/(1.0324 − 0.19077·log10(cintura−pescoço) + 0.15456·log10(altura)) − 450`. Mulher: `495/(1.29579 − 0.35004·log10(cintura+quadril−pescoço) + 0.221·log10(altura)) − 450` |
| TMB | Katch-McArdle `370 + 21,6 × massa magra` se houver % gordura; senão Mifflin-St Jeor `10P + 6,25A − 5I + 5 (H) / −161 (M)` |
| GET (TDEE) | TMB × fator de atividade (1,2 / 1,375 / 1,55 / 1,725 / 1,9) |
| Meta calórica | GET × (1 + ajuste do objetivo: −15%, 0, +10%, +5%) |
| FC máx | medida, ou Tanaka `208 − 0,7 × idade` |
| Zonas de FC | Karvonen (com FC repouso) ou % da FC máx; Z1–Z5 = 50–60…90–100% |
| VO₂máx | média dos métodos disponíveis: Uth `15,3 (H) / 14,5 (M) × FCmáx/FCrep`; Cooper `(d − 504,9)/44,73`; VDOT do melhor 5 km |
| VDOT (Daniels) | `VO2 = −4,60 + 0,182258v + 0,000104v²`; `%máx = 0,8 + 0,1894393e^(−0,012778t) + 0,2989558e^(−0,1932605t)`; VDOT = VO2/%máx (v em m/min, t em min; só corridas ≥ 8 min) |
| kcal corrida | ACSM: `VO2 = 0,2·v + 3,5` (v ≥ 134 m/min) ou `0,1·v + 3,5` (caminhada); `kcal = VO2 × kg / 1000 × 5 × min` |
| kcal musculação | `MET × 3,5 × kg / 200 × min`; METs do Compêndio 2024: Força 5,0 · Hipertrofia 6,0 · Resistência 5,8 · Funcional 6,0 · Regenerativo 3,5 |
| Previsão de prova | Riegel `T2 = T1 × (D2/D1)^1,06` |
| Gordura equivalente | kcal ÷ 7.700 (aprox.) |
| Proteína / água | 1,6–2,2 g/kg/dia · ~35 ml/kg/dia |

Fontes listadas na página de Perfil (`SOURCES`). Nunca apresente esses números como diagnóstico; a UI sempre rotula como "estimado".

---

## 8. Design e animação

- **Tema claro e escuro**: tokens em `styles.css` — escuro em `:root` (padrão), claro em `:root[data-theme="light"]`. O claro é uma paleta "pedra": off-white quente (`--bg #f1eee8`, cartões `--panel #fbfaf7`/`--card-soft #f8f6f2`, cinzas quentes no texto secundário; contraste dos textos ≥ 4,5:1). Escuro: `--bg #07090d`, `--panel #181e29` (`--panel2 #1e2532`, `--card-soft #1a202b`, bordas `--line #262e3c`/`--line2 #343e50`; texto secundário `--muted #9aa6b8` e `--dim #808ea2`, ambos ≥ 4,5:1 nas superfícies do app), `--lime #d4ff3a` (musculação / ação principal), `--cyan #6ee7ff` (corrida / raio-x), `--red #ff3b55` (recuperando), `--amber #ffae3d` (semana / calorias), `--violet #b693ff` (descanso / VO₂).
  - **Fundo** (`<Backdrop/>`, renderizado no `Shell`): camada `position: fixed; z-index: -1` dentro do `#root` (atrás de todo o conteúdo; o canvas transparente do corpo 3D mostra ela). Gradiente `--bd-top → --bd-bot`, três manchas radiais `--aur-a/b/c` (lima, ciano, pêssego no claro) que derivam devagar com GSAP — só `transform`, sem animação com movimento reduzido — e grão SVG (`feTurbulence`) em `soft-light` com `--grain-op`. A tela de carregamento (`Loader.jsx`) também renderiza o `<Backdrop/>`, sempre com a paleta clara (o `.loader` redeclara `--bd-*`/`--aur-*`/`--grain-op`: o letreiro escuro e a fumaça cinza pedem fundo claro nos dois temas); o `sg-boot` do `index.html` usa a mesma cor de base (`#f1eee8`). No login o fundo é o da própria tela.
  - `lib/theme.js` (`useTheme`, `toggleTheme`, `initTheme`) aplica `data-theme` no `<html>` e salva em `localStorage` (`sg:theme`, por dispositivo — não vai para `data`). Sem escolha salva, segue `prefers-color-scheme`. Um script inline no `index.html` aplica o tema antes do primeiro paint. Botão `<ThemeToggle/>` (ui.jsx) no menu do topo e na tela de login.
  - `--lime`/`--cyan`/… são para **texto, traço e barras** (no claro viram tons escuros legíveis); fundos neon de botões/pílulas usam `--lime-fill`/`--cyan-fill`. Cor de bloco (`--c`, vinda do usuário) usada como texto passa por `color-mix(in srgb, var(--c), #000 var(--ink))`.
  - **Não use cores fixas** (`#fff`, `#0a0d13`…) para fundo/texto: crie um token nos dois blocos. `.body3d`, `.video-wrap` e `.auth-panel` redeclaram os tokens escuros ("ilhas escuras"): o raio-x, o player e o painel do login ficam escuros nos dois temas. Tokens do login: `--wm-*` (letreiro), `--glass-*` (vidro), `--gi-*` (ícones de vidro). `--pg-text/--pg-muted/--pg-chip/--pg-line/--pg-bg` são declarados só no `:root` e guardam o valor do tema **da página** mesmo dentro de uma ilha escura (usados pelo corpo `float` da Home). Home: `--chip-bg`, `--card-soft`, `--card-shadow`, `--card-line` (anel interno dos cartões `.h-card/.tcard/.kpi/.qcard`, somado à sombra; transparente no claro), `--card-hover` (hover do `.qcard`), `--gym-btn`/`--run-btn` (botões de concluir; texto branco ≥ 4,5:1 — não use `--auth-green`, que é do login), `--on-fill`. Bordas de `input/select/textarea`: `--field-line` (≥ 3:1 contra `--bg2` e `--panel`).
  - **Escuro da página × ilhas**: os valores escuros de `--panel`, `--panel2`, `--line`, `--line2`, `--muted`, `--dim`, `--curwk` e `--field-line` da página ficam num bloco `:root` próprio, logo depois do bloco compartilhado `:root, .body3d, .video-wrap, .auth-panel` — as ilhas continuam com os valores antigos de lá nos dois temas. Para mudar o escuro da página, edite esse bloco `:root`; mexer no compartilhado muda as ilhas também no tema claro.
- Convenção de cor: **lime = musculação**, **cyan = corrida**, **violeta = descanso**, **vermelho = precisa descansar**, **âmbar = dieta/calorias** (na dieta, macros: proteína cyan, carboidratos lime, gorduras violeta).
- Tipografia: as páginas do **novo design** (Início, Perfil) usam só Manrope — títulos 800 com `-webkit-text-stroke` no XL, números com `tabular-nums` — e não usam itálico (a Manrope não tem itálico; sairia sintético). Unbounded (títulos) e JetBrains Mono (números/eyebrows) ainda aparecem nas páginas do design antigo (Treinos, Corrida, Dieta).
- Animações **sempre com GSAP** (nada de libs de animação React): entrada de páginas (ScrollTrigger nas `.h-sec`: `Title`, `.h-sub`, `.h-anim`), troca de página no `Shell`, stagger do calendário, modais, contadores, barras, percurso de corrida, câmera do 3D, partículas ao concluir. Use `gsap.context(..., ref)` + `ctx.revert()` em `useLayoutEffect` para limpar.
- Responsivo: breakpoints 1100px (colunas viram uma) e 860px (menu do topo abre por botão, forms em 1 coluna; na Home o corpo 3D fica no topo com 62vh e o conteúdo rola abaixo).
- **Perfil / Primeiro passo** (`Profile.jsx`, bloco CSS `pf-*`; roteiro e decisões em `docs/roteiro-perfil.md`): mesmo vocabulário da Início — `--u` própria em `.pf`, título `Title` XL ("Meus Dados" / "Bem-vindo"), cartões `.h-card`/`.kpi` (`Title` e `Kpi` agora vivem em `ui.jsx`). Desktop: aside sticky (abas `role="tablist"` com indicador `.pf-ind` movido só pelo GSAP + anel de progresso por seção, botão salvar, link "Como calculamos?" que abre `Modal`) e cartão do formulário da seção ativa; embaixo "Zonas Cardíacas" (faixa contínua + lista) e "Números". ≤860px: `.pf-aside { display: contents }`, abas viram faixa horizontal sticky e `.pf-actions` uma barra fixa no rodapé (some com o teclado aberto). Comportamento: **autosave** com debounce de 700 ms, só quando nome/idade/peso/altura são válidos (opcionais inválidos ficam com o último valor salvo); **avanço automático** para a próxima aba 1,1 s depois que a seção aberta incompleta fica completa; o botão salvar valida, abre Básico e foca o campo. Números decimais são `type="text" inputMode="decimal"` (aceita vírgula, grava com ponto). Zonas/Números usam o perfil validado (`calcP`). Onboarding (`.pf-onb`): checklist "Para entrar", botão `.wait`/`.ready`, separador "Opcionais", selo "Prévia ao vivo", "pular e entrar" e saída animada antes do `onDone`. Tokens só da página (`--pf-*`, escuro em `:root` e claro em `[data-theme="light"]`, nunca no bloco das ilhas): `--pf-field-line` (borda de campo ≥ 3:1 nos dois temas — o `--field-line` claro reprova), `--pf-save`/`--pf-save-hover` (o `--gym-btn` claro com `brightness` fica < 4,5:1 com texto branco), `--pf-z1…5` (texto) e `--pf-z1…5-fill` (barras), `--pf-ring` (foco), além dos de estado do onboarding.
- **Dieta** (`Diet.jsx`, bloco CSS `dt-*` no fim de `styles.css`; roteiro em `docs/roteiro-dieta.md`): mesmo padrão — `--u` em `.dt`, `Title` XL "Dieta", subtítulo com a meta do perfil. ≥1101px: refeições numa **linha do tempo** por horário (`.dt-slot`: hora · trilho com ponto cheio/vazado · cartão `.dt-meal`) à esquerda e **resumo do dia** sticky à direita (`.dt-sum`: anel SVG de kcal × meta com faixa ±5% e excedente em `--dt-over`, selo faltam/na meta/acima, proteína × 1,6–2,2 g/kg, divisão das calorias). 861–1100px e celular: resumo antes das refeições; ≤860px a hora vai para cima do nome e `.dt-strip` (fixa em `top: 56px`, sob a `.tn-band`) mostra kcal/macros quando o resumo sai da tela (IntersectionObserver). Alimentos: clique na linha edita; ações ↑ ↓ excluir no hover/foco com mouse e, no toque (≤860px ou `hover: none`), por um botão "⋯" que abre a barra só daquela linha. Modais usam a receita de campo do Perfil (`.pf-field/.pf-input`, `--u: 1px` em `.dt-form` porque o modal fica fora de `.dt`), vírgula decimal, prévia ao vivo, "Salvar e adicionar outro"; ≤600px viram painel inferior com a barra de ações grudada no pé. Observações com salvamento automático (700 ms). Cores: macros por classe (`.dt-p/.dt-c/.dt-g` definem `--tx` para texto e `--bar` para barra); barras/anel usam `--dt-*-bar` (no claro a tinta escura — o neon reprova contra o cartão), trilho `--dt-trk`, `--dt-edge` contorna excedente e marcas da faixa, `--dt-ok` no selo, botão principal âmbar `--dt-save`.
- **Treinos** (`Gym` em `Training.jsx` + `src/components/gym/`, bloco CSS `tr-*` no fim de `styles.css`; roteiro em `docs/roteiro-treinos.md`): página em **uma coluna** — Hoje (`GymToday`, só musculação, marcar/desfazer como o `Today.jsx`), Rotina (abas de blocos com indicador deslizante, barra do bloco com ações visíveis ≥1101 com mouse ou "⋯", semana em **agenda**: trilho do dia + exercícios em grade; ≤860px um dia por vez com 7 chips grudados em `top: 56px`), Semanas do mês e Ganhos do mês com **um seletor de mês único**. Exercícios: miniatura abre o vídeo, clique edita, ações no hover/"⋯", remover com `ask` danger e recolhe antes do `update()`. Formulários novos `.tr-form`/`.tr-bform` (receita do Perfil; os seletores de painel inferior/ações grudadas da Dieta foram generalizados para eles). `ExerciseThumb`/`VideoModal`/`MuscleThumb` seguem em `Exercise.jsx` (o `DayModal` também os usa). Cor do bloco: derivados `--c-tx` (texto) e `--c-edge` (borda/indicador) calculados em `.tr-c`, no elemento que recebe `--c` (um `color-mix` com `--c` no `:root` seria inválido); pílula cheia com `--tr-on-c` (nunca texto branco). Botões `--tr-go/--tr-go-hover` (o `--gym-btn` claro reprova), volume com `--dt-*-bar` sobre `--dt-trk`, `MuscleThumb` com tokens `--tr-fig*/--tr-mus*` dentro de `.tr`.
- **Home — escala**: `.home2` define `--u: clamp(1px, 100vw / 1440, 1.34px)`; tamanhos da coluna da esquerda são `calc(N * var(--u))` — iguais até 1440px (e no celular) e ~1,33× em 1920px. Colunas `1.1fr / 0.85fr`. Só no desktop (`@media (min-width: 861px)`, para o celular continuar como antes): conteúdo sem o limite de 600px (até perto do corpo; teto `1000 × u`), "HOJE" (`.h-title.xl`) em `clamp(64px, 9vw, 132u)` com `-webkit-text-stroke` (mais robusto que o 800 da Manrope) e os textos do calendário (`.h-cal …`) escalados. Ao criar elemento novo na Início, use `var(--u)` nas medidas.
- **Home**: só a coluna da esquerda rola; o corpo fica em `.home2-body` (`position: sticky; height: 100vh`). Cada `.h-sec` entra com ScrollTrigger (`once`, `top 85%`): título em máscara (`.h-mask > .h-rise`), `.h-sub`, `.h-anim` em stagger e as barras `.recov-fill`. A lista "Estado Muscular" cresce com o número de músculos recuperando.
- **GSAP × CSS**: não ponha `transition` de `transform`/`translate`/`scale` num elemento que o GSAP também anima (o GSAP escreve `translate/rotate/scale` inline e a transição quebra o valor final). Faça o efeito de hover num wrapper, pseudo-elemento ou outra propriedade (ex.: `.cal-cell:hover` usa `top`).
- Valores vindos do usuário são renderizados como texto pelo React; URLs só são usadas em `src`/`href` se começarem com `https://` (`safeUrl`). Não há `innerHTML` (os marcadores do `RunRoute` são JSX).

---

## 9. Convenções de código

- JSX puro, componentes funcionais, hooks. Sem TypeScript (por enquanto).
- Textos da UI em PT-BR, números com `toLocaleString('pt-BR')` (helper `fmt`).
- Mutações de dados **somente** via `update(fn)` do store.
- IDs com `uid()` de `storage.js`.
- Não guardar `Date` dentro de `data` — use strings `YYYY-MM-DD` ou ISO.
- Não usar `alert/confirm/prompt`; usar `ask/notify`.
- Ao mexer em `Body3D`, preserve o dispose no cleanup (vazamento de GPU ao trocar de página).
- Teste manual de fluxo: criar conta → onboarding → marcar treino → marcar corrida → conferir boneco vermelho, calendário, percurso e estatísticas.

---

## 10. Limitações conhecidas e próximos passos sugeridos

- **Sem backend real**: contas e dados vivem no navegador (e na nuvem do Claude quando publicado como artifact). Para multiusuário de verdade: criar API (ex.: Node/Express, Supabase ou Firebase) e trocar a implementação de `lib/storage.js` mantendo a mesma interface (`getAccounts`, `saveAccounts`, `loadData`, `saveData`, `session`, `putMedia/getMedia`, `hashPassword`). Autenticação deve ir para o servidor.
- **Vídeos enviados** ficam só no IndexedDB do dispositivo → num backend, mover para storage de arquivos (S3/Supabase Storage).
- **Sem registro de cargas/pesos por exercício** — progressão de força ainda não é medida. Bom próximo passo: logar carga × reps por série e calcular 1RM estimado (Epley/Brzycki) e volume-carga.
- **Corpo 3D**: o modelo não tem pele nem esqueleto (o rosto tem músculos e olhos, sem crânio). O estado ainda é por **grupo** (15 chaves), não por parte do músculo (ex.: deltoide anterior × posterior) — um próximo passo seria registrar sub-regiões por exercício.
- Sem testes automatizados; bundle único de ~1,6 MB (Three.js + fontes inline) — com o `Body3D` em `lazy()`, ao sair do modo arquivo único o Three.js já vira um chunk separado.
- Exportar/importar backup: o rodapé "Seus dados" do Perfil foi removido; não há mais botão na UI. Se voltar, fora do Claude baixe um `.json` e dentro do artifact copie para a área de transferência (downloads são bloqueados no sandbox).
