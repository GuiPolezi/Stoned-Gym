# 5 templates de design — resultado (Fase 4)

> Plano e conceitos: `docs/design-templates.md`. Auditoria de partida: `docs/design-audit.md`.
> Branch `feat/design-templates`. Abrir com `npm run dev` → `/templates` (galeria e comparação lado a lado);
> `?demo` força a conta de demonstração. Build isolado: `npm run build:templates` → `dist-templates/`.

## Recomendação

**Para produção: T03 "Premium Silencioso" como base, com o corpo do T02 como tela dedicada.**

- O T03 é o melhor para uso diário: lê rápido, tem o menor JS (20 KB), carrega o 3D só sob demanda e segue AA nos dois temas. A frase do dia ("Quarta, costas e bíceps. 4 exercícios, 13 séries.") resolve a Home melhor do que qualquer painel.
- O T02 é o mais memorável, mas como app inteiro cobra caro: a cena fica sempre ligada, o texto disputa espaço com o corpo e o tema é escuro fixo. Como tela "Corpo" (a estação Hoje com sonar e rótulos, e o trilho da semana), ele entrega o "uau" sem pesar no resto.
- Se o objetivo for evoluir sem redesenho, o T05 é o caminho de menor risco: zero dependências novas e a mesma identidade.
- O T01 e o T04 são vitrines fortes (marketing, landing, onboarding), mas não ferramentas de uso diário.

## Tabela comparativa

| | 01 Editorial | 02 Imersivo | 03 Premium | 04 Experimental | 05 Evolução |
|---|---|---|---|---|---|
| Ideia | Revista: manchete do dia, capítulos | Laboratório 3D: navegar = mover a câmera | Ritual calmo: o dia como frase | Pôster suíço cinético | O app atual refinado |
| Navegação | Overlay em tela cheia | Dock flutuante + rótulos na cena | Pílula no topo | ⌘K + 4 cantos | Top nav + dropdowns |
| Momento "uau" | Percurso desenhado pela leitura | Voo de câmera; sonar; anel de corrida | Tique e frase indo para o passado | Número em shader líquido | Coreografia rápida e consistente |
| 3D | Retrato 4:5 na Home | Protagonista, cena persistente | Sob demanda (folha) | Corpo em tela cheia sob demanda + shader 2D | Herói |
| Temas | Claro e escuro | **Só escuro** (por conceito) | Claro e escuro | Claro e escuro | Claro e escuro |
| JS do template (gzip) | 44,8 KB (12,9) | 27,8 KB (10,1) | 20,3 KB (6,7) | 29,5 KB (10,6) | 28,5 KB (8,6) |
| CSS (gzip) | 14,6 KB (4,0) | 14,2 KB (4,1) | 15,1 KB (4,2) | 17,9 KB (4,4) | 15,6 KB (3,7) |
| Deps novas | 3 fontes + Lenis | 3 fontes | 1 fonte | 2 fontes | nenhuma |
| GPU montado → desmontado | 235/15 → 0/1 | 227/13 → 0/0 | 235/15 → 0/1 | 227/15 → 0/1 (+ canvas do shader da Home) | 235/15 → 0/1 |
| Revisão independente | APPROVE (`d441179`) | APPROVE (`6fb562e`, 3ª rodada) | APPROVE (`45c9720`; `ebf6ec0` revisado com o T04) | APPROVE (`ccf5a7c`); correções aprovadas na revisão nº 2 do T02 | APPROVE (`6ae5872`) |

Compartilhado por todos: Body3D 60 KB, modelo/anatomia 761 KB (197 KB gzip) e telas atuais (Legacy) 84 KB, cada um em chunk próprio. GPU = geometrias/texturas no `renderer.info`. A textura que sobra é o DFG_LUT global do three, não é vazamento. O build de produção (`dist/index.html`, 1.637,19 KB) não inclui nada dos templates.

## Notas no estilo Awwwards (autoavaliação, não é júri)

Pesos do Awwwards: Design 40%, Usabilidade 30%, Criatividade 20%, Conteúdo 10%.

| | Design | Usabilidade | Criatividade | Conteúdo | Média ponderada |
|---|---|---|---|---|---|
| 01 Editorial | 8 | 7 | 8 | 8,5 | 7,75 |
| 02 Imersivo | 8,5 | 6,5 | 9 | 7 | 7,85 |
| 03 Premium | 8 | 8,5 | 6,5 | 8 | 7,85 |
| 04 Experimental | 8 | 6,5 | 9 | 7 | 7,65 |
| 05 Evolução | 7 | 8,5 | 5,5 | 8 | 7,25 |

Nenhum chega a um SOTD (≥ 8) sem fotografia/ilustração própria e sem um passe de direção de arte com o dono do produto. O empate entre 02 e 03 é o motivo da recomendação combinada.

## Checagem anti-slop

| Sinal genérico | Situação |
|---|---|
| Gradiente roxo/azul, glassmorphism em tudo | Ausente. O vidro aparece só onde há algo por trás (pílula do T03, dock e cards do T02) |
| Inter/Roboto em todos | Cinco famílias distintas: Instrument Serif, Syne, Instrument Sans, Anybody, Unbounded |
| Emoji como ícone, ícones decorativos | Só os ícones SVG do app, sempre com rótulo |
| Cards dentro de cards | T03 e T04 sem caixas; T02 com cartão só no trilho |
| Copy de preenchimento ("Bem-vindo de volta!") | Textos vêm dos dados reais (plano, logs, recuperação) e têm fallback para estados vazios |
| Animação sem propósito | Cada template tem uma gramática de easing documentada e um único "momento" |

## Validação da Fase 4

| Item | Resultado |
|---|---|
| Lint | 10 avisos, a mesma baseline de antes; nenhum novo nos templates |
| Build | `npm run build` e `npm run build:templates` passam |
| Console | Sem erros nos 5 templates, em dev e no build |
| Larguras | 1440, 768 e 390 px inspecionadas no navegador, sem overflow horizontal. No T02, também com palavras de 44 caracteres em títulos e exercícios. As capturas foram vistas na sessão e não estão salvas como arquivo |
| Teclado | Skip link em todos; focus trap, Esc e foco devolvido em overlays, folhas e paleta. No dock do T02, setas, Home e End |
| Reduced motion | Testado com `matchMedia` simulado em iframe: sem voo, scrub ou reveal; o 3D fica parado (`still`). As regras CSS `prefers-reduced-motion` foram verificadas por leitura (o iframe não emula a mídia CSS) |
| Sem WebGL / contexto perdido | T02: poster e HUD completo ("modo sem 3D"); T04: número em DOM |
| GPU | Ver a tabela. No T02, 3 voltas pelas 5 telas ficam estáveis em 227/13, com 1 canvas |
| Dados reais | `sg:data:*`, `sg:accounts` e `sg:session` intactos; `sg:theme` e `sg:body3d-mode` não são gravados pelos templates |
| FPS | T02, 1440 px, DPR 1: 73–75 fps em repouso (taxa do monitor), pior quadro de 27–40 ms. As trocas de rota têm quadros isolados de ~300 ms, mas o T05 neste mesmo Chrome automatizado chega a 1000 ms e a 547 ms parado, e não há long task na thread principal. Por isso trato esses picos como do ambiente. Vale medir num Chrome comum |

### T02: histórico de revisão

| Rodada | Revisão | Veredito | O que foi feito |
|---|---|---|---|
| 1 | `093508b` | REQUEST_CHANGES (0 HIGH, 1 MEDIUM, 3 LOW) | Todos corrigidos: `3c44e84`, `b1b9ce1`, `4e4721a`, `934508a` |
| 2 | `934508a` | REQUEST_CHANGES (1 HIGH: tokens claros do app vazando nas telas atuais) | HIGH, os 2 MEDIUM e 5 LOW corrigidos: `d8afee1` a `6fb562e`. As 3 correções do T04 foram aprovadas nesta rodada |
| 3 | `6fb562e` | **APPROVE** (0 CRITICAL/HIGH, 2 LOW registrados abaixo) | — |

## Limitações conhecidas

- **Todos:** as telas que um template não redesenhou abrem como Legacy (a tela atual dentro do shell, com aviso). O `Modal` de produção não devolve o foco ao fechar.
- **T01:** `.t1-pv-base` usa cor fixa; o comentário de `t01.css:74` arredonda um valor.
- **T02:** escuro fixo por conceito. Em reduced motion, rolar o trilho de Treinos ainda move a câmera em saltos, porque é movimento disparado pelo usuário. A primeira ida à estação das telas atuais pode dar um quadro longo (compilação de shader). As regras de sombra do tema claro do app (`styles.css:556-568`) continuam valendo dentro do T02; elas são sutis, mas não foram ajustadas. Da 3ª revisão: se o dock mudar de largura durante os 0,5 s do tween do ponto (girar o aparelho, por exemplo), o ponto fica desalinhado até a próxima troca de rota ou resize (`Dock02.jsx:42`). Em reduced motion, `setRun` pede um redesenho a mais (`world.js:355`), o que é inofensivo.
- **T03:** o bloom do 3D não desliga na folha.
- **T04:** Esc dentro do corpo em tela cheia fecha o overlay direto.
- **T05 / produção:** "de 0 km" em `Home05.jsx:126` e `src/pages/Home.jsx:78` quando não há corrida no plano; vídeo enviado no formulário vai para o IndexedDB mesmo sem salvar o exercício.

## Próximos passos sugeridos

1. Decidir a base (recomendação acima) e fazer um passe de direção de arte com o dono do produto.
2. Levar o escolhido para `src/pages/`, trocando as telas Legacy pelas versões do template, uma por PR.
3. Medir FPS e INP num Chrome comum, fora da automação, e num celular real.
