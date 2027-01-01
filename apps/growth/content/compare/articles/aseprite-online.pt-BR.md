---
published: 2026-10-10
updated: 2027-01-01
---

# Como editar arquivos do Aseprite no navegador

O [Aseprite](https://www.aseprite.org/faq/#what-do-i-get-when-i-buy-aseprite) não tem versão web oficial. Xprite e Pixelorama são gratuitos e de código aberto. Os dois abrem, editam e exportam arquivos `.aseprite`. Para assistir à animação ou extrair um quadro, arraste o arquivo até o [visualizador do Xprite](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online).

| Editor | Preço | Ao abrir `.aseprite` | Exemplos de exportação |
| --- | --- | --- | --- |
| Xprite | 🆓 Gratuito e de código aberto | ✅ Camadas, tags e mapas de tiles | ✅ `.aseprite`, GIF, APNG |
| Pixelorama | 🆓 Gratuito e de código aberto | ⚠️ Converte tons de cinza para RGBA | ✅ `.aseprite`, GIF, folhas de sprites |
| Novaboard | 🆓 Gratuito | ✅ Compatível | ✅ MP4, GIF, atlas com JSON |
| Manabit | 🆓 Plano gratuito | ✅ Compatível | ✅ PNG, GIF, tiras de animação |

Para [salvar um projeto](https://manabit.app/docs/features/available-for-free/) no Manabit, é preciso fazer login. No Xprite, você pode salvar o arquivo no dispositivo sem criar uma conta.

## Exportar só o trecho em que o personagem anda

Um arquivo pode ter três tags, Parado, Andando e Pulando. Para mostrar só a caminhada, dá para deixar os outros dois movimentos no arquivo.

1. Abra o arquivo `.ase` ou `.aseprite` no [visualizador](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online).
2. Em **Intervalo da animação**, escolha Andando. Dê play e observe a passagem do último quadro para o primeiro.
3. Escolha **Exportar… → Exportar animação (.gif)**. Para uma imagem estática, pause e escolha **Exportar quadro atual (.png)**.

![Menu Arquivo de uma versão anterior do visualizador com as opções de GIF e PNG](images/viewer-file-menu-en.png)

Se você ocultar o fundo no visualizador, ele também sai da imagem exportada. **Editar este arquivo no Xprite** abre o arquivo original, com a camada de fundo.

## Salvar uma cópia para editar no Aseprite

O Xprite abre grupos de camadas, mapas de tiles e tags sem pedir cadastro. Se o pé sai do chão cedo demais, aumente de 80 para 120 ms a duração do quadro em que ele toca o chão. Os outros quadros mantêm a duração.

![Xprite com example.aseprite aberto: camadas e quadros na linha do tempo embaixo, com o pele de cebola ativado](images/editor-with-aseprite-en.png)

Escolha **Arquivo → Salvar como → Arquivos locais** e salve em `.aseprite`. Quem receber o arquivo poderá editar cada camada separadamente.

![A janela Salvar como, com Navegador e Arquivos locais lado a lado em Destino do salvamento](images/save-as-browser-or-files-en.png)

A opção **Navegador** mantém o projeto no aparelho. O Xprite pode restaurar automaticamente várias abas no mesmo navegador. Limpar os dados do site apaga os projetos e as cópias de recuperação. Salve um arquivo antes de trocar de computador.

O Xprite aceita até 32.768 pixels de cada lado, 4.096 quadros e 256 camadas. Para usar [scripts, extensões ou a linha de comando](https://www.aseprite.org/docs/) do Aseprite, abra o aplicativo de desktop.

## O que muda ao trocar de editor

O [Pixelorama](https://pixelorama.org/user_manual/installation) exporta `.aseprite` desde a [versão 1.2.2](https://github.com/Orama-Interactive/Pixelorama/releases/tag/v1.2.2). A [importação](https://pixelorama.org/user_manual/Import) ignora os recortes e converte tons de cinza para RGBA. Para acertar o ritmo da caminhada, dá para colocar a gravação dos passos em uma camada de áudio.

O [Novaboard](https://marcel0ll.itch.io/novaboard) abre ORA e GAL e exporta MP4. O [Manabit](https://manabit.app/docs/features/advanced-exports/) organiza os quadros em uma única imagem PNG.

O Xprite lê PSD e PSB no próprio aparelho. Para importar um vídeo MP4, MOV ou WebM que o navegador consiga decodificar, escolha o trecho, as dimensões e a taxa de quadros. Só as imagens entram na linha do tempo, sem o áudio.

Para testar a luz do lado oposto, gere um mapa de normais. Selecione a camada do desenho e a do mapa na prévia de iluminação e mova o ponteiro para mudar a posição da luz.

## Perguntas frequentes

### Existe uma versão web oficial do Aseprite?

Não. O Aseprite distribui aplicativos para Windows, macOS e Ubuntu.

### Existe diferença entre `.ase` e `.aseprite`?

São duas extensões do mesmo formato. O Xprite abre as duas.

### Os arquivos abertos no navegador são enviados a um servidor?

O visualizador do Xprite processa os arquivos no aparelho sem enviá-los. Projetos salvos em **Navegador** também ficam nesse aparelho.

---

Abra o [visualizador](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online) para [exportar um GIF](/tools/viewer/#export-gif) ou o [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online) para editar camadas. Veja também como [converter PSD para Aseprite](/pt-BR/compare/psd-to-aseprite/) e [editar no iPad](/pt-BR/compare/aseprite-on-ipad/).
