# Plano — Corpo humano 3D anatômico (Fase 0)

STATUS: APPROVED (2026-12-01) — decisões: Z-Anatomy (CC BY-SA 4.0); Raio-X só com músculos por ora; pose anatômica; etapas 1–4; sub-regiões e Playwright adiados (screenshots via Chrome); .glb como arquivo separado.

Base: `prompt-corpo-3d-anatomico.md`. Nada é implementado antes de este plano ficar APPROVED.

## 1. O que a Fase 0 descobriu

| Fonte | Licença (verificada) | Cobertura dos 15 grupos | Veredito |
|---|---|---|---|
| BodyParts3D 4.0 (DBCLS) | CC BY 4.0 (site oficial, 27/02/2025) | **13 de 15**: não tem malha do **reto abdominal** nem do **latíssimo do dorso** (a "parede abdominal anterior" é só o oblíquo externo). Árvore PART-OF é ainda mais pobre. Servidor muito lento (3–45 KB/s). | Descartado como fonte única |
| **Z-Anatomy** (derivado do BodyParts3D, completado à mão) | **CC BY-SA 4.0** (repos `Z-Anatomy/Models-of-human-anatomy` e `LluisV/Z-Anatomy`) | **15 de 15**, inclusive latíssimo (21,6 mil tris/lado), reto abdominal, oblíquo interno, transverso, quadrado lombar, multífido + tendões/aponeuroses (linha alba, toracolombar, calcâneo, trato iliotibial, patelar) | **Recomendado** |
| Sketchfab écorchés | — | Músculos unidos numa malha só | Descartado (como o prompt previa) |

Inspeção real de `MuscularSystem100.fbx` (36 MB, FBX binário, lido com o `FBXLoader` do próprio Three.js, sem executar nada baixado):
- 686 malhas, 2,32 mi triângulos, nomes em inglês com sufixo de lado (`Latissimus_dorsi_musclel` / `…r`).
- Subconjunto que usaríamos (15 grupos + extras neutros + tendões): **213 malhas, ~1,08 mi triângulos** (inclui algumas bursas/fáscias que serão filtradas).
- Bounding box 67 × 171 × 27 cm → **braços ao lado do corpo** (posição anatômica), não pose "A".
- O arquivo de músculos **não tem pele nem ossos** (estão em `SkeletalSystem100.fbx`, 40 MB, e possivelmente `Regions of human body100.fbx`, 4 MB).

## 2. Decisões que preciso de você

1. **Licença CC BY-SA.** O `.glb` e o `anatomyMap.json` derivados saem sob CC BY-SA 4.0, com atribuição a Z-Anatomy e BodyParts3D. O **código do Stoned Gym não é afetado** (o modelo é um arquivo de dados separado). Uso comercial é permitido. Partes NC do pacote (ouvido interno, rim) ficam fora, porque usamos só músculos/ossos.
2. **Pele e esqueleto** para o modo Raio-X: baixar também `SkeletalSystem100.fbx` (40 MB) e verificar se `Regions of human body100.fbx` (4 MB) tem a superfície do corpo. Sem eles, o Raio-X fica só com músculos (o fresnel já desenha a silhueta) — dá para lançar assim e adicionar depois.
3. **Pose**: recomendo **manter a posição anatômica** e ajustar a câmera. Girar o braço como bloco deforma deltoide, peitoral e latíssimo (que cruzam o ombro) — fica visivelmente errado.
4. **Escopo**: o prompt é grande. Proponho entregar em etapas (seção 4), cada uma com commit e revisão, e **adiar** a mudança no modelo de dados (sub-regiões com peso em `detectMuscles`) e o Playwright (exige baixar ~150 MB de Chromium; posso fazer as screenshots com o Chrome que já uso nos testes).

## 3. Pipeline de assets (`scripts/build-anatomy.mjs`)

1. Baixa o FBX do GitHub (URL fixa de um commit, não do branch) para `scripts/.cache/` (no `.gitignore`) e confere SHA-256.
2. Lê com `FBXLoader` (Node, puro JS — já testado nesta fase).
3. Filtra pela tabela de mapeamento (regex por nome → `{ muscle, part (PT-BR), side, layer: superficial|profundo|tendão }`); descarta bursas, fáscias e estruturas fora do mapa.
4. Monta o glTF com **`@gltf-transform/core`**: um nó por músculo e lado (`quads.vastus_lateralis.L`).
5. Otimiza com `@gltf-transform/functions` + `meshoptimizer`: `weld`, `dedup`, `prune`, **`simplify` com densidade uniforme** (abdome e oblíquos hoje têm 277 mil tris e precisam de corte maior) até **~250–300 mil triângulos**, `quantize`, compressão **meshopt**. Imprime o relatório (`inspect`).
6. Calcula por malha o eixo principal (PCA) e grava como atributo — para as estrias de fibra do shader.
7. Gera `public/models/anatomy.glb` (estimativa **1,5–3 MB**; meta ≤ 4 MB), `src/lib/anatomyMap.json` e `public/models/ATTRIBUTION.md`.

Novas devDependencies: `@gltf-transform/core`, `@gltf-transform/functions`, `meshoptimizer`. Nova dependency de runtime: `three-mesh-bvh`. O `MeshoptDecoder` já vem no `three`.

## 4. Etapas de implementação (1 commit + revisão independente por etapa)

1. **Pipeline + asset** — script, `.glb`, mapa, atribuição, `.gitignore`.
2. **Body3D com o modelo real, modo Raio-X** (paridade com hoje): `GLTFLoader` + `MeshoptDecoder`, `React.lazy` + progresso real, procedural atual movido para `Body3DProcedural.jsx` como fallback (carregando/erro), estados vermelho/laranja/azul pelo `muscleStatus` atual (sem mudar dados), hover com BVH + tooltip PT-BR por músculo, Frente/Costas/Lado, auto-rotação, pausa fora da tela/aba oculta, dispose completo (incl. BVH). Verificação de `renderer.info.memory` trocando de página várias vezes.
3. **Modo Anatômico** + toggle com transição GSAP (varredura), `MeshPhysicalMaterial` carne/tendão marfim, `RoomEnvironment`, ACES, **bloom seletivo** (testar threshold alto vs. layers; fica o mais simples que funcionar).
4. **Interação extra**: clique fixa seleção e mostra exercícios do plano que trabalham o músculo; `OutlinePass` no hover; toggles de camadas; mapa de calor por séries da semana.
5. *(Opcional, depois)* sub-regiões com peso em `detectMuscles`, compatível com `log.gym.muscles/sets`.

## 5. Build em arquivo único

O `vite-plugin-singlefile` não embute o `.glb` (buscado com `fetch`). Recomendo **publicar o `.glb` como arquivo separado** ao lado do `index.html` (o artifact do Claude aceita arquivos de suporte por caminho relativo; o Vite copia `public/` para `dist/`). Base64 embutido custaria ~33% a mais e deixaria o HTML com ~5 MB+. Fora do artifact, é um arquivo estático comum.

## 6. Riscos

- **Overdraw** do raio-x aditivo com ~250 mil tris em celular médio → LOD menor e bloom desligado em ≤860px; medir fps.
- **Simplificação** pode "derreter" músculos finos (antebraço) → limite de erro por malha, não só proporção global; conferir visualmente.
- **Nomes PT-BR**: ~60 músculos distintos traduzidos à mão (o Z-Anatomy tem traduções PT, também CC BY-SA, que podem servir de referência).
- **Escala/eixos**: FBX em cm, Y para cima; normalizar para a escala atual da cena.
- **Licença SA** exige que o `.glb` modificado seja redistribuído sob CC BY-SA — documentado em `ATTRIBUTION.md` e na página de Perfil.

## 7. Critérios de aceite

Os do prompt, com dois ajustes propostos: pose anatômica (em vez de "A") e screenshots via Chrome (em vez de Playwright), salvo decisão contrária.

---

# Fase 2 — Rosto e corpo feminino

STATUS: APPROVED (2026-12-01) — direção escolhida pelo usuário: músculos faciais reais do Z-Anatomy; corpo feminino por deformação do modelo atual (com volume de mama).

Pré-requisito já entregue: `000a960` corrige o hover que atravessava músculos (índice compartilhado entre lados + lado esquerdo com triângulos invertidos).

## Etapa 5 — Rosto (Raio-X e Anatômico)

1. **Pipeline** (`scripts/build-anatomy.mjs`, FBX já em cache — nada novo para baixar):
   - Adicionar ao `MAP` os músculos da cabeça e do pescoço que existem no FBX, todos como grupo `neutral` (não são grupos de treino), com nomes PT-BR:
     - frontal, occipital, aponeurose epicraniana (`tendon`), temporal;
     - masseter (partes superficial e profunda);
     - orbicular do olho (partes orbital e palpebral), corrugador, prócero, nasal;
     - levantador do lábio superior, levantador do ângulo da boca, zigomáticos maior e menor, risório;
     - orbicular da boca, abaixador do ângulo da boca, abaixador do lábio inferior, mentual, platisma;
     - pescoço: esplênio da cabeça, digástrico, milo-hióideo, esterno-hióideo, omo-hióideo.
   - Orçamento de triângulos maior para a face, para os músculos pequenos não "derreterem".
   - Desfazer no próprio pipeline o sentido invertido dos triângulos do lado espelhado. Assim o `.glb` sai correto e o `dedup` deixa de juntar os índices dos dois lados. A correção na carga fica como rede de segurança.
   - Regenerar `anatomy.glb`, `anatomyMap.json` e `ATTRIBUTION.md` (contagem de estruturas).
   - **Requer rodar `npm run build:anatomy`.** Meu comando Node avulso sobre o FBX foi bloqueado pelo classificador, então você aprova o comando quando eu pedir, ou roda `! npm run build:anatomy`.
2. **Olhos procedurais** (`anatomy.js`): globo ocular em cada órbita, posicionado pelo centro do orbicular do olho.
   - Raio-X: esfera com o mesmo shader, em ciano neutro, mais a íris como um anel brilhante.
   - Anatômico: esclera branca com clearcoat, íris escura e pupila.
   - Os olhos não são selecionáveis.
3. **Body3D**: remover o contorno de cabeça (`ghostHead`) e trocar `HEAD` pelo topo real do crânio. O enquadramento passa a usar o topo medido do modelo.
4. **Camadas e tooltip**: os músculos da face entram nas camadas superficial/profunda e mostram "Fora dos grupos de treino", como os outros neutros.

## Etapa 6 — Corpo feminino (deformação)

1. **`body3d/female.js`**: deformação suave por altura (y), em coordenadas do mundo:
   - altura × 0,93;
   - ombros e tórax mais estreitos (x × ~0,88);
   - cintura mais fina;
   - pelve e quadril mais largos (x × ~1,08, caindo para 1 no joelho);
   - pescoço e membros um pouco mais finos.
   - Transições com `smoothstep`, sem degraus.
2. **Mama**: volume de tecido (não é músculo) sobre o peitoral maior de cada lado, posicionado pela caixa do peitoral já deformado.
   - Raio-X: shader neutro.
   - Anatômico: material de tecido rosado com sheen.
   - Selecionável como "Mama (tecido mamário)" · fora dos grupos de treino. Entra na camada superficial.
3. **Aplicação**:
   - As posições passam a ser Float32 (o Int16 quantizado não comporta a escala).
   - A posição original é guardada.
   - Ao trocar o sexo: deformar → normais → reconstruir a BVH. Os gêmeos compartilham a geometria, então os dois modos mudam juntos.
4. **Dados**: a Home passa `sex={data.profile.sex}` ao `Body3D`. Mudar o sexo no Perfil troca o corpo sem recarregar o `.glb`. O corpo procedural do carregamento continua masculino (dura menos de 1 s).
5. **Créditos**: o `ATTRIBUTION.md` e o Perfil passam a mencionar a deformação feminina como modificação.

## Verificação (as duas etapas)

- Teste de picking BVH × força bruta (8 ângulos), inclusive na face e no corpo feminino: só os 4 raios conhecidos dos oblíquos podem divergir.
- Volume com sinal positivo em todas as malhas.
- Screenshots frente/costas/lado nos dois modos, nos dois sexos, e no celular.
- Memória da GPU zerada no unmount.
- Tempo de carga medido antes e depois.
- Revisor independente com navegador por etapa.

## Riscos

- Músculos faciais finos com o simplificador → piso de triângulos maior por malha da face.
- A deformação pode criar sobreposição ou vãos onde músculos se encostam (ombro e quadril). Mitigação: fatores moderados, deformação contínua e conferência visual.
- O `.glb` deve crescer 10–20% (hoje 1,1 MB).
- Mama como volume simplificado: é uma aproximação, não anatomia glandular.
