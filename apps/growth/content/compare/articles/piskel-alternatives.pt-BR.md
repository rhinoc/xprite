---
published: 2026-10-10
updated: 2027-01-01
---

# Alternativas ao Piskel para continuar editando uma animação

Se você tem um arquivo `.piskel`, o [Pixelorama](https://pixelorama.org/user_manual/Import) abre o projeto diretamente. Para desenhar no celular ou no iPad, exporte a animação do [Piskel](https://www.piskelapp.com/) em GIF ou como uma sprite sheet em PNG e abra no [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives). O Xprite não lê arquivos `.piskel`.

Piskel, Xprite e Pixelorama são gratuitos e de código aberto.

| Editor | Preço | Abre `.piskel` | Lê e grava `.aseprite` | Animação |
| --- | --- | --- | --- | --- |
| Piskel | 🆓 Gratuito e de código aberto | ✅ Formato próprio | ❌ Não | ✅ Controle de velocidade |
| Xprite | 🆓 Gratuito e de código aberto | ❌ Exporte imagens antes | ✅ Sim | ✅ Duração por quadro |
| Pixelorama | 🆓 Gratuito e de código aberto | ✅ Importação direta | ✅ Sim | ✅ Camadas de áudio |

O código do Piskel usa a licença Apache-2.0. O do editor Xprite usa GPL-2.0-only.

## Quando continuar no Piskel

Um ciclo de caminhada com oito quadros a 10 fps dura 0,8 segundo. Baixe a velocidade no Piskel para 8 fps e o ciclo vai durar um segundo. Dá para acompanhar a mudança na prévia enquanto desenha.

Para prolongar só o instante em que o pé encosta no chão, mude a duração daquele quadro no Xprite. Com as tags, dá para reproduzir a caminhada e a pausa do personagem separadamente.

O [Piskel for Kids](https://www.piskelapp.com/faq) não tem anúncios nem recursos sociais. Os [aplicativos de desktop](https://www.piskelapp.com/download) não têm calendário de atualizações. O Piskel recomenda a versão web para receber as correções mais recentes.

## O que preservar na hora de exportar

Primeiro, baixe uma cópia do arquivo `.piskel`. Depois, escolha o formato conforme o que precisa manter.

- **Ritmo da animação.** Exporte um GIF. No Xprite, escolha **Arquivo → Abrir...** para ver os quadros na linha do tempo.
- **Sombra semitransparente.** Exporte uma sprite sheet em PNG. Em **Arquivo → Importar sprite sheet**, marque os limites de um quadro. Oito quadros de 16 × 16 em uma linha ocupam 128 × 16 pixels. O PNG não guarda a duração dos quadros. Ajuste os tempos depois de importar.
- **Camadas separadas.** Marque **Split by layers** ao exportar o ZIP e monte as camadas de novo no Xprite. Um GIF ou uma única folha juntaria o personagem e a sombra.

Para usar a animação em um jogo, o [conversor de GIF para sprite sheet](/pt-BR/tools/gif-to-sprite-sheet/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives) gera um PNG e um JSON com a posição e a duração de cada quadro.

## Corrigir um pixel no celular

No Xprite, escolha **Cursor touchpad com os dedos**. Deslize o dedo ao lado do desenho para mover a mira e toque para pintar ali. Segure a borracha na barra para apagar. Ao soltar, a ferramenta anterior volta.

O Xprite lê PSD e PSB no aparelho. Para estudar um movimento, importe um trecho de vídeo que o navegador consiga decodificar e avance quadro a quadro. Para testar a luz de outro ângulo, gere um mapa de normais e mova a luz na prévia.

O [Pixelorama](https://pixelorama.org/user_manual/installation) salva em `.pxo` e exporta `.aseprite` desde a [versão 1.2.2](https://github.com/Orama-Interactive/Pixelorama/releases/tag/v1.2.2). Para publicar na galeria, o [Pixilart](https://www.pixilart.com/features) permite desenhar com a pele de cebola e compartilhar a animação no mesmo site.

## Perguntas frequentes

### O Piskel abre arquivos `.aseprite`?

Não. Exporte um GIF ou PNG no Aseprite antes de abrir no Piskel.

### Qual ferramenta é mais parecida com o Piskel?

Para continuar editando um arquivo `.piskel`, o Pixelorama é a opção mais próxima. Ele abre o projeto sem precisar converter em imagens.

### O Xprite abre arquivos `.piskel`?

Não. Exporte um GIF ou uma sprite sheet em PNG no Piskel.

---

[Abra a animação no Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives) ou veja como [editar arquivos do Aseprite no navegador](/pt-BR/compare/aseprite-online/).
