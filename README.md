# Queda na Floresta — Nova versão

Visão rápida
- Projeto: Visual Novel (narrativa longa, escolhas que afetam relações entre personagens)
- Estrutura mínima criada: `index.html`, `style.css`, `game.js`, `assets/`.

Como testar
1. Abra `index.html` no navegador (arrastar para o Chrome/Edge ou usar Live Server).
2. Clique em "Jogar".
3. Leia os textos e clique nas opções para avançar.

Notas técnicas
- As relações (Rebeca, Júlia, Felipe, Leonardo) são armazenadas em `state.relations` no `localStorage` quando você salva.
- Objetivos de capítulo aparecem no topo (não há barra visível de relação por pedido).
- Para substituir sprites, coloque arquivos em `assets/` com nomes como `rebeca_neutral.svg`, `jogador_happy.svg` etc.

Backup e reset
- Se quiser reiniciar, remova `localStorage['vn_state']` ou use o botão de voltar ao início.
