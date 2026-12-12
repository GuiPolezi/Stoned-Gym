# Roteiro — novo design do Perfil ("Meus Dados") e do Primeiro passo

Base: mockup `GRUP9.png` + três análises (design/tipografia/paleta da Início, tema escuro, responsividade).
Prefixo de classe: `pf-`. Toda medida da página usa a escala da Início `--u` (`clamp(1px, 100vw/1440, 1.34px)`).

---

## 0. Decisões (onde o mockup foi adaptado)

| Mockup | Decisão | Por quê |
|---|---|---|
| Fundo branco | Ignorado — `<Backdrop/>` aparece atrás | pedido do usuário |
| Eyebrow "Perfil" no topo | Não duplica: já é o `.tn-crumb` do TopNav ("Primeiro passo" no onboarding) | igual à Início |
| Fonte tipo Inter Black | Manrope 800 + `-webkit-text-stroke` (receita do "HOJE") | é o que a Início usa; não carregar outra família |
| Itens do menu em itálico | Em pé, 800; ativo = `--text` + indicador; inativo = `--dim` | Manrope não tem itálico (sairia sintético) e a Início não usa itálico |
| Cinza chapado, raio ~4px | Receita `.h-card` (`--card-soft`, raio 16, anel `--card-line` + sombra) | consistência com a Início |
| Títulos de baixo em CAIXA ALTA pequena | `.h-title` (Title Case, 800, máscara `.h-rise`): **Zonas Cardíacas** e **Números** | hierarquia intermediária como na Início |
| "Seus números" | Renomeado para **Números** | pedido |
| "Como calculamos?" centralizado | Link discreto alinhado ao botão → abre `Modal` | pedido |
| Botão verde 4px | `.tbtn` (raio 10, `--gym-btn` → token `--pf-save`) | verde da Início |
| `ThemeToggle` e "Sair" no Perfil | Removidos (já estão no TopNav); backup vira links discretos | minimalismo |

## 1. Estrutura

```
.page.pf
├─ header.pf-head        → h1.h-title.xl.pf-title "Meus Dados"  + p.pf-sub
├─ .pf-top (grid: aside | form)
│   ├─ aside.pf-aside    → nav.pf-nav[role=tablist] (5 abas + .pf-ind) · .tbtn.pf-save · .pf-links (Como calculamos? · backup)
│   └─ section.pf-form   → .pf-form-head (título da seção, descrição, .pf-autosave) · .pf-fields · .pf-next
└─ .pf-bottom (grid)
    ├─ section.h-sec "Zonas Cardíacas" → faixa contínua .pf-zband + lista .pf-zlist
    └─ section.h-sec "Números"          → 8 .kpi (2 colunas) + histórico de peso (span 2)
```

Seções do formulário e campos (contagem para progresso / avanço automático):

| Seção | Campos | Cor | Obrigatórios |
|---|---|---|---|
| Básico | nome, sexo, idade, peso, altura | `--text` | todos exceto sexo (tem padrão) |
| Coração | FC repouso, FC máx | `--red` | — |
| Medidas | pescoço, cintura, (quadril só ♀) | `--amber` | — |
| Rotina e Objetivo | atividade, objetivo, experiência, sono | `--lime` | — |
| Testes de Corrida | Cooper, melhor 5 km | `--cyan` | — (última; não avança) |

## 2. Comportamento

- **Salvamento automático**: cada alteração vai para o estado local e, após 700 ms sem digitar, para `update()`.
  Só grava se os obrigatórios forem válidos (nome; idade 12–100; peso 25–300; altura 100–240) —
  senão a página sairia do perfil/voltaria ao onboarding no meio da edição. Indicador `.pf-autosave`
  (`aria-live="polite"`): *Salvando…* (ponto âmbar pulsando) → *Salvo* (check `--ok`) → *Preencha os obrigatórios*.
  Histórico de peso: mesma regra de hoje (1 registro por dia, substituído).
- **Botão Salvar Perfil**: força a gravação; se faltar obrigatório abre Básico, marca `.is-invalid` e foca o 1º campo.
  Sucesso → `burst()` + "Perfil salvo". No onboarding vira "Salvar e entrar" e chama `onDone`.
- **Avanço automático**: quando a seção ativa passa de *incompleta* para *completa* (estava incompleta ao abrir),
  agenda a troca para a próxima em 1,1 s; qualquer nova alteração reinicia o tempo. Testes de Corrida não avança.
  A troca manual pelas abas continua livre.
- **Onboarding × autosave**: `App.jsx` "trava" o onboarding (estado `onboarding`) até `onDone` — salvar Básico
  no meio do fluxo não ejeta o usuário para a Início.
- **Números decimais**: `type="text" inputMode="decimal"`; aceita vírgula, grava com ponto, exibe com vírgula.
  Inteiros (idade, FC, Cooper) com `inputMode="numeric"`.
- **Como calculamos**: `Modal` com fontes (`SOURCES`), aviso de estimativa e créditos Z-Anatomy **sem mudar o texto** (licença).

## 3. Tipografia (Manrope em tudo; números com `tabular-nums`)

| Elemento | Receita |
|---|---|
| Título "Meus Dados" | 800, desktop `clamp(56px, 6.2vw, calc(104*u))`, lh .9, ls −0.05em, stroke .035em; celular `clamp(44px, 13vw, 64px)` sem stroke |
| Subtítulo | `calc(16*u)`, `--text2`, máx. `calc(640*u)` |
| Aba | `calc(21*u)` 800, ls −0.02em, altura `calc(54*u)` (≥44px) |
| Título da seção do form | `calc(26*u)` 800 + descrição `calc(14*u)` `--muted` |
| Rótulo | `calc(13*u)` 700 `--label`; tag "obrigatório" `calc(10*u)` maiúsc. `--dim` |
| Input | `calc(18*u)` 700 (≥16px no celular), unidade `calc(12*u)` 700 `--muted` |
| Títulos de baixo | `.h-title` |
| KPI | `.kpi` da Início; valor `clamp(22px, 2vw, calc(28*u))` |

## 4. Cores / tema escuro (tokens novos)

Declarados no bloco de página (nunca no bloco compartilhado com as ilhas):

```
:root                 --pf-field-line #6a7589  --pf-save var(--gym-btn)  --pf-err #ff6b7d  --pf-ring color-mix(lime 30%)
                      --pf-z1..z5  #6ee7ff #3dffb5 #d4ff3a #ffae3d #ff5a6e   (fill = mesmo valor)
[data-theme=light]    --pf-field-line #857e72  --pf-save #467f0b  --pf-err #c71c37
                      --pf-z1..z5  #046e92 #0f7a5a #477100 #9f5200 #c71c37   fills #5fdcf7 #5ee8b8 #c8f53a #ffae3d #ff8a9a
```

Contraste-chave (escuro, sobre `--card-soft` #1a202b): aba inativa `--dim` 4,91 · hover usa `--muted` (o `--dim` cai p/ 4,34) ·
borda do campo `--pf-field-line` 3,52 · branco no `--pf-save` 5,47 (claro #467f0b 4,88; o #5a9a10 reprovava com 3,46) ·
Z5 #ff5a6e 5,40. Foco com `--pf-ring` (o rgba lima fixo da linha 213 some no claro). Autofill do Chrome com `inset` de `--bg2`.
Cor da zona nunca é a única pista (Z1…Z5 + bpm em texto). Botão desabilitado: `--chip-bg` + `--muted`, não opacidade.
Auditoria posterior: hover do salvar com cor própria (`--pf-save-hover` #438309 / #3c6e09 — o `brightness(1.1)` do `.tbtn`
dava 4,14 no claro) e do "falta algo" (`--pf-wait-hover`); check das abas `--pf-check-bg/-on` (claro #477100 + branco: o neon
dava 1,17 contra o cartão); trilho dos anéis `--pf-trk` (#4a5568 / #b3ab9e, ~2,2 — o `--line2` sumia com 1,5).

## 5. Responsividade

| Faixa | Layout |
|---|---|
| ≥1441 | `--u` cresce até 1,34; aside `calc(280*u)`; form 2 col (Medidas 3) |
| 1101–1440 | aside 280px; form 2 col |
| 861–1100 | aside 230px; form 2 col (Medidas 2); baixo empilha |
| ≤860 | 1 coluna; abas viram **faixa horizontal sticky** (scroll-snap, sob o TopNav), barra de ação fixa no rodapé com `safe-area`; form 1–2 col; inputs ≥16px, 48px de altura; Números 2×4 |
| ≤360 | rótulos curtos nas abas ("Rotina", "Testes") |
| altura ≤ 820 (desktop) | título menor, padding-top 76px |
| altura ≤ 500 | abas e barra deixam de ser fixas (celular deitado / zoom) |

`overflow-x: clip` na página (não `hidden`, que mata o sticky). `minmax(0, 1fr)` em todos os grids. `viewport-fit=cover` no `index.html`.
Modal "Como calculamos" ≤600px vira painel que sobe do rodapé (`88dvh`).

## 6. Animações (GSAP, `gsap.context` + `revert`, só com `prefers-reduced-motion: no-preference`)

1. Entrada: `.h-rise` (yPercent 110, 1,1 s expo) → `.h-sub` → aside/form (y 28, stagger .07) → abas (x −12, stagger .05).
2. Indicador `.pf-ind` desliza até a aba ativa (`y`/`height` no vertical, `x`/`width` na faixa) — 0,55 s expo; sem `transition` CSS nele.
3. Troca de seção: altura do cartão anima da antiga para a nova; campos entram (y 14, stagger .035).
4. Segmentado de sexo: thumb desliza (`xPercent`).
5. Progresso: anel por seção (`strokeDashoffset`); ao completar, check entra com `back.out`.
6. Números: `Counter` rola do valor antigo ao novo a cada autosave.
7. Zonas: segmentos da faixa crescem (`scaleX`, stagger .08) via ScrollTrigger; linhas em stagger.
8. Autosave: troca de rótulo com opacidade; ponto pulsando só em CSS `opacity`.

## 7. Primeiro passo (onboarding)

Mesma página com variações: crumb "Primeiro passo"; título "Bem-vindo" + subtítulo convidativo; menu do TopNav travado;
sem links de backup; botão "Salvar e entrar" desabilitado até os obrigatórios + dica do que falta;
Zonas/Números aparecem conforme os dados entram (pré-visualização ao vivo).

## 8. Ordem de execução

1. Tokens `--pf-*` + `index.html` viewport · 2. `Title`/`Kpi` extraídos para `ui.jsx` · 3. `Profile.jsx` novo + CSS `pf-` ·
4. `App.jsx` trava do onboarding · 5. Agente do Primeiro passo · 6. Auditoria do tema escuro · 7. Auditoria responsiva ·
8. `npm run lint` + `npm run build` · 9. CLAUDE.md atualizado.
