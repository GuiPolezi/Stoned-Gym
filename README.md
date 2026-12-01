# Stoned Gym

Sistema web para acompanhar musculação e corrida — React + GSAP + Three.js.

## Rodar
```bash
npm install
npm run dev      # desenvolvimento
npm run build    # gera dist/index.html (arquivo único)
```

## Estrutura
- `src/lib/calc.js` — fórmulas (Mifflin-St Jeor, Katch-McArdle, Marinha dos EUA, Tanaka, Uth, Cooper, VDOT de Daniels, ACSM, METs do Compêndio 2024, Riegel)
- `src/lib/model.js` — modelo de dados, blocos semanais, registro de treinos e estado muscular
- `src/lib/storage.js` — contas (PBKDF2), localStorage, sincronização em nuvem (quando publicado no Claude) e vídeos em IndexedDB
- `src/components/Body3D.jsx` — corpo humano 3D com shader raio-x
- `src/components/Planner.jsx` — editor de blocos (musculação e corrida)
- `src/components/Stats.jsx` — estatísticas mensais e percurso de corrida

## Observação
Contas e dados ficam no navegador (e na nuvem do Claude quando publicado como artifact).
Para um sistema multiusuário de verdade em produção, troque `storage.js` por uma API com banco de dados.
