---
published: 2026-12-25
updated: 2026-12-25
---

# PSD a Aseprite: abrir e importar archivos PSD gratis online

Aseprite de escritorio no abre ni importa archivos `.psd` ni `.psb` de forma nativa: al arrastrar un archivo de Photoshop suele mostrar error o no reconocerlo. Para llevar capas desde Photoshop, Procreate o Clip Studio Paint a Aseprite sin instalar plugins ni exportar PNG capa por capa, ábrelo gratis en [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite). Xprite decodifica PSD y PSB en tu navegador sin subir archivos, conserva capas, grupos, máscaras, estilos y animaciones por cuadros, y guarda directo en `.aseprite` para seguir en Aseprite de escritorio.

Elige la vía según tu flujo de trabajo:

- **Convertir PSD/PSB a `.aseprite` online sin plugins:** abre [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) gratis en tu navegador — sin instalar, sin cuenta y sin subir archivos.
- **Seguir en Aseprite de escritorio o exportar `.aseprite` de vuelta a `.psd`:** instala la extensión libre [aseprite-psd](https://github.com/minerva-studio/aseprite-psd), o usa una herramienta con exportación a PSD como Novaboard o Resprite.
- **Traer una referencia plana o unos cuadros sin capas:** exporta PNG o una secuencia numerada de PNG desde tu app original y arrástralos a Aseprite.

## ¿Aseprite abre PSD? 4 métodos de importación comparados

|                             | Xprite                      | aseprite-psd                  | Scripts Lua                  | Exportar PNG             |
| --------------------------- | --------------------------- | ----------------------------- | ---------------------------- | ------------------------ |
| Precio                      | 🆓 Gratis                   | 🆓 Gratis, código abierto     | 🆓 Gratis, código abierto    | 🆓 Gratis                |
| Instalación                 | ✅ Funciona en navegador    | ⚠️ Requiere PC + extensión    | ⚠️ Copiar en carpeta scripts | ✅ Sin plugins           |
| Formatos                    | ✅ PSD y PSB                | ✅ PSD y PSB                  | ⚠️ Sobre todo PSD 8 bits     | ❌ Exportar PNG antes    |
| Capas y grupos              | ✅ Grupos y modos de fusión | ✅ Grupos y opacidad          | ⚠️ Capas y grupos básicos    | ❌ Se acoplan las capas  |
| Máscaras, estilos y ajustes | ✅ Se hornean visualmente   | ⚠️ Se pierden efectos de PS   | ❌ Suelen omitirse           | ⚠️ Acoplar a mano        |
| Línea de tiempo             | ✅ Cuadros y vídeo de PS    | ✅ Animación por cuadros PS   | ❌ Casi siempre 1 cuadro     | ⚠️ Exportar secuencia    |
| Guardar como `.aseprite`    | ✅ Guardar como directo     | ✅ Guardar en Aseprite        | ✅ Guardar en Aseprite       | ✅ Tras importar         |
| Exportar de vuelta a `.psd` | ❌ Aún no disponible        | ✅ Exporta PSD y PSB          | ⚠️ Requiere script aparte    | ❌ No                    |

En Aseprite de escritorio, la extensión `aseprite-psd` se usa desde **File → Import → Import PSD/PSB…** y **File → Export → Export PSD/PSB…**, no abriendo el archivo con doble clic. Los scripts Lua como `import from psd.lua` se colocan en **File → Scripts → Open Scripts Folder** y suelen admitir solo capas básicas RGB/RGBA de 8 bits.

## Convertir PSD a .aseprite online sin plugins (3 pasos)

No necesitas Photoshop ni extensiones de Aseprite para convertir un PSD por capas en `.aseprite`:

1. Abre el [editor Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite), elige **Archivo → Abrir…** o arrastra tu `.psd` o `.psb` a la ventana. Todo se decodifica localmente en el navegador, sin subir archivos.
2. Revisa capas y línea de tiempo. Xprite conserva grupos anidados, visibilidad, bloqueos, sectores y 19 modos de fusión estándar. Las máscaras de píxeles, máscaras vectoriales, máscaras de recorte, 15 capas de ajuste habituales, estilos de capa (sombra, trazo, resplandor, bisel, superposiciones) y los 8 modos extra de Photoshop se hornean en píxeles respetando el aspecto. Las animaciones por cuadros y líneas de tiempo de vídeo pasan a fotogramas editables.
3. Sigue editando en Xprite o elige **Archivo → Guardar como → Administrador de archivos** para guardar un `.aseprite` estándar y abrirlo en Aseprite de escritorio.

Ten en cuenta dos límites prácticos:

- **Las funciones no destructivas se rasterizan:** máscaras, recorte, estilos de capa, capas de ajuste, formas vectoriales y texto pasan a capas de píxeles normales, sin parámetros editables de Photoshop.
- **Límites de tamaño, capas y fotogramas:** no se abren archivos de más de 32.768 píxeles por lado, ni con más de 256 capas o 4.096 fotogramas. Las líneas de tiempo de vídeo se muestrean hasta 240 fotogramas.

Una vez guardado el `.aseprite`, también puedes revisar capas o exportar PNG y GIF al instante con el [Visor de Aseprite](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite).

## Importar capas de Photoshop, Procreate y Clip Studio Paint en Aseprite

Muchos artistas bocetan en otra app y usan `.psd` como puente hacia Aseprite:

- **Photoshop:** guarda como `.psd` o `.psb` y arrástralo en Xprite para obtener `.aseprite` por capas, evitando el flujo manual de **Archivo → Exportar → Capas a archivos** en PNG. Si vas a limpiar pixel art, reduce el lienzo al tamaño final antes de importar.
- **Procreate (iPad):** toca **Acciones → Compartir → PSD**, guarda el archivo en Archivos del iPad y ábrelo en Xprite desde Safari. Para editar `.aseprite` en tableta, consulta [Aseprite en iPad](/compare/aseprite-on-ipad/).
- **Clip Studio Paint:** usa **Archivo → Guardar como** en `.psd` o `.psb` para mantener capas y carpetas. Como CSP no guarda su línea de tiempo en el formato de animación por cuadros de Photoshop dentro del PSD, exporta las animaciones cuadro a cuadro como secuencia PNG.

## Cuándo convienen aseprite-psd, Novaboard o Resprite

Xprite cubre por ahora solo la dirección **PSD/PSB → `.aseprite`**. En estos casos encaja mejor otra herramienta:

- **Exportar `.aseprite` a `.psd`:** Xprite aún no exporta `.psd`. Si entregas capas desde Aseprite a Photoshop, Live2D o Spine, instala la extensión libre [aseprite-psd](https://github.com/minerva-studio/aseprite-psd) (importación y exportación PSD/PSB); en el navegador tienes [Novaboard](https://marcel0ll.itch.io/novaboard), y en apps nativas, Resprite.
- **Conversión por lotes y automatización:** para decenas de PSD, la herramienta CLI de `aseprite-psd` junto con scripts de Aseprite es mucho más rápida.
- **Texto editable y ajustes en vivo:** mientras el diseño o la tipografía sigan cambiando, termina primero en Photoshop, Photopea o Clip Studio Paint antes de pasar al editor de pixel art.

## Preguntas frecuentes

### ¿Aseprite puede abrir archivos PSD de forma nativa?

No. Aseprite de escritorio lee `.ase`, `.aseprite`, PNG, GIF y formatos similares, pero no incluye lector interno de `.psd`. Para importar PSD con capas, conviértelo a `.aseprite` en un editor web como Xprite o instala la extensión `aseprite-psd`.

### ¿Cómo importo capas PSD en Aseprite sin plugins?

Abre [Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) en tu navegador, arrastra un `.psd` o `.psb` y guarda desde **Archivo → Guardar como → Administrador de archivos** en formato `.aseprite`. Aseprite de escritorio abrirá el archivo con todas las capas.

### ¿Se conservan grupos de capas, máscaras, estilos y animaciones?

Sí. Xprite mantiene grupos anidados, visibilidad, sectores, 19 modos de fusión estándar y líneas de tiempo de cuadros o vídeo de Photoshop. Las máscaras, recortes, 15 capas de ajuste y estilos habituales se hornean en capas de píxeles en lugar de descartarse.

### ¿Se puede exportar `.aseprite` a PSD en Aseprite o Xprite?

Xprite aún no exporta `.psd`: importa `.psd`/`.psb` y exporta `.aseprite`, PNG, GIF, APNG, WebP y hojas de sprites. Para exportar `.aseprite` como `.psd`, instala la extensión `aseprite-psd` en Aseprite de escritorio o usa Novaboard o Resprite.

### ¿Por qué los archivos `.ase` de Photoshop no abren en Aseprite (ni al revés)?

Comparten la extensión `.ase` por coincidencia. En Photoshop, `.ase` es una paleta de colores Adobe Swatch Exchange y no una imagen por capas; en Aseprite, `.ase` y `.aseprite` son proyectos completos. Guarda las capas de Photoshop como `.psd` o `.psb`.

### ¿Se suben los archivos PSD a un servidor al convertirlos online en Xprite?

No. Xprite decodifica el PSD y crea el `.aseprite` localmente en tu navegador; tu obra nunca sale de tu dispositivo.

---

¿Listo para convertir? [Abre PSD gratis en Xprite](/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite) o revisa tus `.aseprite` en el [Visor de Aseprite](/tools/viewer/?utm_source=compare&utm_medium=referral&utm_campaign=psd-to-aseprite). También puedes ver [Aseprite online](/compare/aseprite-online/) o [Editar proyectos de Aseprite](/features/aseprite-projects/).
