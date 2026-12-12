# Roteiro — novo design da Dieta

Sem mockup: o design sai da análise visual da Início e do Perfil (padrão do sistema) + especificações de tema escuro e responsividade.
Prefixo de classe: `dt-`. Escala `--u` própria em `.dt` (mesma fórmula da Início/Perfil).

---

## 0. Padrão do sistema que a Dieta segue

- Crumb do TopNav = nome da página (sem eyebrow). Título XL `Title` com máscara `.h-rise`, receita do Perfil.
- Seções com `Title` (h2) + subtítulo `.pf-sec-sub`. Cartões `.h-card` (`--card-soft`, raio 16, anel `--card-line` + sombra).
- Só Manrope (títulos com `font-family: var(--body)` explícito — `h1–h4` globais ainda herdam Unbounded). Números `tabular-nums`. Sem mono, sem emoji.
- Cores por área: **âmbar = dieta/calorias**; macros: proteína cyan, carboidratos lime, gorduras violeta. Texto usa `--amber/--cyan/…`; barras usam tokens `--dt-*-bar` (no claro, a tinta escura — o neon reprova contra o cartão).
- Botões com hover de cor própria (nunca `brightness`). Ação destrutiva em vermelho.
- Animação: `gsap.context` + `matchMedia(no-preference)`, laço por `.h-sec` com ScrollTrigger (`once`, `top 85%`), `Counter` nos números.

## 1. Estrutura

```
.page.dt
├─ header.dt-head        → Title xl "Dieta" + .dt-sub (meta do perfil em <b>)
├─ .dt-top (≥1101: refeições | resumo sticky à direita)
│   ├─ section.h-sec.dt-meals → Title "Refeições" + sub ("4 refeições · 1.058 kcal")
│   │    └─ ol.dt-line  (linha do tempo por horário: hora | trilho com ponto | cartão)
│   │         ├─ li.dt-slot → .h-card.dt-meal (cabeçalho, mini-barra P/C/G, ul.dt-foods, + Adicionar alimento)
│   │         └─ li.dt-slot.add → "+ Nova refeição" (tracejado)
│   └─ aside.dt-aside → .h-card.dt-sum
│        ├─ anel de kcal × meta (faixa ±5%, excedente em --dt-over) + selo de estado
│        ├─ macros (proteína com faixa 1,6–2,2 g/kg) — barras sobre --dt-trk
│        ├─ divisão das calorias (barra empilhada com gap mostrando o cartão + %)
│        └─ nota + "Como calculamos?" (modal)
├─ section.h-sec.dt-notes → Title "Observações" + .h-card (textarea + selo de autosave)
└─ .dt-strip (≤860, sticky top 56px, aparece quando o resumo sai da tela)
```

## 2. Comportamento

- Mantém tudo: plano único, refeições (nome, horário), alimentos (nome, quantidade, kcal opcional = 4P+4C+9G, macros), reordenar, editar, excluir, nova refeição.
- Clique na linha do alimento = editar. Ferramentas (↑ ↓ excluir) aparecem no hover/foco; sempre visíveis em `hover: none`; alvos ≥ 40×44 no toque.
- Modal de alimento: receita de campo do Perfil (`.pf-field/.pf-input`, `type="text" inputMode="decimal"` com vírgula), macros P/C/G em 3 colunas,
  prévia ao vivo ("≈ 211 kcal pelos macros"), **Salvar** e **Salvar e adicionar outro**. Modal de refeição: nome + `type="time"` + "Excluir refeição" (vermelho) ao editar.
- Exclusão confirma com `ask(..., { danger: true })` (botão vermelho).
- Observações com **salvamento automático** (700 ms) e selo *Salvando…/Salvo* (antes: só no blur).
- Estados: refeição vazia ("Nada aqui ainda." + link), nenhuma refeição, sem meta (perfil incompleto), macros ausentes.

## 3. Tokens (bloco de página, nunca no das ilhas)

| Token | Escuro | Claro | Uso |
|---|---|---|---|
| `--dt-kcal-bar`/`--dt-prot-bar`/`--dt-carb-bar`/`--dt-fat-bar` | #ffae3d #6ee7ff #d4ff3a #b693ff | #9f5200 #046e92 #477100 #6b42d6 | anel/barras (≥ 3:1 sobre o trilho) |
| `--dt-trk` | #3a4456 | #ddd8ce | trilho (o `--bg2` some: 1,17:1) |
| `--dt-ref` | #9aa6b8 | #625e57 | faixa-alvo tracejada |
| `--dt-over` | #ff8a99 | #a32b3f | acima da meta (texto 7,3 / 6,5) |
| `--dt-save`/`--dt-save-hover`/`--dt-save-on` | #ffae3d / #ffbe62 / #1b1306 | #9f5200 / #8a4700 / #fff | botão principal da área |
| `--danger`/`--danger-bg`/`--danger-on` | #ff6b7d / #ff5a6e / #0b0e05 | #c71c37 / #c71c37 / #fff | excluir (o `--red` cai p/ 4,13 sobre hover) |

Segmentos vizinhos dos macros quase não se distinguem (cyan×lime 1,01 no claro) → gap de 3px que mostra o cartão + legenda em texto.

## 4. Responsividade

| Faixa | Layout |
|---|---|
| ≥1101 | refeições à esquerda, resumo sticky `clamp(320px, 380u, 460px)` à direita |
| 861–1100 | 1 coluna: resumo horizontal (anel · macros · divisão) e refeições |
| ≤860 | 1 coluna; `.dt-strip` sticky (mini-anel + kcal + P/C/G); linha do tempo sem coluna de hora (hora vira rótulo âmbar acima do nome); modais como painel inferior (`88dvh`), inputs 16px/48px |
| ≤420 | resumo empilhado e centralizado |
| altura ≤820 (desktop) | título menor, padding-top 80px, anel menor |
| altura ≤500 | `.dt-strip` desligada |

Sem barra fixa de ação (não há "salvar" na página): "Nova refeição" fica no fim da linha do tempo. `overflow-x: clip`, `minmax(0, …)` em todos os grids.

## 5. Animações

1. Entrada: título → subtítulo → cartões (`.h-anim`); trilho da linha do tempo desenha (`scaleY`) e pontos entram com `back.out`.
2. Anel: `strokeDashoffset` até o valor (e a cada mudança, 0,6 s); barras `scaleX` na entrada e largura via `gsap.to` nas mudanças.
3. Alimento novo entra (altura + opacidade); alimento removido recolhe antes do `update()`.
4. Selo de estado troca com `back.out`; `burst()` âmbar ao entrar na meta.
5. `.dt-strip` entra com y −8 + opacidade.

## 6. Ordem / commits

1. Este roteiro · 2. `ask({ danger })` · 3. Dieta nova (JSX + CSS + tokens) · 4. Auditoria de tema escuro · 5. Auditoria responsiva · 6. CLAUDE.md.
