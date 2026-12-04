# Prompt para o Claude Code — Corpo humano 3D anatômico (Stoned Gym)

> Cole tudo abaixo no Claude Code (de preferência em **modo de planejamento**, `Shift+Tab` até "plan mode") com o terminal aberto na raiz do projeto `stoned-gym`.

---

## Contexto

Leia o `CLAUDE.md` e o arquivo `src/components/Body3D.jsx` antes de qualquer coisa.

Hoje o corpo 3D da página inicial é **procedural**: torso em `LatheGeometry`, membros em cilindros e **músculos representados por elipsoides** com um shader fresnel de raio-x, bloom e linha de varredura. Funciona, mas os músculos parecem "bolhas" e não têm forma anatômica. A referência visual que o usuário quer é um **écorché** (corpo sem pele mostrando músculos e tendões, pose em "A", vista frontal), como nas ilustrações anatômicas clássicas, combinado com o efeito de raio-x que já existe.

## Objetivo

Substituir o corpo procedural por um **corpo humano anatomicamente real**, com **músculos individuais e reconhecíveis** (formas, inserções e tendões reais), mantendo e melhorando:

1. O efeito de **raio-x** (fresnel + varredura + bloom), agora sobre geometria real.
2. A lógica atual de estado muscular (`muscleStatus` em `src/lib/model.js`): **vermelho pulsando = recuperando**, **laranja = treinado na semana**, **azul = pronto**.
3. Hover com tooltip, botões Frente/Costas/Lado, auto-rotação, dispose completo no unmount.

## Fase 0: pesquise, planeje e me mostre o plano antes de codar

Antes de escrever código:

1. Verifique a licença atual e o formato dos modelos das fontes abaixo, e confirme qual é a melhor escolha.
2. Baixe e inspecione o dado escolhido. Liste quantos músculos existem, os nomes e a contagem de triângulos.
3. Me apresente um plano com a fonte escolhida, o pipeline de conversão, o tamanho final estimado do `.glb` e os riscos.
4. Só comece a implementar depois que eu aprovar.

---

## Fontes de modelos anatômicos (pesquisadas)

### A) BodyParts3D, a opção recomendada
- Base de dados japonesa (DBCLS) de modelos 3D de órgãos, ossos e **músculos individuais**, extraídos de ressonância magnética de corpo inteiro e organizados pela ontologia **FMA (Foundational Model of Anatomy)**.
- **Licença atual: CC BY 4.0** (atualizada em 2025-02-27; versões antigas eram CC BY-SA 2.1 JP). Ela permite redistribuir e adaptar, exigindo só a atribuição:
  `"BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International"`
- Downloads: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
  - `isa_BP3D_4.0_obj_99.zip` (~136 MB, árvore IS-A) e `partof_BP3D_4.0_obj_99.zip` (~62 MB, árvore PART-OF). Malhas OBJ por elemento, com redução de 99% de polígonos.
  - Tabela de IDs → nomes: https://togodb.biosciencedbc.jp/togodb/view/bodyparts3d_isa_parts_list_e (CSV/JSON)
- Licença: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
- Atenção: o modelo está em **posição anatômica** (braços ao lado do corpo), não em pose "A". Se for viável, rotacione levemente os braços no pipeline (cada músculo do membro superior é uma malha separada, então dá para girar o grupo do braço em torno do ombro). Se não for, ajuste a câmera.

### B) Z-Anatomy, a alternativa mais "polida"
- Atlas aberto feito em Blender a partir do BodyParts3D, com nomes segundo a *Terminologia Anatomica* e mais de 5.000 estruturas. Há versões `.blend` e **FBX**.
- **Licença CC BY-SA 4.0 (ShareAlike).** Se usar, qualquer modelo derivado distribuído precisa sair sob a mesma licença. Avalie e me avise antes de usar.
- Repositórios: https://github.com/Z-Anatomy/Models-of-human-anatomy e https://github.com/LluisV/Z-Anatomy (links para .blend e FBX).

### C) Écorchés do Sketchfab com licença CC BY
- Existem modelos CC BY, mas a maioria tem **músculos unidos numa malha só** ou é pesada demais (de 500 mil a 2 milhões de triângulos). Só use se os músculos vierem separados e nomeados.

### D) Plano B, se nenhum modelo servir
- Melhore o procedural: gere cada músculo como uma malha **"lofted"** (seções transversais ao longo de uma curva da origem à inserção, com afinamento nos tendões), em vez de elipsoides. Use as origens e inserções reais listadas abaixo.

---

## Mapeamento anatômico: nossos 15 grupos → músculos reais

Use os nomes em inglês (FMA / Terminologia Anatomica) para encontrar as malhas. Cada malha precisa de `userData.muscle = <chave>` e `userData.part = <nome em PT-BR>`. Lados esquerdo e direito são malhas distintas.

| Chave (`muscles.js`) | Músculos reais (EN) | Nome PT-BR para o tooltip |
|---|---|---|
| `chest` | pectoralis major (clavicular + sternocostal), pectoralis minor | peitoral maior (parte clavicular/esternal), peitoral menor |
| `shoulders` | deltoid (anterior, lateral/acromial, posterior) | deltoide anterior, lateral e posterior |
| `biceps` | biceps brachii (long/short head), brachialis, coracobrachialis | bíceps braquial, braquial, coracobraquial |
| `triceps` | triceps brachii (long, lateral, medial heads), anconeus | tríceps braquial (cabeças longa, lateral e medial), ancôneo |
| `forearms` | brachioradialis, flexor carpi radialis/ulnaris, palmaris longus, flexor digitorum superficialis, extensor carpi radialis longus/brevis, extensor digitorum, extensor carpi ulnaris, pronator teres | braquiorradial, flexores e extensores do punho e dos dedos, pronador redondo |
| `abs` | rectus abdominis (+ tendinous intersections), transversus abdominis | reto abdominal, transverso do abdômen |
| `obliques` | external oblique, internal oblique, serratus anterior | oblíquo externo, oblíquo interno, serrátil anterior |
| `traps` | trapezius (descending, transverse, ascending parts) | trapézio (superior, médio, inferior) |
| `lats` | latissimus dorsi, teres major, rhomboid major/minor, infraspinatus, teres minor | latíssimo do dorso, redondo maior, romboides, infraespinal, redondo menor |
| `lowerback` | erector spinae (iliocostalis, longissimus, spinalis), quadratus lumborum, multifidus | eretores da espinha, quadrado lombar, multífido |
| `glutes` | gluteus maximus, gluteus medius, gluteus minimus, tensor fasciae latae | glúteo máximo, médio e mínimo, tensor da fáscia lata |
| `quads` | rectus femoris, vastus lateralis, vastus medialis, vastus intermedius | reto femoral, vasto lateral, vasto medial, vasto intermédio |
| `hamstrings` | biceps femoris (long + short head), semitendinosus, semimembranosus | bíceps femoral, semitendinoso, semimembranoso |
| `adductors` | adductor magnus/longus/brevis, gracilis, pectineus | adutor magno, longo e curto, grácil, pectíneo |
| `calves` | gastrocnemius (medial + lateral head), soleus | gastrocnêmio (cabeças medial e lateral), sóleo |

Estruturas extras (opcionais, sem grupo de treino; renderize como "neutras"): sternocleidomastoid, tibialis anterior, sartorius, iliopsoas, platysma. Tendões e aponeuroses (tendão do calcâneo, linha alba, aponeurose toracolombar, trato iliotibial, tendão patelar), se existirem como malhas, devem ser renderizados em **marfim/branco**, como na referência.

**Melhoria opcional no modelo de dados:** hoje `detectMuscles` só devolve grupos. Considere adicionar um nível de **sub-região com peso** (por exemplo, supino → deltoide **anterior** 0,5; elevação lateral → deltoide **lateral** 1,0; face pull → deltoide **posterior** 1,0; agachamento → quadríceps 1,0 e glúteo 0,6). Assim o 3D pode acender só a cabeça do músculo trabalhada, com intensidade proporcional. Mantenha a compatibilidade com os logs existentes (`log.gym.muscles` e `log.gym.sets`).

---

## Pipeline de assets (script reprodutível)

Crie `scripts/build-anatomy.mjs` (Node) que:

1. Lê a tabela de IDs/nomes e seleciona as malhas do mapeamento acima, mais **pele/superfície do corpo** (se existir no dataset) e **esqueleto**.
2. Converte OBJ → glTF com **um nó por músculo e por lado**, nomeado de forma estável (`quads.rectus_femoris.L`, por exemplo).
3. Otimiza com **glTF Transform** (`@gltf-transform/core`, `/functions`, `/cli`):
   - `weld`, `dedup`, `prune`
   - `simplify` (meshoptimizer) com meta de **≤ 250–300 mil triângulos no total**
   - `quantize` + compressão **meshopt** (`gltf-transform meshopt input.glb output.glb --level medium`) ou **Draco** (`gltf-transform optimize in.glb out.glb --compress draco`)
   - Rode `gltf-transform inspect` e mostre o relatório.
4. Salva em `public/models/anatomy.glb` (meta: **≤ 4 MB**).
5. Gera `src/lib/anatomyMap.json` com nó → `{ muscle, part, side }`.
6. Registra a atribuição da licença em `public/models/ATTRIBUTION.md`.

Os arquivos brutos baixados (zip de OBJ) **não** entram no git: adicione ao `.gitignore`.

---

## Renderização em Three.js

### Carregamento
- `GLTFLoader` + `MeshoptDecoder` (`three/addons/libs/meshopt_decoder.module.js`) ou `DRACOLoader`, conforme a compressão escolhida.
- Carregue o `Body3D` com **`React.lazy` + `Suspense`** e mostre progresso real (bytes recebidos). Durante o carregamento, ou se o `.glb` falhar, exiba o **corpo procedural atual como fallback** (mova-o para `Body3DProcedural.jsx`).
- **Build em arquivo único:** o `vite-plugin-singlefile` não embute o `.glb` buscado com `fetch`. Se o app continuar sendo publicado como artifact, o `.glb` precisa ser publicado junto como arquivo separado (caminho relativo), ou embutido em base64 (o que aumenta ~33%). Explique a escolha.

### Dois modos de visualização (toggle no HUD: "Raio-X" | "Anatômico")
1. **Raio-X**, evolução do atual:
   - Pele: fresnel com alpha muito baixo (só a silhueta).
   - Músculos: fresnel com cor por estado, mais **estrias de fibra**. Use um ruído/listras no shader ao longo do eixo principal da malha (calcule o eixo por PCA no pipeline, guarde como atributo ou uniform) para lembrar fibras musculares.
   - Ossos: fresnel branco-azulado.
   - Mantenha `AdditiveBlending`, `depthWrite: false`, linha de varredura e pulso. Defina `renderOrder` (pele > músculos > ossos) para evitar flicker de transparência.
2. **Anatômico**, realista, como a imagem de referência:
   - Músculos com `MeshPhysicalMaterial` vermelho-carne (`#a8423a`–`#c45a4a`), `roughness` ~0,55, `sheen` sutil e `clearcoat` baixo para o brilho úmido.
   - Tendões e aponeuroses em marfim (`#e8dcc4`), mais brilhantes.
   - Opcional: normal map de fibras tileável, ou triplanar procedural.
   - Iluminação: `RoomEnvironment` + `PMREMGenerator` como environment, uma key light e uma rim light. `ACESFilmicToneMapping`.
   - Estados: **recuperando** = emissive vermelho pulsando por cima da cor do músculo; **semana** = leve tom âmbar; **pronto** = cor natural.

### Bloom seletivo
Hoje o bloom é global e "lava" a cena. Deixe o brilho só nos músculos em recuperação e nas bordas fresnel. Use o padrão oficial de **selective bloom** (exemplo `webgl_postprocessing_unreal_bloom_selective`, com layers e materiais escurecidos no passe de bloom), **ou** um threshold alto no `UnrealBloomPass` em que só os emissivos fortes passam. Teste os dois e escolha o mais simples que funcione.

### Interação
- **Raycast rápido** com `three-mesh-bvh` (`computeBoundsTree` + `acceleratedRaycast`, `raycaster.firstHitOnly = true`), porque a malha real é muito mais densa.
- **Hover:** `OutlinePass` (addon oficial, `selectedObjects`) no músculo sob o mouse, mais o tooltip atual. Mostre o nome da parte em PT-BR, o grupo, o status, as horas restantes e as séries na semana.
- **Clique:** fixa a seleção e mostra um card com "exercícios do seu plano que trabalham este músculo" (cruzando com `data.gym.blocks`). Isso se inspira no mapa corporal do MuscleWiki, onde clicar num músculo leva aos exercícios.
- **Camadas:** toggles para pele, músculos superficiais, músculos profundos e esqueleto (estilo Z-Anatomy, BioDigital e ZygoteBody, que deixam remover camadas).
- **Mapa de calor opcional:** colorir pelo volume de séries da semana (gradiente de cor), como o Muscle Map, além dos três estados atuais.

### Performance (obrigatório)
- Mantenha `setPixelRatio(min(dpr, 2))` e **pause o loop** quando o canvas sair da tela (`IntersectionObserver`) ou a aba ficar oculta (`visibilitychange`).
- Atualize os uniforms só quando `status` mudar (já é assim). Não recrie materiais por frame.
- Em mobile (`matchMedia('(max-width: 860px)')`), use LOD menor ou desligue o bloom seletivo.
- Faça `dispose` de geometrias, materiais, texturas, BVH (`disposeBoundsTree`), render targets e composer no unmount.
- Meta: **60 fps no desktop** e **≥ 30 fps num celular médio**.

---

## Referências visuais e de produto (pesquisadas)
- **BioDigital Human:** plataforma 3D interativa de anatomia, com mais de 14 mil estruturas, modelos masculino e feminino e visualização por sistemas. Referência de qualidade de material e de camadas.
- **ZygoteBody** (antigo Google Body): visualizador WebGL que permite remover camadas, buscar estruturas e ver origens e inserções musculares.
- **Z-Anatomy:** atlas aberto em camadas ("boneca russa"), com nomes segundo a Terminologia Anatomica.
- **MuscleWiki:** mapa corporal interativo em que o músculo acende ao passar o mouse e o clique leva aos exercícios. Referência de UX para fitness.
- **Muscle Map:** destaca no corpo os grupos treinados e colore por volume de treino. Referência para o mapa de calor semanal.
- Efeito raio-x: tutoriais de **hologram/fresnel shader** (Three.js Journey, "Hologram") e o **Fluid X-Ray Reveal** do Codrops, que alterna entre corpo sólido e esqueleto com fresnel. Esse alternar entre os modos "Anatômico" e "Raio-X" pode ser uma transição animada com GSAP (por exemplo, uma varredura que revela um modo sobre o outro).

---

## Créditos
Adicione na página de Perfil (seção "Como calculamos"), ou num rodapé do HUD do 3D, a atribuição exigida pela licença do modelo escolhido.

## Critérios de aceite
- [ ] Músculos com forma anatômica real e reconhecível (peitoral em leque, deltoide em três cabeças, vastos do quadríceps, gastrocnêmio com duas cabeças, etc.)
- [ ] Os 15 grupos mapeados; hover e tooltip em PT-BR por músculo individual
- [ ] Estados vermelho/laranja/azul funcionando com os logs atuais, sem quebrar dados existentes
- [ ] Toggle Raio-X ↔ Anatômico com transição GSAP
- [ ] Fallback procedural durante o carregamento e em caso de erro
- [ ] `.glb` ≤ 4 MB, pipeline reprodutível em `scripts/build-anatomy.mjs`, atribuição de licença incluída
- [ ] Sem vazamento de memória ao trocar de página várias vezes (verifique `renderer.info.memory`)
- [ ] Screenshots de teste (frente, costas, mobile) com Playwright após um treino de perna marcado como feito
- [ ] `CLAUDE.md` atualizado (seções 4, 6 e 10) descrevendo a nova arquitetura do Body3D
