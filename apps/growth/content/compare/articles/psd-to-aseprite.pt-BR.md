---
published: 2026-12-25
updated: 2026-12-25
---

# PSD para Aseprite: abrir e importar PSD grátis online

O Aseprite para desktop não abre nem importa arquivos `.psd` ou `.psb` nativamente — arrastar um arquivo do Photoshop para o Aseprite costuma dar erro ou não ser reconhecido. Para levar camadas do Photoshop, Procreate ou Clip Studio Paint para o Aseprite sem instalar plugins nem exportar PNG camada por camada, abra o arquivo grátis no [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite). O Xprite decodifica PSD e PSB localmente no navegador, sem upload, preserva camadas, grupos, máscaras, estilos e animações de quadros e salva direto em `.aseprite` para continuar no Aseprite desktop.

Escolha o caminho mais adequado ao seu fluxo:

- **Converter PSD/PSB em `.aseprite` online sem plugins:** abra o [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) grátis no navegador — sem instalar, sem conta e sem enviar arquivos.
- **Ficar no Aseprite desktop ou exportar `.aseprite` de volta para `.psd`:** instale a extensão aberta [aseprite-psd](https://github.com/minerva-studio/aseprite-psd), ou use uma ferramenta que exporta PSD como Novaboard ou Resprite.
- **Importar referência achatada ou poucos quadros sem camadas:** exporte PNG ou sequência numerada de PNG no app original e arraste para o Aseprite.

## O Aseprite abre PSD? 4 métodos de importação comparados

|                              | Xprite                      | aseprite-psd                 | Scripts Lua                 | Exportar PNG             |
| ---------------------------- | --------------------------- | ---------------------------- | --------------------------- | ------------------------ |
| Preço                        | 🆓 Grátis                   | 🆓 Grátis, código aberto     | 🆓 Grátis, código aberto    | 🆓 Grátis                |
| Instalação                   | ✅ Roda no navegador        | ⚠️ Exige desktop + extensão  | ⚠️ Copiar na pasta scripts  | ✅ Sem plugins           |
| Formatos                     | ✅ PSD e PSB                | ✅ PSD e PSB                 | ⚠️ Maioria PSD 8-bit        | ❌ Converter para PNG    |
| Camadas e grupos             | ✅ Grupos e modos de mescla | ✅ Grupos e opacidade        | ⚠️ Camadas e grupos básicos | ❌ Camadas achatam       |
| Máscaras, estilos e ajustes  | ✅ Aplicados visualmente    | ⚠️ Recursos de PS se perdem  | ❌ Geralmente ignorados     | ⚠️ Achatar à mão         |
| Linha do tempo               | ✅ Quadros e vídeo do PS    | ✅ Animação de quadros do PS | ❌ Quase só 1 quadro        | ⚠️ Exportar sequência    |
| Salvar como `.aseprite`      | ✅ Salvar Como direto       | ✅ Salvar no Aseprite        | ✅ Salvar no Aseprite       | ✅ Após importar         |
| Exportar de volta para `.psd` | ❌ Ainda não suporta        | ✅ Exporta PSD e PSB         | ⚠️ Exige script extra       | ❌ Não                   |

No Aseprite desktop, a extensão `aseprite-psd` funciona pelos menus **File → Import → Import PSD/PSB…** e **File → Export → Export PSD/PSB…**, não por duplo clique nativo. Scripts Lua como `import from psd.lua` vão na pasta **File → Scripts → Open Scripts Folder** e costumam ler apenas camadas básicas RGB/RGBA de 8 bits.

## Converter PSD em .aseprite online sem plugins (3 passos)

Você não precisa do Photoshop nem de extensões do Aseprite para transformar um PSD em `.aseprite`:

1. Abra o [editor Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite), clique em **Arquivo → Abrir…** ou arraste seu `.psd` ou `.psb` para a janela. Tudo é decodificado localmente no navegador, sem upload.
2. Confira camadas e linha do tempo. O Xprite preserva grupos aninhados, visibilidade, bloqueios, fatias e 19 modos de mesclagem padrão. Máscaras de pixel, máscaras vetoriais, máscaras de corte, 15 camadas de ajuste comuns, estilos de camada (sombra, traçado, brilho, chanfro, sobreposições) e os 8 modos extras do Photoshop são aplicados nos pixels mantendo o visual. Animações de quadros e linhas do tempo de vídeo viram quadros editáveis.
3. Continue desenhando no Xprite ou escolha **Arquivo → Salvar como → Gerenciador de arquivos** para baixar um `.aseprite` padrão e abri-lo no Aseprite desktop.

Considere dois limites práticos:

- **Recursos não destrutivos são rasterizados:** máscaras, recorte, estilos de camada, camadas de ajuste, formas vetoriais e texto viram camadas de pixel comuns, sem manter parâmetros editáveis do Photoshop.
- **Limites de tela, camadas e quadros:** arquivos maiores que 32.768 pixels por lado, ou com mais de 256 camadas ou 4.096 quadros, não abrem. Linhas do tempo de vídeo são amostradas em até 240 quadros.

Depois de gerar o `.aseprite`, você também pode inspecionar camadas ou exportar PNG e GIF rápido no [Visualizador de Aseprite](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite).

## Importar camadas do Photoshop, Procreate e Clip Studio Paint no Aseprite

Muitos artistas rascunham em outros apps e usam `.psd` como ponte para o Aseprite:

- **Photoshop:** salve em `.psd` ou `.psb` e arraste no Xprite para gerar `.aseprite` em camadas, sem precisar do fluxo manual **Arquivo → Exportar → Camadas para arquivos** em PNG. Para pixel art limpo, reduza a tela para o tamanho final antes de importar.
- **Procreate (iPad):** toque em **Ações → Compartilhar → PSD**, salve no app Arquivos do iPad e abra no Xprite pelo Safari. Para seguir editando `.aseprite` no tablet, veja [Aseprite no iPad](/compare/aseprite-on-ipad/).
- **Clip Studio Paint:** use **Arquivo → Salvar como** em `.psd` ou `.psb` para preservar camadas e pastas. Como o CSP não grava sua linha do tempo no formato de quadros do Photoshop dentro do PSD, exporte animações quadro a quadro como sequência PNG.

## Quando aseprite-psd, Novaboard ou Resprite são melhores

O Xprite cobre atualmente apenas a direção **PSD/PSB → `.aseprite`**. Outras ferramentas atendem melhor nestes casos:

- **Exportar `.aseprite` para `.psd`:** o Xprite ainda não exporta `.psd`. Se você entrega camadas do Aseprite para Photoshop, Live2D ou Spine, instale a extensão aberta [aseprite-psd](https://github.com/minerva-studio/aseprite-psd) (importação e exportação PSD/PSB); no navegador veja o [Novaboard](https://marcel0ll.itch.io/novaboard), e em apps nativos, o Resprite.
- **Conversão em lote e automação:** para dezenas de arquivos PSD, a CLI incluída no `aseprite-psd` junto com scripts do Aseprite é muito mais rápida.
- **Texto editável e ajustes em tempo real:** enquanto layout ou tipografia estiverem mudando, finalize no Photoshop, Photopea ou Clip Studio Paint antes de ir para o editor de pixel art.

## Perguntas frequentes

### O Aseprite abre arquivos PSD nativamente?

Não. O Aseprite desktop lê `.ase`, `.aseprite`, PNG, GIF e formatos parecidos, sem leitor interno de `.psd`. Para importar PSD com camadas, converta para `.aseprite` em um editor web como o Xprite ou instale a extensão `aseprite-psd`.

### Como importar camadas de PSD no Aseprite sem plugins?

Abra o [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) no navegador, arraste seu `.psd` ou `.psb` e salve em **Arquivo → Salvar como → Gerenciador de arquivos** como `.aseprite`. O Aseprite desktop abre o arquivo mantendo as camadas.

### Grupos de camadas, máscaras, estilos e animações são preservados?

Sim. O Xprite mantém grupos aninhados, visibilidade, fatias, 19 modos de mesclagem padrão e linhas do tempo de quadros ou vídeo do Photoshop. Máscaras, recorte, 15 camadas de ajuste e estilos comuns são aplicados nos pixels em vez de descartados.

### Dá para exportar `.aseprite` para PSD no Aseprite ou no Xprite?

O Xprite ainda não exporta `.psd` — ele importa `.psd`/`.psb` e exporta `.aseprite`, PNG, GIF, APNG, WebP e sprite sheets. Para exportar `.aseprite` como `.psd`, instale a extensão `aseprite-psd` no Aseprite desktop ou use Novaboard ou Resprite.

### Por que arquivos `.ase` do Photoshop não abrem no Aseprite (nem o contrário)?

Eles compartilham a extensão `.ase` por coincidência. No Photoshop, `.ase` é uma paleta Adobe Swatch Exchange, não uma imagem em camadas; no Aseprite, `.ase` e `.aseprite` são projetos de sprite. Salve camadas do Photoshop como `.psd` ou `.psb`.

### Os arquivos PSD são enviados a um servidor na conversão online do Xprite?

Não. O Xprite decodifica o PSD e gera o `.aseprite` localmente no navegador; sua arte nunca sai do dispositivo.

---

Pronto para converter? [Abra PSD grátis no Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) ou confira `.aseprite` no [Visualizador de Aseprite](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite). Veja também [Aseprite online](/compare/aseprite-online/) e [Editar projetos do Aseprite](/features/aseprite-projects/).
