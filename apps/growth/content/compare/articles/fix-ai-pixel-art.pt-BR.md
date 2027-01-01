---
published: 2026-10-23
updated: 2027-01-01
---

# Como acertar a grade de uma pixel art gerada por IA

Amplie o olho do personagem. A pupila ocupa um quadrado de 8 × 8 pixels, a célula ao lado tem 7 pixels de largura e a seguinte tem 9. Ao reduzir a imagem para um oitavo do tamanho, o traço da pálpebra pode ficar interrompido.

Se ainda dá para ver fileiras de blocos, [Corrigir pixel art de IA](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) localiza as células e transforma cada uma em um pixel. Para uma foto ou ilustração, escolha o tamanho final em [Imagem para pixel art](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art). As duas ferramentas rodam no navegador e fazem parte do Xprite, um editor gratuito e de código aberto.

## Por que o vizinho mais próximo pode apagar linhas finas

Ao ampliar um sprite de 32 × 32 para 256 × 256 pelo método do vizinho mais próximo, cada pixel vira um quadrado de 8 × 8. É fácil voltar ao tamanho inicial porque qualquer ponto do quadrado tem a mesma cor.

Basta cortar algumas colunas da borda ou variar a largura dos blocos para que uma amostra caia no fundo ao lado do traço. A [recuperação da grade](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) estima o espaçamento e o ponto de partida das células antes de escolher as cores.

## Como medir as células no original

1. Abra um PNG, JPEG ou WebP em [Corrigir pixel art de IA](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art). Selecione **Corrigir pixel art**, deixe **Grade automática** marcada e compare os olhos e as pontas do cabelo com o original.
2. Se a grade sair do lugar, meça várias células em sequência. Cinco células em 40 pixels dão 8 pixels de largura por célula. Repita na vertical. Desmarque **Grade automática** e preencha **Largura da célula** e **Altura da célula**.
3. Com o contorno inteiro, experimente **Limitar cores** ou escolha uma paleta. Desmarque **Manter dimensões originais** para exportar um PNG com um pixel por célula.
4. Clique em **Editar mais** para abrir o [editor do Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art). Use **Editar → Efeitos → Limpar pixels...** para remover pontos soltos. Confira se o brilho dos olhos continua lá depois da limpeza.

## Quando a imagem não tem grade

O [conversor de imagens](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) oferece PixelOE e Kuwahara 2-Means. Em aparelhos com WebGPU, a opção **Redesenho IA (Local)** usa o modelo XPixel-v5 no próprio aparelho. O redesenho pode mudar o rosto ou a silhueta.

## Perguntas frequentes

### A correção usa IA generativa?

A [recuperação da grade](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) usa as cores do original. O redesenho com IA fica no conversor de imagens.

### Dá para corrigir qualquer imagem gerada por IA?

Não. Se as células de um olho tiverem o dobro do tamanho das do outro, parte do desenho vai precisar de retoques à mão.

### É igual a reduzir pelo vizinho mais próximo?

O vizinho mais próximo seleciona pontos a partir do tamanho final. A recuperação procura as células na imagem original antes de escolher as cores.

### A ferramenta envia a imagem para um servidor?

Não. O processamento acontece no dispositivo.

### Dá para abrir o resultado no Aseprite?

Sim. Abra o PNG ou salve um projeto `.aseprite` no [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art).

### Como transformar uma foto em pixel art?

Escolha o tamanho e a paleta em [Imagem para pixel art](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art).

---

[Corrigir pixel art de IA](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [Abrir o editor](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [Imagem para pixel art](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [O que é o Xprite](/about/)
