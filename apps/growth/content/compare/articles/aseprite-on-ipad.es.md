---
published: 2026-10-10
updated: 2027-01-01
---

# Cómo editar archivos de Aseprite en el iPad

[Aseprite](https://www.aseprite.org/faq/#what-do-i-get-when-i-buy-aseprite) no tiene una aplicación oficial para iPad. Abre [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad) en Safari y elige **Archivo → Abrir...** para seleccionar el archivo `.ase` o `.aseprite`. Xprite es gratuito y de código abierto. No hace falta instalarlo ni crear una cuenta.

Si alargas 50 milisegundos el cuadro en que el pie toca el suelo, el cambio se verá en el GIF. Para retocar después la sombra en su propia capa, guarda también una copia en `.aseprite`.

![Xprite con example.aseprite abierto: capas y cuadros en la línea de tiempo de abajo, con el papel cebolla activado](images/editor-with-aseprite-en.png)

## Qué conserva cada aplicación

| Editor | Xprite | Pixquare | Resprite | Pixaki Pro |
| --- | --- | --- | --- | --- |
| Precio | 🆓 Gratuito y de código abierto | 💰 Pago único | 💰 Suscripción o pago único | 💰 De pago |
| Al abrir `.aseprite` | ✅ Capas, etiquetas y tiempos | ✅ Permite mantener el formato | ⚠️ Convierte a `.resprite` | ✅ Capas y cuadros |
| Al guardar en `.aseprite` | ✅ Guardar como | ✅ Exportación | ⚠️ Exporta una copia | ✅ Conserva capas y celdas |
| Uso sin conexión | ⚠️ Primera apertura con conexión | ✅ Proyectos locales | ✅ Proyectos locales | ✅ Proyectos locales |
| Sincronización entre dispositivos | ⚠️ Guardado manual del archivo | ✅ iCloud | ⚠️ Exportación manual `.resprite` | ✅ iCloud |
| Doble toque en el Apple Pencil | ❌ | ✅ | ✅ | ✅ |
| Apretar el Apple Pencil Pro | ❌ | ✅ | ✅ | — |

En [Pixquare](https://docs.pixquare.art/pixquare-file/create-import), mantener el formato original desactiva el guardado automático, las copias automáticas y la grabación a cámara rápida. Para usarlos, convierte el proyecto a `.px` y [expórtalo](https://docs.pixquare.art/pixquare-file/exporting) como `.aseprite` al terminar.

[Resprite](https://resprite.fengeon.com/docs/files/aseprite) convierte las etiquetas en clips que no pueden solaparse y descarta el número de repeticiones. Si dos movimientos comparten un cuadro, revisa dónde acaba uno y empieza el otro.

[Pixaki Pro](https://pixaki.com/user-guide/export/) permite mantener un dibujo durante varios cuadros. A 10 fps, tres cuadros duran 0,3 segundos. También puede exportar una película QuickTime.

## Dibujar con el Apple Pencil y mover el lienzo con un dedo

Al principio puedes dibujar con un dedo. En cuanto dibujas con el Apple Pencil, el dedo pasa a mover el lienzo. Para moverlo desde el principio, cambia la acción con un dedo en **Preferencias → Táctil**.

![La página Táctil de Preferencias, con Acción con un dedo en Automático: dibujar con los dedos hasta usar un lápiz óptico](images/touch-settings-en.png)

Al trazar una línea junto al borde de una fila, un temblor puede dejar un punto en la fila de al lado. Activa **Píxel perfecto** con la herramienta lápiz. La punta tendrá que avanzar un cuarto de píxel más allá del borde para que el trazo cambie de fila.

Sin lápiz, elige **Cursor táctil con los dedos**. Desliza el dedo a un lado del dibujo para apuntar y toca para pintar donde está la cruz. Para trazar una línea, mantén el dedo quieto unos 160 ms antes de deslizarlo.

- Mantén pulsada la goma en la barra mientras borras con el lápiz. Al soltarla vuelves a la herramienta anterior.
- Toca con dos dedos para deshacer y con tres para rehacer. La respuesta háptica de los [gestos](/es/help/#dedos-y-lápiz) depende del dispositivo y del navegador.
- Cada toque en una flecha de la [barra de accesos rápidos](/es/help/#barra-de-accesos-rápidos) mueve la selección un píxel.

![La barra de accesos rápidos en el borde izquierdo de la ventana, con botones de flecha y un botón abajo para más iconos](images/shortcut-toolbar-en.png)

Pixquare, Resprite y Pixaki admiten el doble toque en el cuerpo del Apple Pencil. Al apretar el Apple Pencil Pro puedes abrir la paleta en [Pixquare](https://docs.pixquare.art/interface-and-gestures/gestures-and-quick-actions) o el menú radial en [Resprite](https://resprite.fengeon.com/docs/drawing/gesture). Xprite no ofrece esos dos gestos.

## Llevar el proyecto de vuelta al ordenador

```article-diagram
{
  "kind": "flow",
  "label": "Un archivo .aseprite entre una computadora y un iPad",
  "steps": [
    {
      "label": "Importa el proyecto",
      "detail": "Abre Xprite en Safari e importa el archivo .aseprite. Las capas y los cuadros llegan juntos."
    },
    {
      "label": "Edita capas y cuadros",
      "detail": "Sigue dibujando en el iPad o ajusta la animación."
    },
    {
      "label": "Guarda como .aseprite",
      "detail": "Archivo → Guardar como → Gestor de archivos guarda el archivo en este dispositivo."
    },
    {
      "label": "Cópialo de vuelta a la computadora",
      "detail": "Ábrelo en tu editor de siempre y sigue trabajando."
    }
  ]
}
```

En **Guardar como**, elige **Gestor de archivos**. Si Safari descarga el archivo directamente, búscalo en Descargas. Comprueba las capas y la animación antes de sustituir el original.

![El diálogo Guardar como, con Navegador y Gestor de archivos uno al lado del otro en Destino de guardado](images/save-as-browser-or-files-en.png)

Con **Navegador**, Xprite puede restaurar varias pestañas guardadas en el mismo navegador del iPad. Borrar los datos del sitio elimina los proyectos locales y sus [copias de recuperación](/es/help/#guardar-y-recuperar).

Si el boceto viene de Procreate, expórtalo como PSD y [conviértelo a Aseprite](/es/compare/psd-to-aseprite/). Para [trabajar sin conexión](/es/help/#añadir-al-escritorio-y-usar-sin-conexión), añade Xprite a la pantalla de inicio y ábrelo una vez con conexión.

## Preguntas frecuentes

### ¿Hay una versión de Aseprite para iPad?

No hay versión oficial. Puedes editar `.aseprite` en Safari con [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad).

### ¿Se puede usar Xprite sin un archivo `.aseprite`?

Sí. Crea un lienzo y añade cuadros a la línea de tiempo para animarlo.

### ¿Tocar con dos dedos es lo mismo que el doble toque del Apple Pencil?

Son gestos distintos. Dos dedos tocan la pantalla a la vez para deshacer. El doble toque se hace con un dedo sobre el cuerpo del lápiz.

---

[Previsualiza el proyecto](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad) o [edítalo en Safari](/?utm_source=compare&utm_medium=referral&utm_campaign=aseprite-on-ipad). Consulta cómo [exportar un GIF](/tools/viewer/#export-gif) o [editar archivos de Aseprite en el navegador](/es/compare/aseprite-online/).
