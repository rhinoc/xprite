---
published: 2026-10-10
updated: 2027-01-01
---

# Como editar arquivos do Aseprite no iPad

O [Aseprite](https://www.aseprite.org/faq/#what-do-i-get-when-i-buy-aseprite) não tem aplicativo oficial para iPad. Abra o Xprite no Safari, escolha **Arquivo → Abrir...** e selecione o arquivo `.ase` ou `.aseprite`. O Xprite é gratuito e de código aberto. Dá para usar sem instalar nada e sem criar conta.

Se o pé do personagem sai do chão cedo demais, aumente a duração daquele quadro em 50 milissegundos. O GIF mostra a diferença. Para ajustar a sombra em outra camada no computador, salve também uma cópia em `.aseprite`.

![Xprite com example.aseprite aberto: camadas e quadros na linha do tempo embaixo, com a pele de cebola ativada](images/editor-with-aseprite-en.png)

## O que cada aplicativo mantém

| Editor | Xprite | Pixquare | Resprite | Pixaki Pro |
| --- | --- | --- | --- | --- |
| Preço | 🆓 Gratuito e de código aberto | 💰 Compra única | 💰 Assinatura ou compra única | 💰 Pago |
| Ao abrir `.aseprite` | ✅ Camadas, tags e duração dos quadros | ✅ Pode manter o formato | ⚠️ Converte para `.resprite` | ✅ Camadas e quadros |
| Ao salvar em `.aseprite` | ✅ Salvar como | ✅ Exportação | ⚠️ Exporta uma cópia | ✅ Preserva camadas e células |
| Uso offline | ⚠️ Abra online na primeira vez | ✅ Projetos locais | ✅ Projetos locais | ✅ Projetos locais |
| Sincronização entre dispositivos | ⚠️ Salve o arquivo manualmente | ✅ iCloud | ⚠️ Exporte manualmente `.resprite` | ✅ iCloud |
| Toque duplo no Apple Pencil | ❌ | ✅ | ✅ | ✅ |
| Apertar o Apple Pencil Pro | ❌ | ✅ | ✅ | — |

No [Pixquare](https://docs.pixquare.art/pixquare-file/create-import), manter o formato original desativa o salvamento automático, o backup automático e a gravação em time-lapse. Para usar esses recursos, converta o arquivo para `.px` e [exporte](https://docs.pixquare.art/pixquare-file/exporting) em `.aseprite` no fim.

O [Resprite](https://resprite.fengeon.com/docs/files/aseprite) transforma as tags em clipes que não podem se sobrepor. A contagem de repetições se perde. Se dois movimentos compartilham um quadro, confira a passagem de um para o outro.

No [Pixaki Pro](https://pixaki.com/user-guide/export/), dá para manter o mesmo desenho por vários quadros. A 10 fps, três quadros duram 0,3 segundo. Também dá para exportar um vídeo QuickTime.

## Desenhar com o Apple Pencil e mover a tela com o dedo

No início, um dedo desenha. Depois do primeiro traço com o Apple Pencil, um dedo move a tela. Se quiser mover a tela desde o começo, mude a ação com um dedo em **Preferências → Toque**.

![A página Toque nas Preferências, com Ação com um dedo em Automático: desenhar com os dedos até usar uma caneta](images/touch-settings-en.png)

Ao traçar uma linha perto da borda de uma fileira, uma tremida pode deixar um ponto na fileira ao lado. Com a ferramenta lápis e **Pixel perfeito** ativo, a ponta precisa avançar cerca de um quarto de pixel além da borda para o traço mudar de fileira.

Sem caneta, escolha **Cursor touchpad com os dedos**. Deslize o dedo ao lado do desenho para mover a mira. Toque para pintar ali ou segure por cerca de 160 ms antes de arrastar para traçar uma linha.

- Segure a borracha na barra com um dedo e apague com a caneta. Solte o dedo para voltar à ferramenta anterior.
- Toque com dois dedos para desfazer ou com três para refazer. A resposta tátil dos [gestos](/pt-BR/help/#dedos-e-caneta) depende do aparelho e do navegador.
- Cada toque em uma seta da [barra de atalhos](/pt-BR/help/#barra-de-atalhos) move a seleção um pixel.

![A barra de atalhos na borda esquerda da janela, com botões de seta e um botão embaixo para mais ícones](images/shortcut-toolbar-en.png)

Pixquare, Resprite e Pixaki aceitam dois toques no corpo do Apple Pencil. Ao apertar o Apple Pencil Pro, você pode abrir a paleta no [Pixquare](https://docs.pixquare.art/interface-and-gestures/gestures-and-quick-actions) ou o menu radial no [Resprite](https://resprite.fengeon.com/docs/drawing/gesture). O Xprite não oferece esses dois gestos.

## Levar o projeto de volta ao computador

```article-diagram
{
  "kind": "flow",
  "label": "Um arquivo .aseprite entre computador e iPad",
  "steps": [
    {
      "label": "Importe o projeto",
      "detail": "Abra o Xprite no Safari e importe o arquivo .aseprite. Camadas e quadros vêm juntos."
    },
    {
      "label": "Edite camadas e quadros",
      "detail": "Continue desenhando no iPad ou ajuste a animação."
    },
    {
      "label": "Salve como .aseprite",
      "detail": "Arquivo → Salvar como → Arquivos locais salva o arquivo neste dispositivo."
    },
    {
      "label": "Copie de volta para o computador",
      "detail": "Abra no editor de sempre e continue trabalhando."
    }
  ]
}
```

Em **Salvar como**, escolha **Arquivos locais**. Se o Safari baixar o arquivo direto, procure na pasta Downloads. Confira as camadas e a animação no computador antes de substituir o original.

![A janela Salvar como, com Navegador e Arquivos locais lado a lado em Destino do salvamento](images/save-as-browser-or-files-en.png)

Com **Navegador**, o Xprite pode restaurar automaticamente várias abas de documentos no mesmo navegador do iPad. Limpar os dados do site apaga os projetos locais e as [cópias de recuperação](/pt-BR/help/#salvar-e-recuperar).

Para usar um esboço do Procreate, exporte em PSD e [converta para Aseprite](/pt-BR/compare/psd-to-aseprite/). Para [usar offline](/pt-BR/help/#adicionar-à-área-de-trabalho-e-usar-offline), adicione o Xprite à tela de início e abra uma vez com conexão.

## Perguntas frequentes

### Existe versão do Aseprite para iPad?

Não há versão oficial. O [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad) abre arquivos `.aseprite` no Safari.

### Dá para usar o Xprite sem um arquivo `.aseprite`?

Sim. Crie uma tela e adicione quadros à linha do tempo para animar o desenho.

### Tocar com dois dedos é o mesmo que o toque duplo do Apple Pencil?

São gestos diferentes. Dois dedos tocam a tela ao mesmo tempo para desfazer. O toque duplo é feito com um dedo no corpo da caneta.

---

[Pré-visualize o projeto](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad) ou [edite no Safari](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad). Veja como [exportar um GIF](/tools/viewer/#export-gif) ou [editar arquivos do Aseprite no navegador](/pt-BR/compare/aseprite-online/).
