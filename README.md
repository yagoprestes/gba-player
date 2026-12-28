# GBA PLAYER

Emulador de **Game Boy Advance** que roda no navegador do **celular** (layout em pé,
controles de toque). Nome provisório — ainda vamos decidir o nome final.

👉 **Jogar:** https://yagoprestes.github.io/gba-player/

## Como usar

1. Abra o link no celular.
2. Toque em **Adicionar jogo** e escolha um arquivo **`.gba`** do seu aparelho.
3. Toque em **Jogar**. Pronto: tela do jogo no topo e controles embaixo
   (direcional à esquerda, A/B à direita, L/R nos ombros, Select/Start embaixo).

> Nenhum jogo vem incluído. Importe apenas arquivos que você tem direito de jogar
> (por exemplo, homebrews gratuitos ou cópias dos seus próprios cartuchos).
> Os arquivos ficam guardados **só no seu navegador** (IndexedDB) — nada é enviado
> para servidor nenhum.

## O que funciona

- **Biblioteca**: importar vários `.gba`, capas (capturadas do próprio jogo ou
  trocadas por uma imagem sua), busca, favoritos, recentes, ordenar por nome /
  último acesso / tempo de jogo, renomear e remover.
- **Emulação real**: núcleo **mGBA** rodando em WebAssembly (via EmulatorJS),
  áudio do jogo, tela em proporção 3:2, tela cheia, pausa e filtros gráficos
  (pixel nítido, suave, scanlines, CRT).
- **Acelerar**: botão em destaque durante o jogo — toque para alternar
  **1× → 2× → 4×** (ótimo para treinar em RPG) ou **segure** para turbo 4×
  enquanto estiver segurando. Um selo na tela mostra a velocidade atual.
- **Temas**: botão **Tema** na biblioteca com 5 aparências (roxo clássico,
  azul oceano, verde esmeralda, preto e vermelho e claro), aplicadas na
  biblioteca, na tela do jogo e nos controles. A escolha fica salva no aparelho.
- **Controles**: toque na tela (com diagonais no direcional), teclado configurável
  e controle USB/Bluetooth no mapeamento padrão.
- **Saves**: save normal do jogo gravado automaticamente a cada 30 segundos e
  guardado no navegador; **save states em 4 slots + autosave** (a cada 60 segundos
  e ao sair), com miniatura; exportar/importar o save do jogo em arquivo `.srm`.
- **Persistência**: biblioteca, saves e configurações continuam lá depois de fechar.

## Rodar localmente (desenvolvimento)

É um site estático, sem build:

```bash
python3 -m http.server 8000
# abra http://localhost:8000 no navegador
```

Na primeira partida o núcleo do emulador é baixado do CDN oficial do EmulatorJS
(alguns MB), então é preciso internet para começar a jogar.

## Créditos e licenças

- **EmulatorJS** — frontend de emulação para a web (RetroArch em WebAssembly),
  carregado do CDN oficial `cdn.emulatorjs.org`. Licença **GPL-3.0**.
  Projeto: https://github.com/EmulatorJS/EmulatorJS
- **mGBA** — núcleo de emulação de Game Boy Advance. Licença **MPL-2.0**.
  Projeto: https://mgba.io
- Este aplicativo (interface, biblioteca e controles) é distribuído sob a
  **GPL-3.0**, em compatibilidade com o EmulatorJS. Veja o arquivo `LICENSE`.

Game Boy Advance é marca da Nintendo. Este projeto não é afiliado à Nintendo
e não distribui nenhum jogo.
