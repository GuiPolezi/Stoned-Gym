# Auditoria de design — Stoned Gym

> Fases 0 e 1 da missão "5 novos designs". Feita em 02/12/2026, na branch `feat/design-templates`, sobre o commit `1cdc0a9`.
> As capturas foram feitas no dev server com uma conta de demonstração montada **só na memória da aba**, sem gravar nada no localStorage real. Elas estão em [`design-audit/`](design-audit/).

---

## Parte 0 — Mapa de skills

As seis skills foram lidas por inteiro: `SKILL.md` e referências. Os exemplos HTML e os assets foram lidos por amostragem.

### 0.1 Achado que muda o plano

| Esperado | Real (instalado) |
|---|---|
| `taste-skill-main` como pacote de várias sub-skills: `high-end-visual-design`/soft, `minimalist`, `brutalist`, `gpt-taste`, `redesign-existing-projects`… | Na **v2.5.1 só existe uma**, `design-taste-frontend`, em `skills/taste-skill/SKILL.md`. `high-end-visual-design`, `minimalist-ui`, `industrial-brutalist-ui`, `gpt-taste`, `stitch-design-taste`, `design-taste-frontend-v1` e `v2-experimental` foram movidas para o repositório `Leonxlnx/taste-skill-classics` e **não estão instaladas** (README l.171). |
| Dials de variance, motion intensity e density | **Não existem na 2.5.1.** Os dials (`DESIGN_VARIANCE`, `MOTION_INTENSITY`, `VISUAL_DENSITY`) só existiam na `v2-experimental`, que está no repositório classics. Na 2.5.1 o papel deles fica com o *kind routing* (software/gaming/tech/product/service/place), sorteios de paleta, tipografia e hero (`deal`) e orçamentos fixos de motion e de palavras. |
| `redesign-existing-projects` como sub-skill | Foi "absorvida". A rota completa de antes e depois (2.1.x) saiu na reescrita da 2.5.0. Sobrou: "um projeto existente é construído na própria stack" e a auditoria em navegador real **depois** do build (`consistency.mjs`, `gate.mjs`). |
| Escopo | A skill é para **sites de empresa** (figma.com, x.ai): uma seção por tela, hero, footer. A rota de app (`app-screens.md`, `draw.mjs --app`) foi removida na 2.5.0. A `v2-experimental` declarava dashboards fora de escopo. |
| Carregamento | Como o `SKILL.md` fica aninhado (`taste-skill-main/skills/taste-skill/`), o Claude Code **não lista essa skill**, e o Stop hook do gate não encontra o `gate.mjs`. A leitura das regras foi feita direto nos arquivos. |

As outras cinco skills são da família "site de marketing ou prêmio". Só a `claude-skill-awwwards-master` fala de app e dashboard; ela tem até uma seção *Sports & Fitness*, que descreve o Stoned Gym quase literalmente.

### 0.2 Tabela

| Skill / sub-skill | Papel | Pontos fortes | Stack assumida | Conflitos | Quando usar aqui |
|---|---|---|---|---|---|
| **taste-skill → `design-taste-frontend` 2.5.1** | Sistema visual contido, anti-slop (visual e de copy), validação em navegador real | Regras numéricas: tipografia (h1 72/38, nunca peso 700/800, sem versais com tracking, no máximo 2 famílias); cor (90–95% neutra, **1 acento**, nunca violeta/lavanda entre os matizes 270–330°, nunca #000); tokens de motion (`--ease cubic-bezier(.2,.8,.2,1)`, entrada `(.22,1,.36,1)`, hover 150/120 ms, press 90 ms, panel 200 ms, slide 240 ms, sem overshoot); foco de 2px sem transição; alvos de 44px; 64 paletas e 40 pares tipográficos (`library/`); `copy-lint.mjs` | HTML estático com kit vanilla (`system.css/js`, `motion.css/js`); num projeto existente, a própria stack. **Proíbe** smooth scroll, reveal de card no scroll, parallax, cursor custom, botão magnético, glass, glow | Choca com **todas** as skills "awwwards" (Lenis, magnético, pin, kinetic, glitch) e com a identidade atual (violeta, eyebrows em versal mono, glow neon, 3 famílias, Unbounded 900) | Liderar estéticas **contidas** (premium, evolução) e servir de **checklist anti-slop** de todos os templates |
| **top-design** | Direção de arte e rubrica de nota | Começa pelo *signature moment*; escala display:corpo ≥ 10:1; tracking de −0.02 a −0.05em; easings expo/quart/quint-out; durações 150/300/500/800/1200; coreografia de load (palavras com stagger de 80 ms); rubrica tipografia 25 · composição 25 · motion 20 · cor 15 · detalhes 15 | GSAP + ScrollTrigger, **Lenis obrigatório** ("default scroll is unacceptable"), Barba, Three/R3F/OGL | Proíbe `linear` e `ease` (motion-pages usa linear em loops); traz snippets com gradiente roxo→azul e `0.3s ease` que contradizem as próprias regras; cursor custom só com aprovação | Liderar a estética **editorial** e refinar a tipografia de qualquer template |
| **motion-pages** | Motion e 3D/WebGL com validação executável | 13 arquétipos: névoa e herói, palco de produto com anéis de sonar, domo de cards, **câmera em trilho guiada pelo scroll**, morph de partículas, mundo procedural com HUD, **tipografia em shader líquido (Pura)**, poster wall com mola, scroll horizontal. Também tem um *fake-bloom kit*, uma gramática de easing (entrada `(0,0,.2,1)`/`(.22,1,.36,1)`, saída `(.4,0,1,1)`, um único overshoot `(.34,1.56,.64,1)`, linear só em loops) e `audit.mjs` (slop de fonte, gradiente no texto, glass roxo, ease padrão, reduced motion) | **Um `.html` + three vanilla**, sem GSAP e sem Lenis; motion com rAF + lerp; screenshots em 1600/820/390 com modo `?still` | Os exemplos **não fazem dispose** (nunca desmontam); proíbe `transmission`; smoothing por lerp duplica o do Lenis se os dois rodarem juntos | Liderar o template **imersivo 3D** e emprestar o shader tipográfico ao **experimental** |
| **claude-skill-awwwards-master** (/awwwards) | Direção, checklist de julgamento e tendências | Critérios: **Design 40 · Usabilidade 20 · Criatividade 20 · Conteúdo 20** (SOTD com média ≥ 8). Tendências 2025–26: structured chaos, kinetic type, bento de dados, scroll-driven nativo, dark default, micro-interações, *reduced maximalism* (um wow por página). Tokens oklch de zonas de treino. *Dashboard hero for apps* | GSAP + ScrollTrigger, `@gsap/react`, Lenis, R3F; "pick ONE" motor de animação | `webgl-3d.md`: "não usar 3D em dashboard; no máximo 100K triângulos e 10 draw calls". O corpo tem ~280K triângulos e ~215 meshes, mas é requisito do produto (exceção documentada) | **Checklist de qualidade** de todos; apoio de tendências no editorial e no experimental |
| **build-awwwards-quality-sites** | Orquestração, validação e honestidade de assets | Escrever a direção antes de codar (tese, momento focal, tipografia, cor, sequência, narrativa de motion, decisão de 3D). **"Avoid combining unrelated aesthetic systems."** Exatamente um motor de smooth scroll. Reduced motion = **estado final imediato, não só encurtar**. Three.js: uma responsabilidade por canvas, poster estático, *context loss*, dispose completo. Checklist de entrega em 6 itens | GSAP, Lenis **ou** Locomotive, Three opcional, ícones Solar/Iconify | Proíbe avatar de iniciais e ilustração SVG desenhada pelo modelo (atinge o `MuscleThumb`); rejeita bento ornamental e glass em tudo | **Orquestrar e validar** o imersivo e a evolução; o checklist de entrega vale para todos |
| **awwwards-animations** | Catálogo de motion em React | Padrões `useGSAP`/`contextSafe`/`scope`, Lenis + ticker, SplitText, Flip, pin, horizontal, cursor, magnético. Tem estilos **brutalista e neo-brutalista** (`design-philosophy.md`) e efeitos de texto (kinetic, scramble, glitch, morph) | React + `@gsap/react` + `lenis/react` + **Motion + Anime.js** + R3F + Tailwind/TS nos snippets | Mistura 3 motores (viola o "pick ONE"); acha que SplitText e Flip são pagos (desatualizado: no `gsap@3.15.1` instalado, `SplitText`, `Flip`, `ScrollTrigger`, `CustomEase`, `Observer` e `ScrambleTextPlugin` vêm no pacote) | **Camada de motion** dos templates, só com GSAP. Estilo brutalista como base do experimental |

### 0.3 Regras de convivência adotadas em todos os templates

1. **Um único motor de animação: GSAP** (convenção do projeto, §8 do CLAUDE.md). Nada de Motion nem Anime.js. Plugins vindos do próprio `gsap`: SplitText, Flip, ScrollTrigger, CustomEase.
2. **Ciclo de vida:** `gsap.context(…, ref)` + `ctx.revert()` em `useLayoutEffect`, que já é o padrão do projeto. `@gsap/react` não entra; ele não traz ganho funcional sobre esse padrão.
3. **Smooth scroll:** nenhum, por padrão. O app tem modais em portal, listas que rolam por dentro, formulários e o OrbitControls usando a roda do mouse para zoom. A exceção proposta é **só o Template 01**, com Lenis isolado na página do template (ver plano).
4. **Reduced motion:** a regra da build-awwwards prevalece: estado final imediato, sem "encurtar para 0,01 ms". Implementado com `gsap.matchMedia()`, mais o 3D congelado (sem autoRotate nem varredura).
5. **Uma skill lidera a estética, as outras entram em camadas** (motion, 3D, validação). Quando duas divergem, cada template diz quem vence.
6. **Three.js vanilla**, sem R3F, reaproveitando `body3d/*`. Um canvas por página, DPR ≤ 2, pausa fora da tela ou com a aba oculta, dispose completo, `webglcontextlost`.

---

## Parte 1 — Auditoria do sistema atual

### 1.1 Stack técnica

| Item | Estado |
|---|---|
| React | `^19.3.1` (react-dom igual). Sem roteador: `Shell` guarda `page` em `useState` |
| Build | Vite 8.4 + `@vitejs/plugin-react` + **`vite-plugin-singlefile`**: tudo é inlinado num `dist/index.html` de **1.634 KB** (gzip 643 KB). O `.glb` fica fora, em `dist/models/` (1,37 MB) |
| Estilo | **CSS puro**: um único `src/styles.css` (595 linhas), tokens em `:root`, tema claro em `:root[data-theme="light"]`. Sem CSS Modules, Tailwind ou PostCSS |
| Estado | React Context (`store.jsx`); toda mutação passa por `update(fn)` com `structuredClone` |
| Fontes | `@fontsource` self-hosted: Unbounded (display, 700/900), Manrope (texto), JetBrains Mono (números e rótulos) |
| GSAP | `^3.15.1`, **nenhum plugin registrado**. Só `gsap.to/from/fromTo`. Os plugins SplitText, Flip, ScrollTrigger e CustomEase estão no pacote e não são usados |
| Smooth scroll | Nenhum |
| three.js | `^0.187.0` vanilla + `three-mesh-bvh ^0.10`. **Sem R3F, drei ou postprocessing npm** (usa `three/examples/jsm` EffectComposer, UnrealBloomPass, OutlinePass) |
| Lint | oxlint (0 erros); sem testes automatizados |

**Integração do three.js** (`Body3D.jsx` + `body3d/`):
- **Um renderer e um canvas**, montados só na Home, com `lazy()`. Fora do single-file, o Three.js vira chunk separado.
- `setPixelRatio(Math.min(devicePixelRatio, 2))`.
- Loop com `requestAnimationFrame` **pausado** fora da tela (`IntersectionObserver`) e com a aba oculta (`visibilitychange`).
- Shaders próprios: `xray.js` (fresnel, varredura `uScanY`, pulso, hover, fibras, corte `uClip`) e o gêmeo `MeshPhysicalMaterial` do modo Anatômico. Pós-processamento: bloom + contorno, ambos **desligados em ≤860px**. `RoomEnvironment` (PMREM) só no Anatômico.
- Assets: `anatomy.glb` de 1,37 MB, meshopt + quantização, ~215 meshes, ~280 mil triângulos, BVH por mesh. Sem texturas nem HDRI externos.
- Cleanup: dispose completo (geometrias, BVH, materiais, environment, cada pass do composer) e `forceContextLoss()`. Depois do unmount, sobra só 1 textura (o DFG_LUT global do three).
- **Não há listener de `webglcontextlost`** nem poster estático para falha de WebGL. Há fallback procedural para falha do `.glb`, não para falta de WebGL.

**Integração do GSAP:**
- Padrão `gsap.context(…, ref)` + `ctx.revert()` em `useLayoutEffect` (Calendar, Planner, Diet, Auth, MuscleCard, `useReveal`, `Bars`).
- Tweens soltos com limpeza por kill ou sem limpeza:
  - transição de página do `Shell` (`fromTo` opacity/y 0,6 s `expo.out`, sem saída);
  - `Counter`;
  - partículas do `burst()`, que se removem sozinhas;
  - `RunRoute`: `gsap.to` com kill, mas o `gsap.from(g.children)` dos marcadores não é revertido;
  - câmera do 3D, com kill no cleanup.
- **Nenhum ScrollTrigger, nenhum timeline.** Os riscos de vazamento são baixos: os tweens soltos terminam sozinhos.
- Easings usados: `expo.out` (quase tudo), `back.out(2)` (ícone do tema, marcadores), `power2.inOut` (corredor do percurso). No CSS: `transition: all 0.2s` com o easing padrão `ease` em vários pontos (slop pela motion-pages e pela top-design).

### 1.2 Linguagem visual atual

**Tokens:**

| Grupo | Valores |
|---|---|
| Cor (escuro, padrão) | `--bg #07090d`, `--bg2 #0c0f15`, `--panel #10141b`, `--panel2 #151a23`, `--line #1f2632`, `--text #e9eef5`, `--muted #8592a6`, `--dim #566175`; acentos `--lime #d4ff3a` (musculação/ação), `--cyan #6ee7ff` (corrida/raio-x), `--red #ff3b55` (recuperando), `--amber #ffae3d` (semana/dieta/kcal), `--violet #b693ff` (descanso/VO₂), `--ok #7fdc9a` |
| Cor (claro) | `--bg #f4f6f9`, `--panel #fff`, `--text #0f1620`; acentos escurecidos para texto (`--lime #477100`…) e `--*-fill` para fundos neon |
| Tipografia | `--display` Unbounded (h1 `clamp(26px, 3.2vw, 40px)` 700, h2 22px 700, **h3 15px e h4 14px 600 ainda em Unbounded**), `--body` Manrope 15px, `--mono` JetBrains Mono (eyebrow 11px, versal, tracking 0.16em) |
| Raio | `--r 18px` (painéis), 12px (botões e campos), 14–16px (cards), 99px (pílulas) |
| Sombras | Glows coloridos (`0 8px 30px -10px rgba(212,255,58,.6)` no botão primário, `text-shadow` no badge da semana, `box-shadow` nas barras de recuperação e nos pontos de tag) |
| Espaçamento | Sem escala tokenizada; valores soltos (8/10/12/14/16/20/24/36px). Página `34px clamp(18px,3vw,44px) 80px`, máximo 1500px |
| Grid e breakpoints | Grids ad hoc por seção; **1100px** (colunas viram uma) e **860px** (bottom-nav, formulários em 1 coluna); container query `519px` no card do corpo |

**Telas** (ver capturas):

| Tela | Layout | Captura |
|---|---|---|
| Início | Cabeçalho (eyebrow com a data, saudação, badge da semana) → herói 2 colunas (corpo 3D 560px \| "Hoje" + "Estado muscular") → faixa de 6 KPIs → calendário \| "Atalhos" | `desktop-home-anatomico.jpg`, `desktop-home-raiox.jpg`, `desktop-home-calendario.jpg` |
| Treinos | Cabeçalho → "Treino de hoje" → abas de blocos → título do bloco + ações → faixa "Semanas de dezembro" (select por semana) → grade de 7 dias → ganhos do mês | `desktop-treinos.jpg`, `mobile-390-treinos.png` |
| Corrida | Percurso do mês (SVG animado) → Hoje → abas de blocos → semanas → grade de 7 dias → ganhos do mês (6 KPIs) → km por semana / por tipo / previsão de provas | `desktop-corrida.jpg`, `desktop-corrida-planner.jpg` |
| Dieta | 4 KPIs de macro + painel meta × plano → grade de 4 refeições | `desktop-dieta.jpg` |
| Perfil | Formulário em seções (Básico, Coração, Medidas, Rotina & objetivo) \| "Seus números" (8 tiles) + zonas de FC + histórico + backup + fontes | `desktop-perfil.jpg` |
| Auth | Título gigante "STONED GYM" com split por letra + lista de recursos \| card glass de login | (vista no início da auditoria) |

**Navegação atual (sidebar fixa, a que o usuário não gosta):**
- `aside.side`: `position: sticky`, 236px, `100vh`, borda direita, `backdrop-filter: blur(10px)`.
- Conteúdo, de cima para baixo:
  1. **Logo** "STONED / GYM" (Unbounded 900, GYM em lime).
  2. **5 itens** (`NAV` em `App.jsx`): Início (`home`), Treinos (`dumbbell`), Corrida (`run`), Dieta (`apple`), Perfil (`user`). São `<button>` com ícone de 20px e rótulo.
  3. **Rodapé:** avatar de inicial (gradiente cyan→violeta), nome e `@usuario`, **SyncBadge** (estado da nuvem) e **ThemeToggle**.
- Hierarquia plana: os 5 itens no mesmo nível, sem sub-navegação. As sub-áreas existem dentro das páginas (blocos, semanas, ganhos do mês) e não aparecem na nav.
- Estados:
  - ativo = pílula com fundo `--lime-fill` e texto escuro;
  - hover = fundo `--panel`;
  - `disabled` durante o onboarding;
  - **não há estado colapsado**.
- Acessibilidade:
  - **sem `aria-current`**, sem `aria-label` no `<nav>`, sem `:focus-visible` desenhado (só o anel padrão do navegador);
  - itens são botões e não links (sem URL e sem "abrir em nova aba");
  - nenhuma tecla de atalho.
- Mobile (≤860px): vira **barra inferior fixa** de 5 colunas (ícone + rótulo de 11px). **Logo, usuário, SyncBadge e ThemeToggle somem**; no celular o tema só pode ser trocado no topo do Perfil, e o estado de sincronização fica invisível.
- **Atalhos** na Home repetem 4 dos 5 itens da nav.

**Animação e 3D existentes:**

| Elemento | Avaliação |
|---|---|
| Corpo 3D: raio-x ↔ anatômico com linha de varredura, hover com contorno, card do músculo, camadas, Estado/Volume, corpo feminino | **Principal ativo do produto**: preservar e evoluir. A troca de modo por varredura é o melhor "momento" do app |
| Percurso de corrida que cresce (SVG + corredor `getPointAtLength`) | Boa ideia e identidade própria; manter |
| `burst()` de partículas ao concluir | Recompensa clara; manter, com versão sem movimento |
| `Counter` (números animados) | Bom num dashboard; limitar a um por região |
| Título do Auth com split por letra | Bom, mas com gradiente no texto (flag de slop) |
| `useReveal`: fade-up com stagger em **tudo**, em toda página | **Genérico**: anima tudo do mesmo jeito, sem narrativa |
| Transição de página (fade + y 14px) | Genérica, sem saída e sem continuidade espacial |
| `transition: all .2s` (ease padrão) em botões e itens | Slop técnico (anima tudo e com easing padrão) |

### 1.3 Diagnóstico

**Padrões "cara de IA" e genéricos presentes** (critérios da taste-skill, do /awwwards, da motion-pages e da build-awwwards):

1. **Shell de SaaS padrão**: sidebar + grade de painéis. É o template de dashboard mais comum e o que o usuário rejeitou.
2. **Tudo dentro de uma caixa igual**: `.panel` com o mesmo gradiente, a mesma borda e raio 18 em todas as seções, e card dentro de card ("Hoje" › `day-card`). Viola o limite de 2 níveis de caixa e o "mesmo radius, padding e sombra em tudo".
3. **Faixa de KPIs idênticos com borda esquerda colorida** (6 na Home, 6 na Corrida, 4 na Dieta) e `quick-btn` com borda esquerda: o *stat strip* e o acento em borda lateral são tells clássicos.
4. **Glow neon em tudo**: sombra colorida em botões, `text-shadow` no número da semana, barras e pontos brilhando. A taste-skill proíbe glow; o /awwwards pede chroma reduzido no escuro.
5. **Cinco acentos usados como decoração**, incluindo violeta (banida pela taste-skill). A semântica existe (lime/cyan/red), mas se dilui quando a mesma cor decora títulos, bordas e eyebrows.
6. **Eyebrow mono em versal com tracking sobre cada título** ("MUSCULAÇÃO", "CORRIDA", "NUTRIÇÃO", "PERFIL", "BLOCO HIPERTROFIA"): `copy-eyebrows`.
7. **Blobs de gradiente no fundo** (`body::before` com 2 radiais; orbs desfocados no Auth).
8. **Gradiente no texto** do título do Auth.
9. **Emoji na copy** ("Bora treinar! 💪").
10. **Reveal com stagger em todas as páginas**, iguais entre si: motion sem propósito.
11. **Hierarquia plana na Home**: corpo, Hoje, estado, 6 KPIs, calendário e atalhos com o mesmo peso. O teste dos 3 s não aponta um herói (o corpo disputa com o cartão "Hoje").
12. **Display em tamanho pequeno**: Unbounded 600 em h3 de 15px e h4 de 14px. Uma fonte de display larga em tamanho de UI perde o efeito e cansa.
13. **Easing padrão do CSS** (`all .2s` = `ease`).
14. **Acessibilidade mínima**:
    - nenhum `prefers-reduced-motion` no código;
    - foco sem desenho próprio;
    - `Modal` sem `role="dialog"`/`aria-modal` e sem focus trap;
    - nav sem `aria-current`.

**Identidade que deve sobreviver:**
- Nome e marca **STONED GYM**, o wordmark em duas linhas e o tom de "laboratório de raio-x".
- **Corpo 3D anatômico** com os dois modos, hover/seleção com card, camadas, Estado/Volume, corpo feminino e rosto. É o diferencial do produto.
- **Semântica de cor**: musculação ≠ corrida ≠ recuperando ≠ descanso. Os tons podem mudar por template; a separação não.
- Conceito de **blocos por semana** (S1–S5), calendário com a coluna de semanas, **percurso de corrida que cresce**, **marcar como feito** com recompensa.
- Conteúdo e fluxos: login/cadastro, onboarding, plano por dia, vídeo do exercício, dieta, perfil com números derivados, backup, tema claro/escuro, estado de sincronização, rótulos "estimado", PT-BR.

**Restrições técnicas e de performance para os novos designs:**
- **Build em arquivo único** (artifact): o código dos templates **não pode entrar no bundle de produção** (hoje com 1,63 MB). Isso exige um guard por ambiente e um import dinâmico.
- **Fontes self-hosted** (`@fontsource`); nada de CDN em runtime, porque o sandbox do artifact bloqueia.
- **WebGL:**
  - o corpo já usa 1 contexto, ~280K triângulos e ~215 draw calls, acima do orçamento genérico do /awwwards; é exceção documentada por ser requisito;
  - **um canvas por página**; nada de segundo canvas competindo com o corpo;
  - bloom e contorno desligados em ≤860px.
- **Sem roteador**: a rota `/templates` precisa de um despacho mínimo por `location`.
- **Dados reais:** os templates leem do store (ou de uma fixture de demonstração) e **nunca** gravam no localStorage real.
- **Rolagem:** OrbitControls usa a roda do mouse; há modais em portal e listas internas. Qualquer smooth scroll precisa de `data-lenis-prevent` e `stop()`.
- Sem `alert/confirm/prompt`; textos em PT-BR; valores do usuário renderizados como texto.
