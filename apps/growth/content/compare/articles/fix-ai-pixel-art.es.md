---
published: 2026-10-23
updated: 2027-01-01
---

# Cómo corregir la cuadrícula del pixel art generado con IA

Amplía el ojo de un personaje. La pupila ocupa un cuadrado de 8 × 8 píxeles, la celda contigua mide 7 píxeles de ancho y la siguiente, 9. Al reducir la imagen a una octava parte, la línea del párpado puede quedar cortada.

Si aún se distinguen filas de bloques, [Corregir pixel art de IA](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) localiza las celdas y convierte cada una en un píxel. Para una foto o ilustración, elige el tamaño final en [Imagen a pixel art](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art). Ambas herramientas funcionan en el navegador y forman parte de Xprite, un editor gratuito y de código abierto.

## Por qué desaparecen las líneas finas al reducir

Al ampliar un sprite de 32 × 32 a 256 × 256 con el método del vecino más próximo, cada píxel se convierte en un cuadrado de 8 × 8. Es fácil volver al tamaño original porque todos los puntos de cada cuadrado tienen el mismo color.

Si recortas algunas columnas del borde o cambia el ancho de los bloques, una muestra tomada a intervalos fijos puede caer en el fondo junto al trazo. La [recuperación de la cuadrícula](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) calcula primero la separación y el punto de partida de las celdas. Luego elige el color de cada una.

## Cómo medir las celdas en el original

1. Abre un PNG, JPEG o WebP en [Corregir pixel art de IA](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art). Selecciona **Reparar pixel art**, deja activada **Cuadrícula automática** y compara los ojos y las puntas del pelo con el original.
2. Si la cuadrícula se desvía, mide varias celdas seguidas. Cinco celdas en 40 píxeles dan 8 píxeles de ancho por celda. Repite la medición en vertical. Desactiva **Cuadrícula automática** y rellena **Ancho de celda** y **Alto de celda**.
3. Cuando el contorno quede continuo, prueba **Limitar colores** o elige una paleta. Desactiva **Mantener dimensiones originales** para exportar un PNG con un píxel por celda.
4. Pulsa **Editar más** para abrir el [editor de Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art). Usa **Editar → Efectos → Limpiar píxeles...** para eliminar puntos sueltos. Comprueba que los pequeños reflejos de los ojos sigan ahí.

## Si la imagen no tiene cuadrícula

El [conversor de imágenes](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) ofrece PixelOE y Kuwahara 2-Means. En dispositivos con WebGPU, **Redibujo IA (Local)** ejecuta el modelo XPixel-v5 en el dispositivo. El redibujo puede cambiar las facciones o la silueta.

## Preguntas frecuentes

### ¿La corrección utiliza IA generativa?

La [recuperación de la cuadrícula](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) toma los colores del original. El redibujo con IA se activa en el conversor de imágenes.

### ¿Se puede corregir cualquier imagen generada con IA?

No. Si las celdas de un ojo miden el doble que las del otro, tendrás que retocar algunas líneas a mano.

### ¿En qué se diferencia de reducir con el vecino más próximo?

El vecino más próximo elige puntos según el tamaño de salida. La recuperación localiza primero las celdas del original.

### ¿Se sube la imagen a un servidor?

No. El navegador procesa el archivo en el dispositivo.

### ¿Se puede abrir el resultado en Aseprite?

Sí. Abre el PNG o guarda un proyecto `.aseprite` desde [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art).

### ¿Qué herramienta convierte fotos en pixel art?

En [Imagen a pixel art](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) puedes elegir el tamaño y la paleta para una foto o ilustración.

---

[Corregir pixel art de IA](/tools/fix-ai-pixel-art/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [Abrir el editor](/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [Imagen a pixel art](/tools/pixelate/?utm_source=compare&utm_medium=referral&utm_campaign=fix-ai-pixel-art) · [Qué es Xprite](/about/)
