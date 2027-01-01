# Professor de Xadrez

Professor de xadrez pessoal, em português, com letra ajustável. Funciona no navegador do tablet, do Linux e do Windows e, depois da primeira abertura, também sem internet. Não usa inteligência artificial paga, conta nem senha.

## O que ele faz

- **Hoje:** monta o treino do dia (revisões, exercícios do tema e partida).
- **Jogar:** partida contra um adversário de nível ajustável. Se o lance for ruim, o professor interrompe, explica o problema, dá dicas em três graus ou mostra o melhor lance e o porquê.
- **Capivaradas:** guarda os seus erros e traz cada um de volta na data certa.
- **Curso:** 12 temas em ordem. A dificuldade sobe e desce conforme os acertos.
- **Cursos particulares:** o app abre um arquivo de curso, que fica só no aparelho. Este repositório não traz o conteúdo de nenhum curso.
- **Aberturas:** 16 linhas comentadas para aprender e treinar, e um catálogo com milhares de nomes.
- **Análise:** examina uma partida colada em PGN ou buscada no Lichess ou no Chess.com.
- **Barra de avaliação:** ao lado do tabuleiro, nas partidas e na análise, mostra quem está melhor. Pode ser escondida.
- **Ajustes:** tamanho da letra, cores do tabuleiro, tema escuro, voz, rigor do professor e cópia de segurança.

## Publicar no GitHub (uma vez só)

1. Entre no GitHub, clique em **+** e em **New repository**.
2. Nome: `professor-de-xadrez`. Marque **Public**. Clique em **Create repository**.
3. Na página seguinte, clique em **uploading an existing file**.
4. Abra a pasta descompactada, selecione tudo o que está **dentro** dela e arraste para a página. Espere terminar e clique em **Commit changes**.
5. Clique em **Settings** e depois em **Pages**.
6. Em **Branch**, escolha **main**, troque **/ (root)** por **/docs** e clique em **Save**.
7. Espere alguns minutos. O endereço será `https://SEU-USUARIO.github.io/professor-de-xadrez/`.

O repositório público mostra o programa, mas não os seus treinos: eles ficam só no seu aparelho.

## Instalar

Abra o endereço uma vez com internet e espere carregar.

Em **Ajustes**, no alto, use o botão **Instalar neste aparelho**. Se ele não aparecer:

- **Tablet Samsung (navegador da Samsung):** menu, **Adicionar página a**, **Tela inicial**. Saia antes do modo secreto, que apaga o progresso ao fechar.
- **Tablet Android (Chrome):** menu de três pontos, **Instalar app** ou **Adicionar à tela inicial**.
- **iPad (Safari):** botão Compartilhar, **Adicionar à Tela de Início**.
- **Windows e Linux (Chrome ou Edge):** ícone de instalar no fim da barra de endereço, ou menu, **Instalar**.
- **Firefox:** use como página comum, nos favoritos.

## Levar o progresso de um aparelho para outro

Cada aparelho guarda o próprio progresso. Em **Ajustes**, salve a cópia de segurança num aparelho e abra o arquivo no outro. As cópias se juntam; nada é apagado. Salve uma cópia de vez em quando, porque limpar os dados do navegador apaga o progresso.

## Atualizar

Envie os arquivos novos por cima dos antigos, do mesmo jeito do passo 4. O app se atualiza na próxima vez que for aberto com internet; se ainda aparecer o antigo, feche e abra de novo.

## Para quem for mexer no código

Precisa do Node.js 22 ou mais novo.

```
npm install
npm run dev        # abre para desenvolver
npm test           # testes
npm run publicar   # recompila e atualiza a pasta docs/
```

- `src/nucleo`: regras, motor, professor, curso e memória, sem nada de tela.
- `src/telas`: as telas.
- `scripts/calibrar.ts`: mede a força dos níveis do adversário, jogando partidas automáticas.
- `docs`: o site pronto. Não edite à mão.

Os níveis do adversário (400 a 1800) são aproximados, medidos contra o Stockfish limitado a 1320.
