# 5 templates de design — plano (checkpoint da Fase 2)

> **STATUS: APROVADO (02/12/2026).** Decisões:
> - **D1:** baixar `taste-skill-classics`. O download pela sessão foi bloqueado pela permissão de rede; aguardando o usuário rodar o clone. T03 e T04 ficam para depois disso.
> - **D2:** Lenis só no T01.
> - **D3:** mudanças aditivas na produção liberadas.
> - **D4:** dados do usuário logado, com escrita só em memória.
> Base: [`design-audit.md`](design-audit.md) (mapa de skills e auditoria). Depois da implementação, este arquivo recebe as notas de validação, as screenshots, a tabela comparativa e a recomendação.

---

## Ajustes em relação ao briefing (com justificativa)

| # | Briefing | Ajuste | Por quê |
|---|---|---|---|
| A1 | T03 liderado por `taste-skill → high-end-visual-design/soft` | Lidera a **`design-taste-frontend` 2.5.1** (a única instalada) | A soft está no repositório `taste-skill-classics`, que não está instalado. As regras da 2.5.1 já são o registro "premium calmo": interface 90–95% neutra, 1 acento, sem glow, hover de 150/120 ms, pesos 400/500, sentence case. A "spring" pedida vira ease criticamente amortecido, porque a skill proíbe overshoot |
| A2 | T04 liderado por `design-taste-frontend` com dials altos (ou brutalist) | Lidera a **`awwwards-animations` → design-philosophy (neo-brutalista) + text-effects**. A taste entra só como lint de copy | A 2.5.1 não tem dials e **proíbe** justamente o que o T04 precisa (tipografia cinética, scramble, distorção, cursor). A `industrial-brutalist-ui` e a `v2-experimental` (com os dials) estão só no repositório classics. A brutalista instalada que existe é a da awwwards-animations |
| A3 | T05 liderado por `redesign-existing-projects` | Lidera a **`design-taste-frontend`** usando o que restou da rota de redesign: manter stack, conteúdo e o que funciona; mudar na ordem tipografia → cor → moldura → estados → componentes; provar com antes e depois em navegador real (as capturas "antes" já estão em `design-audit/`) | A sub-skill foi absorvida e a rota foi reduzida na 2.5.0 (ver auditoria §0.1) |
| A4 | Lenis em qualquer template | **Só no T01**, isolado na página dele. Os outros usam scroll nativo | Modais em portal, listas internas, formulários e OrbitControls (a roda dá zoom). A taste proíbe Lenis; a build-awwwards pede "exatamente um" |
| A5 | `useGSAP` (`@gsap/react`) | `gsap.context()` + `ctx.revert()` (padrão já usado no projeto) | O briefing aceita os dois; assim não entra dependência nova |
| A6 | R3F se já existir | **Three vanilla**, reaproveitando `body3d/*` | O projeto não usa R3F; dois paradigmas de 3D dobrariam o bundle |
| A7 | T03 com nav em *glass* | Mantido como **exceção documentada**: superfície a 88% + hairline + `blur(12px)`, só na pílula | A taste proíbe glass, mas é pedido explícito do usuário e fica num único elemento |
| A8 | Orçamento 3D (/awwwards: 100K triângulos, 10 draw calls) | O corpo (~280K triângulos, ~215 meshes) fica como **exceção de produto** | É o requisito nº 10 do CLAUDE.md. Nenhum template adiciona um segundo modelo pesado |

## Fundação comum (antes dos templates)

- **Rota e isolamento:**
  - `main.jsx` despacha `/templates` e `/templates/01`…`05` (e `#/templates/…` para builds estáticos) por um `import()` dinâmico, protegido por `import.meta.env.DEV || import.meta.env.VITE_TEMPLATES`. No build de produção o guard é falso e o código sai do bundle.
  - Critério de aceite: o `dist/index.html` continua com **1.634 KB ± 1 KB**.
  - `npm run build:templates` gera uma build separada (`dist-templates/`).
- **Dados reais, escrita em sandbox:**
  - `templates/shared/data.jsx` lê o usuário logado, se houver sessão; senão, monta uma **conta de demonstração** a partir de `seedData()` e de logs gerados por `gymLogFrom`/`runLogFrom`. As métricas vêm de `lib/` (`muscleStatus`, `gymMonth`, `runMonth`, `calc`).
  - `update()` aplica as mudanças **só em memória**: "marcar como feito" funciona no template e nunca grava no localStorage.
  - Para as telas não redesenhadas renderizarem dentro do novo shell, `store.jsx` passa a **exportar o contexto** (mudança aditiva, sem efeito na produção).
- **Navegação completa em todos:**
  - os 5 itens (Início, Treinos, Corrida, Dieta, Perfil), mais conta (nome, @usuário, sair), estado de sincronização e tema;
  - cada template desenha a **Home** e **uma tela interna**;
  - os outros itens abrem a tela atual dentro do novo shell, com a etiqueta "tela no design atual", e continuam funcionais.
- **Motion compartilhado** (`templates/shared/motion.js`):
  - registra SplitText, Flip, ScrollTrigger e CustomEase uma vez;
  - `useMotion(ref, fn)` = `gsap.context` + `gsap.matchMedia()` com ramo `reduce` (estado final imediato);
  - `ScrollTrigger.refresh()` depois de `document.fonts.ready` e a cada troca de tela; `revert()` no unmount.
- **3D compartilhado:**
  - `Body3D` ganha **props opcionais com padrão idêntico ao atual**: tom de fundo, autoRotate, bloom, `onReady`; mais tratamento de `webglcontextlost` com **poster estático** em reduced motion ou sem WebGL;
  - o T02 usa os módulos (`loadAnatomy`, `xray`, `flesh`, `picking`) numa cena própria e persistente.
- **Galeria `/templates`:**
  - 5 cartões com poster estático (gerado na Fase 4) e conceito;
  - modo **"comparar"** com dois templates lado a lado em iframes, no máximo 2 contextos WebGL;
  - `ScrollTrigger` e WebGL de um template morrem ao trocar.

---

## Template 01 — "Editorial Cinemático"

1. **Conceito:** o mês de treino contado como uma revista em capítulos. Títulos serifados gigantes, dados que viram legendas e manchetes, o corpo 3D como "retrato" emoldurado.
   **Momento wow:** o botão **Menu** abre um overlay em tela cheia. Os 5 itens entram em serifa de ~12vw, linha por linha, revelados por máscara. No hover de "Corrida", o fundo desenha o percurso real do mês; em "Treinos", aparece a semana com os grupos do dia.
2. **Skills:**
   - **top-design (lidera):** direção, escala 10:1, momento-assinatura, coreografia de load, tipografia fluida.
   - **/awwwards:** checklist de julgamento, *reduced maximalism* (um wow por tela), dark default com chroma contido.
   - **awwwards-animations:** SplitText com máscara, Lenis ligado ao `gsap.ticker`, ScrollTrigger dos capítulos, wipe de transição.
3. **Desempate:** top-design decide tipografia e composição; /awwwards decide usabilidade e acessibilidade (se o efeito atrapalha a leitura, sai); awwwards-animations só executa.
4. **Moodboard:**
   - **Paleta:**

     | Token | Hex | oklch |
     |---|---|---|
     | Fundo "tinta quente" | `#0e0c0a` | `oklch(15.6% 0.005 67)` |
     | Papel | `#f1ebe1` | `oklch(94.2% 0.015 81)` — 16,5:1 |
     | Cinza | `#9c9285` | `oklch(66.5% 0.022 75)` — 6,4:1 |
     | Sinal (acento único: recuperando + 1 destaque por tela) | `#ff5a1f` | `oklch(68.2% 0.211 38)` — 6,3:1 |
     | Corrida (aço) | `#8fb8c4` | `oklch(75.7% 0.047 218)` |

     Musculação fica no próprio papel.
   - **Tipografia:** **Instrument Serif** (display, com itálico para ênfase) + **DM Sans** (texto) + **DM Mono** (números).
   - **Grid:** 12 colunas com margens `clamp(20px, 5vw, 96px)`; texto em 2–7, mídia em 8–12; quebras assimétricas.
   - **Ritmo:** base 8px, saltos de 96 e 160px entre capítulos.
   - **Easing:** `expo.out (0.16,1,0.3,1)` nos reveals; `(0.76,0,0.24,1)` no wipe do overlay.
   - **Durações:** 150/300/500/800/1200 ms; stagger de 80 ms por palavra.
5. **Navegação:**
   - **Barra superior mínima:** wordmark à esquerda; data + "Menu" à direita.
   - **Overlay:** coluna gigante com os 5 itens; coluna lateral com conta, sincronização, tema e sair.
   - **Acessibilidade:** `aria-expanded`/`aria-controls`, focus trap, Esc, `aria-current="page"`, Lenis parado com o menu aberto.
   - **Mobile:** itens a ~18vw; o preview some.
6. **Motion e 3D:**
   - **Load:** estrutura (0–200 ms) → manchete (palavras, 200–600 ms) → lead → nav.
   - **Capítulos:** revelados uma vez, com ScrollTrigger `once`.
   - **Corrida (tela interna, *long-read*):** o percurso se desenha conforme a leitura (scrub de `strokeDashoffset`, `ease: none`; é exceção justificada da top-design, porque o scrub é 1:1 com o scroll); números em *pull-quote*; km por semana como gráfico editorial.
   - **Transição de tela:** wipe de papel em `clip-path`, 800 ms.
   - **3D:** o corpo num quadro-retrato 4:5 no herói, modo Anatômico, sem autoRotate, câmera fixa em ¾. Raio-x continua acessível; bloom desligado.
7. **Dependências:** `@fontsource/instrument-serif`, `@fontsource/dm-sans`, `@fontsource/dm-mono`, **`lenis`** (~10 KB, só nesse template; decisão D2).

## Template 02 — "Mundo Imersivo 3D"

1. **Conceito:** o app é um laboratório escuro onde o corpo flutua, e navegar é **mover a câmera**. Cada rota é uma estação ao redor do mesmo corpo, numa cena única e persistente.
   **Momento wow:** trocar de rota não recarrega nada. A câmera voa por um trilho (CatmullRom) até a estação e o HUD se recompõe. Em Corrida, o percurso do mês vira um **anel de partículas no chão** que se acende até o % feito; músculos em recuperação pulsam com **anéis de sonar**.
2. **Skills:**
   - **motion-pages (lidera):** câmera em trilho guiada pelo scroll (Boreal), fake-bloom kit, névoa com a cor do fundo, anéis de sonar (Sona), easing grammar, modo `?still`.
   - **build-awwwards (orquestra):** registro da decisão de usar Three.js, uma responsabilidade por canvas, poster e *context loss*, fallback HTML acessível, checklist de entrega.
   - **awwwards-animations:** ScrollTrigger só como fonte de progresso para a câmera e coreografia do HUD.
3. **Desempate:** motion-pages decide a cena e o motion; build-awwwards tem veto em performance e acessibilidade (se o fallback não funciona, o efeito não entra).
4. **Moodboard:**
   - **Paleta:**

     | Token | Hex | oklch |
     |---|---|---|
     | Vazio (fundo e névoa) | `#03070a` | `oklch(12.4% 0.013 233)` |
     | Texto | `#e6f3f1` | 17,8:1 |
     | Cinza | `#7f9693` | 6,4:1 |
     | Corrida (aqua) | `#4ff0d0` | `oklch(86.4% 0.140 177)` |
     | Musculação (ouro) | `#ffc46b` | `oklch(85.6% 0.126 76)` |
     | Recuperando (brasa) | `#ff5d3a` | `oklch(68.8% 0.204 34)` |

   - **Tipografia:** **Syne** (display 600–800, larga) + **Figtree** (texto) + **Martian Mono** (HUD).
   - **Grid:** HUD em 4 zonas (topo, base e laterais) sobre o canvas, `pointer-events: none` na camada.
   - **Easing:** entrada `(0,0,.2,1)`/`(.22,1,.36,1)`, saída `(.4,0,1,1)`, loops lineares, **um** overshoot `(.34,1.56,.64,1)` só no indicador do dock.
   - **Câmera:** `p += (t−p)·0.07`.
5. **Navegação:**
   - **Dock flutuante inferior** (pílula) com os 5 itens + "•••" (conta, sincronização, tema, sair).
   - Hotspots na cena (rótulos ancorados ao corpo) espelhados em botões HTML. Tudo funciona sem WebGL.
   - Acessibilidade: setas movem o foco no dock; `aria-current`.
6. **Motion e 3D:**
   - **Treinos (tela interna):** a semana vira um trilho. O scroll leva a câmera pelos 7 dias, cada dia foca e acende os músculos do treino, e a lista de exercícios entra no HUD.
   - **Cena:** reaproveita `loadAnatomy`, `xray` e `flesh`. Adiciona anel de ~4K pontos instanciados no chão e anéis de sonar (`RingGeometry`), sem `transmission`.
   - **Pós-processamento:** bloom só no desktop, em meia resolução.
   - **Desempenho:** DPR ≤ 1,5 no celular; pausa fora da tela e com a aba oculta.
   - **Reduced motion ou sem WebGL:** poster estático e HUD completo.
7. **Dependências:** `@fontsource-variable/syne`, `@fontsource/figtree`, `@fontsource/martian-mono`. Nenhuma lib 3D nova.

## Template 03 — "Premium Silencioso"

1. **Conceito:** o treino como ritual calmo. Fundo de pedra clara, muito ar, um único acento verde-musgo, nada brilha. Os números falam em tipografia sóbria, sem caixa dentro de caixa.
   **Momento wow:** a Home abre com **o dia escrito como uma frase** ("Quarta, costas e bíceps. 4 exercícios, 13 séries."). "Concluir" desenha um tique e a frase passa para o passado ("…feito, ~225 kcal"). Discreto e preciso.
2. **Skills:**
   - **design-taste-frontend (lidera):** neutros, 1 acento, tokens de motion, hover e press, foco, regras de card e painel, alvos de 44px, copy-lint.
   - **top-design (só tipografia):** escala, tracking, `text-wrap: balance`, medida de 45–75 caracteres.
   - **awwwards-animations (intensidade baixa):** Flip do indicador da nav e entrada única do herói.
3. **Desempate:** a taste vence sempre. A única exceção é o glass da nav (pedido explícito, A7).
4. **Moodboard:**
   - **Paleta:**

     | Token | Hex | oklch |
     |---|---|---|
     | Pedra (fundo) | `#f5f3ef` | `oklch(96.5% 0.006 85)` |
     | Superfície | `#ffffff` | — |
     | Tinta | `#1b1d1c` | 15,3:1 |
     | Cinza | `#646966` | 5,0:1 |
     | Musgo (ação, < 3% da tela) | `#2f5d50` | `oklch(44.1% 0.056 173)` |
     | Recuperando (terracota) | `#a84a35` | 5,1:1 |
     | Corrida (ardósia) | `#35617f` | 6,0:1 |

     Uma variante escura em grafite quente fica para o tema escuro.
   - **Tipografia:** **Instrument Sans** variável (wdth 75–100, peso 400/500, nunca 700), uma família só; números `tabular-nums`.
   - **Grid:** coluna central de 680px com respiros de 96–128px.
   - **Espaçamento:** escala `4·8·12·16·24·32·48·64·96·128`.
   - **Raios:** soft 8/12/20.
   - **Easing:** `(.2,.8,.2,1)` na UI, `(.22,1,.36,1)` em entradas, `(.65,0,.35,1)` em deslocamentos.
   - **Durações:** hover 150/120, press 90, painel 200, slide 240 ms.
5. **Navegação:**
   - **Pílula centralizada no topo**, glass discreto, com 5 itens + avatar (menu com sincronização, tema e sair).
   - Some no scroll para baixo (`translateY`, 240 ms) e volta no scroll para cima.
   - Indicador do item ativo animado com **Flip**.
   - **Mobile:** a pílula vira 5 ícones + rótulo no item ativo.
6. **Motion e 3D:**
   - **Entrada do herói, uma vez:** linhas do h1 em 700 ms, 80 ms entre elas; o resto sobe 12px em 520 ms com stagger de 60 ms.
   - **Sem reveal no scroll.**
   - **Dieta (tela interna):** refeições como um cardápio tipográfico; totais × meta numa única régua fina.
   - **3D mínimo:** o estado muscular é uma lista tipográfica, e "Ver corpo" abre o `Body3D` (modo Anatômico, sem bloom) numa folha lateral sob demanda. Sem shader de fundo, porque a taste proíbe gradiente decorativo.
7. **Dependências:** `@fontsource-variable/instrument-sans`.

## Template 04 — "Experimental Tipográfico"

1. **Conceito:** o app como pôster de treino suíço, quebrado de propósito: **os números são a interface**. Papel osso, tinta preta e azul Klein; tipografia variável que estica e encolhe com os dados.
   **Momento wow:**
   - O número do dia (sequência, km ou kcal) gigante num **canvas WebGL com shader líquido**: o cursor deixa ondas e aberração cromática.
   - Os nomes dos músculos em recuperação aparecem em **largura variável** (Anybody, wdth 50→150): "PEITORAL" espremido e vermelho enquanto descansa, largo quando está pronto.
2. **Skills:**
   - **awwwards-animations (lidera):** neo-brutalismo de `design-philosophy` e `text-effects` (kinetic, SplitText, scramble em números, easing `steps()`).
   - **/awwwards:** tendências *structured chaos* e *kinetic type*, referências de estúdio, checklist.
   - **motion-pages:** shader tipográfico líquido no estilo Pura, em WebGL puro, sem carregar three na Home.
   - **taste:** só o lint de copy.
3. **Desempate:** awwwards-animations decide a estética; /awwwards tem veto de legibilidade (todo texto cinético tem uma versão estática acessível com o mesmo conteúdo).
4. **Moodboard:**
   - **Paleta:**

     | Token | Hex | oklch |
     |---|---|---|
     | Osso (fundo) | `#eceae4` | `oklch(93.7% 0.008 91)` |
     | Tinta | `#0d0d0d` | 16,2:1 |
     | Cinza | `#55534e` | 6,4:1 |
     | Klein (ação e corrida) | `#2337ff` | `oklch(49.6% 0.283 267)`, 5,7:1, abaixo da faixa de violeta |
     | Sinal (recuperando) | `#e63600` | 3,6:1, **só em tamanho de display ≥ 24px** |

   - **Tipografia:** **Anybody** variável (wdth 50–150, peso 100–900) + **Onest** (texto, `tabular-nums`).
   - **Forma:** grid suíço de 12 colunas com módulos de 8px, réguas de 2px, **raio 0**.
   - **Easing:** `steps(4)` nos ticks, `power4.out` nos estiramentos de largura.
   - **Durações:** curtas (120–400 ms), com um único gesto longo por tela.
5. **Navegação:**
   - **Paleta de comandos (Ctrl/⌘+K)** como navegação principal, com gatilho visível no canto superior direito ("⌘K Comandos"). Comandos: ir para cada tela, marcar treino como feito, abrir o corpo 3D, trocar tema, sair.
   - **Rótulos nos 4 cantos:** wordmark; gatilho; data e semana; conta e sincronização.
   - Os 5 itens também ficam como links de texto no canto inferior esquerdo.
   - Acessibilidade: `role="dialog"` + `combobox`/`listbox` com `aria-activedescendant`, focus trap, Esc.
   - **Mobile:** um botão grande "Comandos" na base.
6. **Motion e 3D:**
   - **Perfil (tela interna):** "Seus números" como espécime tipográfico; cada métrica é uma linha de pôster e as zonas de FC viram barras de texto.
   - **Corpo 3D:** abre em tela cheia pelo comando "Abrir corpo" e é a única cena viva. O shader é pausado e liberado enquanto isso, então nunca há 2 contextos.
   - **Reduced motion:** tipografia estática na largura final e shader trocado por texto puro.
7. **Dependências:** `@fontsource-variable/anybody`, `@fontsource/onest`.

## Template 05 — "Evolução do Sistema Atual"

1. **Conceito:** o mesmo Stoned Gym, maduro. Mantém o escuro, lime/cyan, o wordmark em Unbounded e o corpo 3D como herói. Sai o que é genérico: glow, caixas repetidas, eyebrows, faixas de KPI, sidebar.
   **Momento wow:** o corpo 3D vira um **herói sem moldura** à esquerda, com "Hoje" sobreposto como folha. Passar o mouse numa linha do "Estado muscular" **acende o músculo no corpo**, e o inverso também.
2. **Skills:**
   - **design-taste-frontend (lidera, rota de redesign):** manter stack, conteúdo e o que funciona; ordem tipografia → cor → moldura → estados → componentes; antes e depois em navegador.
   - **build-awwwards (orquestra):** registro de decisões, checklist de entrega, poster e *context loss* do 3D.
   - **awwwards-animations:** transforma as animações atuais numa coreografia única, com um conjunto de tokens.
3. **Desempate:** a taste decide o visual; a identidade do produto (auditoria §1.3) tem veto: se uma regra da taste apaga uma marca, a marca fica e a exceção é registrada.
4. **Tokens:**
   - **Cor:** paleta atual (`#07090d`, `#10141b`, `#e9eef5`; lime `#d4ff3a` = musculação e ação; cyan `#6ee7ff` = corrida; red `#ff3b55`; amber `#ffae3d`). O **violeta de descanso vira ardósia `#8aa4c8`** (`oklch(71.2% 0.060 257)`, 7,8:1), porque a taste proíbe violeta. Tema claro mantido.
   - **Tipografia:** Unbounded **só no wordmark e no h1** (500/600); Manrope 400/600 no resto, inclusive h2 e h3; JetBrains Mono só em números (`tabular-nums`). Rótulos em sentence case, sem versal.
   - **Forma:** escala de espaçamento da taste; raios 8/12/20; sombras só no hover; glow restrito à ilha do 3D.
5. **Navegação:**
   - **Top nav horizontal:** wordmark | Início · Treinos ▾ · Corrida ▾ · Dieta · Perfil | sincronização · tema · avatar ▾.
   - **Dropdowns animados:**
     - *Treinos:* Treino de hoje, Blocos (Força, Hipertrofia…), Semanas do mês, Ganhos do mês.
     - *Corrida:* Percurso, Blocos, Ganhos, Previsão de provas.
     - Os itens levam às seções da página.
   - **Sub-navegação contextual** da página atual numa segunda linha, com âncoras e item ativo por clique (a taste proíbe scroll-spy).
   - **Mobile:** wordmark + "Menu" → folha em tela cheia com a mesma árvore em acordeão, linhas de 56px.
6. **Motion e 3D:**
   - **Tokens únicos:** hover 150/120, painel 200, slide 240 ms, `(.22,1,.36,1)`.
   - **Troca de tela:** saída em 120 ms + entrada de 12px em 260 ms.
   - **Reveal só na primeira visita.** Um contador por região; o `burst()` fica.
   - **Treinos (tela interna):** abas de bloco com indicador Flip, exercícios reordenados com **Flip**, semanas do mês como linha do tempo.
   - **3D:** reaproveita o `Body3D` atual (props novas opcionais: destaque por grupo, sem moldura, poster, *context loss*). Em reduced motion: sem autoRotate e varredura instantânea.
7. **Dependências:** nenhuma.

### T05 implementado (02/12/2026)

**Rotas:** `/templates/05` (Início), `/templates/05/treinos`. Dieta, Perfil e Corrida abrem as telas atuais com um aviso. `?demo` força a conta de demonstração.

**Arquivos:** `src/templates/05-evolucao/` (`T05.jsx`, `Nav05.jsx`, `Home05.jsx`, `Gym05.jsx`, `t05.css`).

**O que mudou em relação ao plano**

| Plano | Implementado | Por quê |
|---|---|---|
| "Hoje" sobreposto ao corpo como folha | coluna ao lado do corpo | sobreposto, cobria o próprio corpo em 1440×731 e no celular |
| Herói sem moldura | corpo mantém o painel escuro arredondado | o HUD do Body3D (modo, vistas, legenda, camadas) precisa de fundo escuro nos dois temas |
| Corpo *sticky* ao rolar | removido | a rodinha sobre o canvas dá zoom (comportamento da produção); *sticky*, o corpo cobria meia tela e prendia a rolagem |
| Selo de sincronização na barra | "Demonstração/Prévia · nada é salvo" | nos templates nada sincroniza |
| Saída de 120 ms na troca de tela | só a entrada (12 px, 260 ms) | a saída atrasava a navegação sem ganho visível |

**Validação**

| Item | Resultado |
|---|---|
| Lint | 10 avisos, os mesmos de antes; nenhum em `src/templates` |
| Build de produção | `dist/index.html` 1.637,12 KB; nenhuma string dos templates no bundle |
| `npm run build:templates` | chunk T05 112,6 KB (41,9 KB gzip) + Body3D 818 KB (212 KB gzip), compartilhado |
| Console | sem erros em 1440, 768 e 390 px |
| Teclado | pular-para-conteúdo → marca → itens; ↓ abre o dropdown e foca o 1º item; Esc fecha e devolve o foco; Tab para fora fecha; abas de bloco com ←/→/Home/End |
| Folha do celular | foco preso, Esc, rolagem travada, resto da página `inert`, fecha ao virar desktop |
| Movimento reduzido | troca de tela sem animação, rolagem instantânea, corpo parado (`still`), contador sem animação |
| GPU | 3 idas e voltas Início ↔ Treinos: 235 geometrias / 15 texturas montado, 0 / 1 depois de desmontar (a 1 é o DFG_LUT global do three) |
| Dados reais | `sg:data:<usuário>` não muda; nenhuma chave nova no localStorage além de `sg:theme`/`sg:body3d-mode` (preferências) e `sg:tpl-seen:*` no sessionStorage |
| Revisão independente | 1ª (`4128f0a`): APPROVE com 1 achado médio e 6 baixos; o médio e 4 baixos corrigidos em `6ae5872`. 2ª, com revisor novo (`6ae5872`): APPROVE, 2 baixos registrados abaixo |

**Limitações conhecidas**
- Vídeo enviado no formulário de exercício (componente de produção) é gravado no IndexedDB do aparelho, mesmo que o exercício não seja salvo.
- A captura do pôster do 3D (`toDataURL`, uma vez, ~2,5 s após carregar) também roda na Home de produção: um quadro a mais de trabalho.
- Modais (formulários, vídeo) são portais fora de `.t05` e usam o estilo atual do app.
- Dropdown: se o mouse entra no item e o caret é clicado em menos de 80 ms (o atraso do hover), o clique seguinte para fechar é ignorado. Custa um clique a mais.
- Dropdown aberto só por hover fecha quando o foco chega por Tab vindo de fora.

---

## Os 5 lado a lado (para conferir que são diferentes)

| | 01 Editorial | 02 Imersivo | 03 Premium | 04 Experimental | 05 Evolução |
|---|---|---|---|---|---|
| Layout | Capítulos de revista, grid assimétrico | Canvas em tela cheia + HUD | Coluna única com muito ar | Pôster suíço, cantos | Dashboard refinado, herói sem moldura |
| Tipografia | Serifa display (Instrument Serif) | Grotesca larga (Syne) | Sans neutra (Instrument Sans) | Variável cinética (Anybody) | Unbounded + Manrope (atual) |
| Cor | Tinta quente + laranja | Vazio + aqua/ouro | Pedra clara + musgo | Osso + tinta + Klein | Escuro + lime/cyan |
| Navegação | Overlay em tela cheia | Dock inferior + hotspots | Pílula glass no topo | ⌘K + cantos | Top nav + dropdowns |
| Motion | Cinemático, guiado pelo scroll | Voo de câmera | Mínimo e preciso | Cinético e brutal | Coreografia rápida e consistente |
| 3D | Acento (retrato) | Protagonista (cena persistente) | Sob demanda | Shader tipográfico + corpo em tela cheia | Herói (corpo atual) |
| Deps novas | 3 fontes + lenis | 3 fontes | 1 fonte | 2 fontes | 0 |

## Ordem de implementação proposta

1. Fundação comum.
2. T05: valida a fundação com o menor risco.
3. T03.
4. T01.
5. T04.
6. T02: o mais pesado, por último.

Cada template termina com build, lint, capturas em 1440/768/390, reduced motion, teclado, FPS e memória de GPU (Fase 4) e **revisão independente** antes do próximo. Um commit por template.

## Decisões pendentes (checkpoint)

- **D1:** seguir com as skills instaladas (A1–A3, recomendado) **ou** autorizar o download do repositório `taste-skill-classics` para que `high-end-visual-design` lidere o T03 e a `v2-experimental` (com dials) lidere o T04.
- **D2:** Lenis no T01 (uma dependência, só nesse template) ou scroll nativo em todos.
- **D3:** aprovar as duas mudanças aditivas no código de produção, sem mudança visual ou de comportamento: `store.jsx` exportar o contexto, e `Body3D` ganhar props opcionais mais *context loss*/poster.
- **D4:** templates com os dados do usuário logado (leitura real, escrita só em memória) ou sempre com a conta de demonstração.
