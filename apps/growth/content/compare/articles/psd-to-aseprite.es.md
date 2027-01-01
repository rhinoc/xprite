---
published: 2026-12-25
updated: 2027-01-01
---

# Cómo pasar un PSD a Aseprite sin combinar las capas

Aseprite de escritorio no abre PSD de forma nativa. Abre el `.psd` o `.psb` en [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite), guárdalo como `.aseprite` y sigue dibujando en Aseprite. Xprite es gratuito y de código abierto. El código del editor se distribuye bajo la licencia GPL-2.0-only y la conversión se hace en el navegador.

Si dibujas el personaje y el fondo en capas distintas y exportas un solo PNG, tendrás que recortar el personaje para moverlo. Si abres el PSD original en [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite), basta con mover su capa.

## Cuatro formas de llevar un dibujo a Aseprite

| | Xprite | aseprite-psd | Scripts de Lua | Exportación a PNG |
| --- | --- | --- | --- | --- |
| Precio | 🆓 Gratis y de código abierto | 🆓 Gratis y de código abierto | 🆓 Gratis y de código abierto | 🆓 Gratis |
| Preparación | ✅ Abrir en el navegador | ⚠️ Instalar la extensión | ⚠️ Instalar scripts | ✅ Exportar desde la aplicación de origen |
| Entrada | ✅ PSD y PSB | ✅ PSD y PSB | ⚠️ Algunos PSD de 8 bits | ⚠️ Convertir a PNG |
| Capas | ✅ Grupos anidados | ✅ Grupos | ⚠️ Grupos sencillos | ❌ Capas combinadas |
| Animación | ✅ Fotogramas y muestreo de vídeo | ✅ Fotograma a fotograma | ❌ Un fotograma | ⚠️ Secuencia de PNG |
| Exportar PSD | ❌ No | ✅ PSD y PSB | ⚠️ Otro script | ❌ No |

Si el archivo tiene que volver a Photoshop, la extensión [aseprite-psd](https://github.com/minerva-studio/aseprite-psd) convierte en ambos sentidos. Incluye una herramienta de línea de comandos para procesar lotes. El [script de Lua de Tin-01](https://github.com/Tin-01/aseprite-psd-scripts) sirve para volver a abrir los archivos RGB o RGBA de 8 bits que genera su script de exportación.

## Guardar un archivo .aseprite desde el navegador

1. Abre el PSD o PSB desde el menú **Archivo** de [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite).
2. Despliega los grupos en la línea de tiempo. Oculta y vuelve a mostrar la capa del personaje para revisar la sombra y el contorno. Si hay animación, comprueba la duración de cada fotograma.
3. Elige **Archivo → Guardar como → Gestor de archivos** y guarda el `.aseprite`. El [visor de Aseprite](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) permite revisar las capas y exportar PNG o GIF.

## Qué se puede seguir editando

Xprite conserva la jerarquía de grupos, la visibilidad, los bloqueos y los sectores. Puedes cambiar entre 19 modos de fusión, como Multiplicar y Trama. En otros 8 modos de Photoshop, como Subexposición lineal, Xprite calcula el color con las capas inferiores al importar. Aunque luego cambies el fondo, ese color se queda igual.

Las máscaras de píxeles, vectoriales y de recorte y los estilos compatibles quedan aplicados a los píxeles. Xprite procesa 15 tipos de capas de ajuste, entre ellas Curvas y Niveles. Omite los ajustes ocultos o incompatibles. Conserva el PSD para retocar textos, trazados o el ángulo de una sombra.

El lienzo admite hasta 32.768 píxeles por lado y 64 millones de píxeles en total. Los grupos cuentan para el límite de 256 capas. También hay límites de tamaño de archivo y de memoria al descodificarlo.

Xprite admite hasta 4.096 fotogramas de animación de Photoshop. De la línea de tiempo de vídeo extrae hasta 240 fotogramas a intervalos regulares dentro del área de trabajo.

## Preparar el archivo de origen

En Photoshop o Clip Studio Paint, guarda un PSD o PSB con las capas separadas. Para llevarte cada fotograma de una animación de Clip Studio Paint, exporta una secuencia numerada de PNG.

En Procreate, toca **Acciones → Compartir → PSD**, guarda el documento en Archivos y ábrelo desde Safari. También puedes [seguir dibujando en el iPad](/es/compare/aseprite-on-ipad/).

## Preguntas frecuentes

### ¿Aseprite abre archivos PSD directamente?

Por defecto, no. Convierte el archivo o instala [aseprite-psd](https://github.com/minerva-studio/aseprite-psd).

### ¿Cómo se importan las capas sin instalar complementos?

Abre el PSD en [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) y guárdalo como `.aseprite`.

### ¿Se conservan grupos, máscaras, estilos y animaciones?

Los grupos y fotogramas siguen siendo editables. Los píxeles incorporan el efecto de las máscaras y los estilos compatibles.

### ¿Se puede exportar a PSD desde Aseprite o Xprite?

Xprite solo importa PSD y PSB. Para exportar, usa aseprite-psd en Aseprite de escritorio.

### ¿Por qué Aseprite no abre el `.ase` de Photoshop?

Adobe Swatch Exchange guarda muestras de color con la extensión `.ase`. Aseprite usa esa misma extensión para proyectos.

### ¿Se sube el PSD a un servidor al convertirlo?

No. El navegador lee el original y crea el nuevo archivo en el dispositivo.

---

[Abrir un PSD en Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) · [Visor de Aseprite](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) · [Editores en línea](/es/compare/aseprite-online/) · [Proyectos de Aseprite](/es/features/aseprite-projects/)
