---
published: 2026-10-10
updated: 2027-01-01
---

# Cómo editar archivos de Aseprite en el navegador

[Aseprite](https://www.aseprite.org/faq/#what-do-i-get-when-i-buy-aseprite) no tiene versión web oficial. [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online) y Pixelorama son gratuitos y de código abierto. Ambos permiten abrir, editar y exportar archivos `.aseprite`. Para ver la animación o sacar una imagen, arrastra el archivo al [visor de Xprite](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online).

| Editor | Precio | Al abrir `.aseprite` | Ejemplos de exportación |
| --- | --- | --- | --- |
| Xprite | 🆓 Gratuito y de código abierto | ✅ Capas, etiquetas y mapas de teselas | ✅ `.aseprite`, GIF, APNG |
| Pixelorama | 🆓 Gratuito y de código abierto | ⚠️ Convierte la escala de grises a RGBA | ✅ `.aseprite`, GIF, hojas de sprites |
| Novaboard | 🆓 Gratuito | ✅ Compatible | ✅ MP4, GIF, atlas con JSON |
| Manabit | 🆓 Plan gratuito | ✅ Compatible | ✅ PNG, GIF, tiras de animación |

Para [guardar un proyecto](https://manabit.app/docs/features/available-for-free/) en Manabit hay que iniciar sesión. En Xprite puedes guardar el archivo en el dispositivo sin crear una cuenta.

## Exportar solo el paseo del personaje

Si el archivo tiene tres etiquetas, Reposo, Caminar y Saltar, puedes enviar el paseo sin borrar los otros dos movimientos.

1. Abre el archivo `.ase` o `.aseprite` en el [visor](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online).
2. En **Rango de animación**, selecciona Caminar. Reproduce el bucle y fíjate en el paso del último cuadro al primero.
3. Elige **Exportar… → Exportar animación (.gif)**. Para una imagen fija, pausa y elige **Exportar cuadro actual (.png)**.

![Menú Archivo de una versión anterior del visor con las opciones de GIF y PNG](images/viewer-file-menu-en.png)

Si ocultas el fondo en el visor, también desaparece de la imagen exportada. **Editar este archivo en Xprite** abre el archivo original, que conserva la capa de fondo.

## Guardar una copia editable en Aseprite

Xprite abre grupos de capas, mapas de teselas y etiquetas sin pedir una cuenta. Si el personaje levanta el pie demasiado pronto, alarga de 80 a 120 ms el cuadro en que toca el suelo. Los demás mantienen su duración.

![Xprite con example.aseprite abierto: capas y cuadros en la línea de tiempo de abajo, con el papel cebolla activado](images/editor-with-aseprite-en.png)

Elige **Archivo → Guardar como → Gestor de archivos** y guarda una copia en `.aseprite`. Quien reciba ese archivo podrá retocar las capas por separado.

![El diálogo Guardar como, con Navegador y Gestor de archivos uno al lado del otro en Destino de guardado](images/save-as-browser-or-files-en.png)

La opción **Navegador** guarda el proyecto en ese dispositivo. Xprite puede restaurar varias pestañas de documentos en el mismo navegador. Borrar los datos del sitio elimina los proyectos y las copias de recuperación. Guarda un archivo antes de cambiar de equipo.

Xprite admite hasta 32.768 píxeles por lado, 4.096 cuadros y 256 capas. Para usar los [scripts, extensiones o la línea de comandos](https://www.aseprite.org/docs/) de Aseprite necesitas la aplicación de escritorio.

## Qué cambia al pasar de un editor a otro

[Pixelorama](https://pixelorama.org/user_manual/installation) exporta `.aseprite` desde la [versión 1.2.2](https://github.com/Orama-Interactive/Pixelorama/releases/tag/v1.2.2). Al [importar](https://pixelorama.org/user_manual/Import) omite los recortes y convierte la escala de grises a RGBA. Para sincronizar los pasos con una grabación, puedes añadir una capa de audio.

[Novaboard](https://marcel0ll.itch.io/novaboard) abre ORA y GAL y exporta MP4. [Manabit](https://manabit.app/docs/features/advanced-exports/) permite distribuir los cuadros en una sola imagen PNG.

Xprite lee PSD y PSB en tu dispositivo. Si el navegador puede decodificar un vídeo MP4, MOV o WebM, elige un fragmento, el tamaño y los cuadros por segundo. Se importan las imágenes sin sonido.

Para ver al personaje iluminado desde el otro lado, genera un mapa de normales. Selecciona la capa del dibujo y la del mapa en la vista previa de iluminación y mueve el puntero para desplazar la luz.

## Preguntas frecuentes

### ¿Hay una versión web oficial de Aseprite?

No. Aseprite distribuye aplicaciones para Windows, macOS y Ubuntu.

### ¿Hay diferencia entre `.ase` y `.aseprite`?

Son dos extensiones del mismo formato. Xprite abre ambas.

### ¿Se suben los archivos al abrirlos en el navegador?

El visor de Xprite procesa los archivos en el dispositivo sin subirlos. Los proyectos guardados en **Navegador** también se quedan en ese dispositivo.

---

Abre el [visor](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online) para [exportar un GIF](/tools/viewer/#export-gif) o [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-online) para editar capas. También puedes [convertir un PSD a Aseprite](/es/compare/psd-to-aseprite/) o [editar en el iPad](/es/compare/aseprite-on-ipad/).
