---
published: 2026-10-10
updated: 2027-01-01
---

# Alternativas a Piskel para seguir editando tus animaciones

Si tienes un archivo `.piskel`, [Pixelorama](https://pixelorama.org/user_manual/Import) lo abre directamente. Para dibujar en el móvil o en el iPad, exporta un GIF o una hoja de sprites PNG desde [Piskel](https://www.piskelapp.com/) y ábrelo en [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives). Xprite no lee archivos `.piskel`.

Piskel, Xprite y Pixelorama son gratuitos y de código abierto.

| Editor | Precio | Abre `.piskel` | Lee y escribe `.aseprite` | Animación |
| --- | --- | --- | --- | --- |
| Piskel | 🆓 Gratuito y de código abierto | ✅ Formato propio | ❌ No | ✅ Control de velocidad |
| Xprite | 🆓 Gratuito y de código abierto | ❌ Primero exporta imágenes | ✅ Sí | ✅ Duración por cuadro |
| Pixelorama | 🆓 Gratuito y de código abierto | ✅ Importación directa | ✅ Sí | ✅ Capas de audio |

El código de Piskel usa la licencia Apache-2.0. El del editor Xprite usa GPL-2.0-only.

## Cuándo seguir con Piskel

Un ciclo de ocho cuadros a 10 fps dura 0,8 segundos. Baja el control de velocidad de Piskel a 8 fps y durará un segundo. Puedes ver el cambio en la vista previa mientras dibujas.

Si solo quieres alargar el instante en que el pie toca el suelo, cambia la duración de ese cuadro en Xprite. Con las etiquetas puedes reproducir por separado el paseo y la pausa del personaje.

[Piskel for Kids](https://www.piskelapp.com/faq) funciona sin anuncios ni funciones sociales. Las [aplicaciones de escritorio](https://www.piskelapp.com/download) no tienen un calendario de actualizaciones. Piskel recomienda la versión web para recibir las últimas correcciones.

## Qué se conserva al pasar de Piskel a Xprite

Descarga una copia del archivo `.piskel` antes de exportar. Elige el formato según lo que quieras conservar.

- **El ritmo de la animación.** Exporta un GIF. En Xprite, elige **Archivo → Abrir...** para ver los cuadros en la línea de tiempo.
- **Una sombra semitransparente.** Exporta una hoja de sprites PNG. En **Archivo → Importar hoja de sprites**, marca los límites de un cuadro. Ocho cuadros de 16 × 16 en una fila ocupan 128 × 16 píxeles. El PNG no guarda los tiempos, así que tendrás que ajustarlos después.
- **Capas separadas.** Marca **Split by layers** al exportar el ZIP y reconstruye las capas en Xprite. Un GIF o una sola hoja combinarían el personaje y su sombra.

Para usar los cuadros en un juego, el [conversor de GIF a hoja de sprites](/es/tools/gif-to-sprite-sheet/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives) genera un PNG y un archivo JSON con las posiciones y duraciones de los cuadros.

## Corregir un píxel en el móvil

En Xprite, elige **Cursor táctil con los dedos**. Mueve el dedo junto al dibujo para apuntar y toca para pintar en la cruz. Mantén pulsada la goma mientras borras. Al soltarla, vuelves a la herramienta anterior.

Xprite abre PSD y PSB en tu dispositivo. Para estudiar un movimiento, importa un fragmento de vídeo que el navegador pueda decodificar y avanza cuadro a cuadro. Para cambiar la dirección de la luz, genera un mapa de normales y mueve la luz en la vista previa.

[Pixelorama](https://pixelorama.org/user_manual/installation) guarda los proyectos en `.pxo` y exporta `.aseprite` desde la [versión 1.2.2](https://github.com/Orama-Interactive/Pixelorama/releases/tag/v1.2.2). Si quieres publicar tus dibujos en una galería, [Pixilart](https://www.pixilart.com/features) permite dibujar con papel cebolla y compartir la animación en el mismo sitio.

## Preguntas frecuentes

### ¿Piskel puede abrir archivos `.aseprite`?

No. Exporta un GIF o un PNG desde Aseprite antes de abrirlo en Piskel.

### ¿Qué herramienta se parece más a Piskel?

Para seguir editando archivos `.piskel`, Pixelorama es la opción más cercana. Puedes abrir el proyecto sin convertirlo en imágenes.

### ¿Puede Xprite abrir archivos `.piskel`?

No. Exporta un GIF o una hoja de sprites PNG desde Piskel.

---

[Abre la animación en Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=piskel-alternatives) o consulta cómo [editar archivos de Aseprite en el navegador](/es/compare/aseprite-online/).
