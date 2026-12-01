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
