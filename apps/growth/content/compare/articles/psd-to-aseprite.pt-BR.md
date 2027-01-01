---
published: 2026-12-25
updated: 2027-01-01
---

# Como passar um PSD para o Aseprite sem juntar as camadas

O Aseprite para computador não abre PSD por padrão. Abra o `.psd` ou `.psb` no [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite), salve como `.aseprite` e continue o desenho no Aseprite. O Xprite é gratuito e tem código aberto sob a licença GPL-2.0-only. A conversão roda no navegador.

Imagine um personagem desenhado numa camada e o cenário em outra. Se exportar tudo num único PNG, você vai ter que recortar o personagem para mudar sua posição. Ao abrir o PSD no [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite), basta mover a camada.

## Quatro maneiras de levar o desenho para o Aseprite

| | Xprite | aseprite-psd | Scripts Lua | Exportação em PNG |
| --- | --- | --- | --- | --- |
| Preço | 🆓 Gratuito e de código aberto | 🆓 Gratuito e de código aberto | 🆓 Gratuito e de código aberto | 🆓 Grátis |
| Preparo | ✅ Abrir no navegador | ⚠️ Instalar a extensão | ⚠️ Instalar scripts | ✅ Exportar no app de origem |
| Entrada | ✅ PSD e PSB | ✅ PSD e PSB | ⚠️ Alguns PSD de 8 bits | ⚠️ Converter em PNG |
| Camadas | ✅ Grupos aninhados | ✅ Grupos | ⚠️ Grupos simples | ❌ Camadas mescladas |
| Animação | ✅ Quadros e amostragem de vídeo | ✅ Quadro a quadro | ❌ Um quadro | ⚠️ Sequência de PNGs |
| Exportar PSD | ❌ Não | ✅ PSD e PSB | ⚠️ Outro script | ❌ Não |

Se o arquivo precisa voltar ao Photoshop, a extensão [aseprite-psd](https://github.com/minerva-studio/aseprite-psd) faz a conversão nos dois sentidos. Ela inclui um programa de linha de comando para processar lotes. O [script Lua de Tin-01](https://github.com/Tin-01/aseprite-psd-scripts) serve para reabrir arquivos RGB ou RGBA de 8 bits gerados pelo script de exportação que o acompanha.

## Como salvar em .aseprite pelo navegador

1. Abra o PSD ou PSB pelo menu **Arquivo** do [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite).
2. Expanda os grupos na linha do tempo. Oculte e mostre a camada do personagem para conferir a sombra e o contorno. Se houver animação, confira a duração de cada quadro.
3. Escolha **Arquivo → Salvar como → Arquivos locais** e salve em `.aseprite`. O [visualizador de Aseprite](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) permite conferir as camadas e exportar PNG ou GIF.

## O que ainda dá para editar

O Xprite mantém a hierarquia dos grupos, a visibilidade, os bloqueios e as fatias. Dá para trocar entre 19 modos de mesclagem, como Multiply e Screen. Em outros 8 modos do Photoshop, como Linear Burn, o Xprite calcula a cor com as camadas de baixo na hora da importação. Trocar o fundo depois não altera essa cor.

Máscaras de pixel, vetoriais e de corte e os estilos compatíveis ficam aplicados aos pixels. O Xprite processa 15 tipos de camada de ajuste, incluindo Curvas e Níveis. Ignora os ajustes ocultos ou sem suporte. Guarde o PSD para mudar o texto, os caminhos ou o ângulo da sombra.

O limite é de 32.768 pixels por lado e 64 milhões de pixels no total. Os grupos contam para o limite de 256 camadas. O tamanho do arquivo e a memória usada na decodificação também têm limites.

A animação quadro a quadro do Photoshop aceita até 4.096 quadros na importação. Na linha do tempo de vídeo, o Xprite extrai até 240 quadros em intervalos iguais na área de trabalho.

## Como preparar o original

No Photoshop ou no Clip Studio Paint, salve em PSD ou PSB com as camadas separadas. Para levar cada quadro de uma animação do Clip Studio Paint, exporte uma sequência numerada de PNGs.

No Procreate, toque em **Ações → Compartilhar → PSD**, salve em Arquivos e abra pelo Safari. Veja como [continuar no iPad](/pt-BR/compare/aseprite-on-ipad/).

## Perguntas frequentes

### O Aseprite abre PSD diretamente?

Por padrão, não. Converta o arquivo ou instale a extensão [aseprite-psd](https://github.com/minerva-studio/aseprite-psd).

### Como importar as camadas sem instalar plugins?

Abra o PSD no [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) e salve como `.aseprite`.

### Os grupos, as máscaras, os estilos e a animação são preservados?

Os grupos e os quadros continuam editáveis. Os pixels incorporam o efeito das máscaras e dos estilos compatíveis.

### Dá para exportar PSD pelo Xprite ou pelo Aseprite?

O Xprite só importa PSD e PSB. Para exportar, use a extensão aseprite-psd no Aseprite para computador.

### Por que o Aseprite não abre o `.ase` do Photoshop?

O formato Adobe Swatch Exchange usa `.ase` para amostras de cor. O Aseprite usa a mesma extensão para projetos.

### O navegador envia o PSD para um servidor?

Não. A leitura do original e a gravação do novo arquivo acontecem no dispositivo.

---

[Abrir PSD no Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) · [Visualizador de Aseprite](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) · [Editores online](/pt-BR/compare/aseprite-online/) · [Projetos do Aseprite](/pt-BR/features/aseprite-projects/)
