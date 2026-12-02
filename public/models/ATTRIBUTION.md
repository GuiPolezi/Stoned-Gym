# Atribuição — modelo anatômico 3D

`anatomy.glb` (e `src/lib/anatomyMap.json`) é uma obra derivada, distribuída sob a licença
**Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)** —
https://creativecommons.org/licenses/by-sa/4.0/

## Fontes

- **"Z-Anatomy — The libre 3D atlas of anatomy — CC BY-SA 4.0"**
  Arquivo `Resources/Models/FBX/MuscularSystem100.fbx` do repositório https://github.com/LluisV/Z-Anatomy (commit `4ef7d59f4a2cc002f65ebd2bbb395ae4df3a5faf`).
  Autores: Gauthier Kervyn (design, 3D, anatomia), Marcin Zielinski, Lluís Vinent.
- **"BodyParts3D, © The Database Center for Life Science"** (Kousaku Okubo), modelo original
  do qual o Z-Anatomy deriva — https://dbarchive.biosciencedbc.jp/en/bodyparts3d/

## Modificações feitas pelo Stoned Gym

Seleção de 108 estruturas musculares e tendíneas (por lado), conversão de FBX para glTF,
mudança de escala (cm → m), reposicionamento, simplificação da malha (meshoptimizer),
quantização e compressão meshopt, remoção de normais/UVs, nomes de nós e metadados
(grupo muscular, nome em português, camada, eixo principal). Gerado por `scripts/build-anatomy.mjs`.

No aplicativo, o corpo feminino é o mesmo modelo deformado em tempo de execução
(`src/components/body3d/female.js`: proporções e volume mamário aproximado) — também uma
modificação sob esta licença.

O restante do código do Stoned Gym não é coberto por esta licença.
