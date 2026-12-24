import { publicLanguage, PublicLanguage, type LocalizedText } from "../site/language.ts";

export const TOOL_FILE_PRIVACY = "Processed on your device. No cloud upload.";
export const TOOL_HEADING_ID = "tool-page-heading";

/** Data-only tool registry, shared by public discovery and the standalone tools app. */
export const VIEWER_TOOL = {
  path: "/tools/viewer/",
  name: "Xprite Aseprite Viewer",
  label: "Aseprite Viewer",
  startTitle: "Inspect an Aseprite file",
  title: "Aseprite File Viewer Online — Open .aseprite / .ase | Xprite",
  headline: "Aseprite Viewer",
  summary: "Preview Aseprite projects and export PNG frames or GIF animations.",
  privacy: TOOL_FILE_PRIVACY,
  description:
    "Aseprite file viewer online: open .aseprite/.ase in the browser. Preview layers and frames, export PNG or GIF. No install; files stay on device. Edit in Xprite.",
  accept: ".ase,.aseprite",
  fileLabel: "Choose an Aseprite file",
  openLabel: "Open file",
  dropLabel: "Drop an .ase or .aseprite file",
} as const;

export const GIF_SHEET_TOOL = {
  path: "/tools/gif-to-sprite-sheet/",
  name: "Xprite GIF to Sprite Sheet",
  label: "GIF to Sprite Sheet",
  startTitle: "Turn a GIF into a sprite sheet",
  title: "GIF to Sprite Sheet Converter: Free, No Upload | Xprite",
  headline: "GIF to Sprite Sheet",
  summary: "Convert GIF animations into PNG sprite sheets with JSON frame data.",
  privacy: TOOL_FILE_PRIVACY,
  description:
    "Convert a GIF to a PNG sprite sheet free in your browser. Set rows, columns and spacing; get JSON frame data for game engines. Files stay on your device.",
  accept: ".gif,image/gif",
  fileLabel: "Choose a GIF file",
  openLabel: "Open GIF",
  dropLabel: "Drop a GIF file",
} as const;

export const ANIMAL_CROSSING_TOOL = {
  path: "/tools/animal-crossing-qr/",
  name: "Xprite Animal Crossing Design Converter",
  label: "Animal Crossing Design Converter",
  startTitle: "Make a design for your island",
  title: "Animal Crossing QR Code Converter: PNG & Aseprite | Xprite",
  headline: "Animal Crossing Design Converter",
  summary:
    "Convert PNG images and Aseprite tilemaps into island designs, or open an existing design QR code and export it unchanged.",
  privacy: TOOL_FILE_PRIVACY,
  description:
    "Create Animal Crossing design QR codes from PNG images and Aseprite tilemaps, or read design QR images and export their data. Files stay on your device.",
  accept: ".ase,.aseprite,.acnl,.png,.jpg,.jpeg,image/png,image/jpeg",
  fileLabel: "Choose artwork or an Animal Crossing QR image",
  openLabel: "Open file",
  dropLabel: "Drop artwork, a QR image or an .acnl file",
} as const;

export const PIXELATE_TOOL = {
  path: "/tools/pixelate/",
  name: "Xprite Pixel Art Converter",
  label: "Image to Pixel Art",
  startTitle: "Turn an image into pixel art",
  title: "Image to Pixel Art Converter: Free, No Upload | Xprite",
  headline: "Image to pixel art",
  summary: "Convert images to pixel art or recover enlarged pixel grids, with local previews.",
  privacy: TOOL_FILE_PRIVACY,
  description:
    "Free image to pixel art converter—no upload. Pick size, colors and palette, then Edit more in Xprite or download PNG.",
  accept: ".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp",
  fileLabel: "Choose an image to pixelate",
  openLabel: "Open image",
  dropLabel: "Drop a PNG, JPEG or WebP image",
} as const;

export const FIX_AI_PIXEL_ART_TOOL = {
  path: "/tools/fix-ai-pixel-art/",
  name: "Xprite Fix AI Pixel Art",
  label: "Fix AI Pixel Art",
  startTitle: "Fix AI-generated pixel art",
  title: "Fix AI Pixel Art: Recover Real Pixel Grid | Xprite",
  headline: "Fix AI pixel art",
  summary: "Fix soft or AI-generated pixel art by snapping it to a real pixel grid.",
  privacy: TOOL_FILE_PRIVACY,
  description:
    "Fix AI pixel art that is soft or off-grid. Snap it to a real pixel grid in your browser—no upload—then edit in Xprite.",
  accept: ".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp",
  fileLabel: "Choose an AI-generated pixel art image",
  openLabel: "Open image",
  dropLabel: "Drop a PNG, JPEG or WebP image",
} as const;

export const BEADS_TOOL = {
  path: "/tools/fuse-beads/",
  name: "Xprite Fuse Bead Pattern Maker",
  label: "Fuse Bead Pattern Maker",
  startTitle: "Make a fuse bead pattern",
  title: "Fuse Bead Pattern Maker: PNG & PDF | Xprite",
  headline: "Fuse bead pattern maker",
  summary: "Create bead charts with MARD, Artkal, Perler or Hama colors and a material list.",
  privacy: TOOL_FILE_PRIVACY,
  description:
    "Open artwork, choose MARD, Artkal, Perler or Hama colors, preview bead boards and download PNG charts or paginated PDFs. Files stay on your device.",
  accept: ".png,.jpg,.jpeg,.webp,.ase,.aseprite,image/png,image/jpeg,image/webp",
  fileLabel: "Choose an image or Aseprite file for a bead pattern",
  openLabel: "Open artwork",
  dropLabel: "Drop a PNG, JPEG, WebP or Aseprite file",
} as const;

export const NORMAL_MAP_TOOL = {
  path: "/tools/normal-map/",
  name: "Xprite Normal Map Generator",
  label: "Normal Map Generator",
  startTitle: "Turn an image into a normal map",
  title: "Normal Map Generator from Image: Free, No Upload | Xprite",
  headline: "Normal map generator",
  summary:
    "Generate a tangent-space normal map from a sprite or texture, with shape and lighting controls.",
  privacy: TOOL_FILE_PRIVACY,
  description:
    "Free normal map generator—no upload. Turn a sprite or texture into a tangent-space normal map PNG, then Edit more in Xprite or download the result.",
  accept: ".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp",
  fileLabel: "Choose an image for a normal map",
  openLabel: "Open image",
  dropLabel: "Drop a PNG, JPEG or WebP image",
} as const;

export const BEAD_ARTIFACT_ATTRIBUTION = {
  name: "Xprite",
  url: `https://xprite.cc${BEADS_TOOL.path}`,
} as const;

export const EDITOR_TOOL = {
  path: "/",
  name: "Xprite Editor",
  headline: "Free online pixel art editor",
  summary: "Draw pixel art and animate sprites with layers, frames and palettes.",
  privacy: "Open and save .aseprite projects.",
  description:
    "Create pixel art and animations in Xprite. Open and save Aseprite projects in your browser.",
} as const;

export const TOOLS = [
  VIEWER_TOOL,
  GIF_SHEET_TOOL,
  PIXELATE_TOOL,
  NORMAL_MAP_TOOL,
  ANIMAL_CROSSING_TOOL,
  BEADS_TOOL,
  FIX_AI_PIXEL_ART_TOOL,
];
export const TOOL_PATHS = TOOLS.map((tool) => tool.path);
export type PublicTool = (typeof TOOLS)[number];

const TOOL_LABELS: Readonly<Record<PublicTool["label"], LocalizedText>> = {
  "Aseprite Viewer": {
    [PublicLanguage.English]: "Aseprite Viewer",
    [PublicLanguage.SimplifiedChinese]: "Aseprite 查看器",
    [PublicLanguage.Japanese]: "Aseprite ビューアー",
    [PublicLanguage.Korean]: "Aseprite 뷰어",
    [PublicLanguage.Russian]: "Просмотр Aseprite",
    [PublicLanguage.BrazilianPortuguese]: "Visualizador de Aseprite",
    [PublicLanguage.Spanish]: "Visor de Aseprite",
  },
  "GIF to Sprite Sheet": {
    [PublicLanguage.English]: "GIF to Sprite Sheet",
    [PublicLanguage.SimplifiedChinese]: "GIF 转精灵表",
    [PublicLanguage.Japanese]: "GIF→スプライトシート変換",
    [PublicLanguage.Korean]: "GIF 스프라이트 시트 변환기",
    [PublicLanguage.Russian]: "GIF в спрайт-лист",
    [PublicLanguage.BrazilianPortuguese]: "GIF para sprite sheet",
    [PublicLanguage.Spanish]: "GIF a hoja de sprites",
  },
  "Image to Pixel Art": {
    [PublicLanguage.English]: "Image to Pixel Art",
    [PublicLanguage.SimplifiedChinese]: "图片转像素画",
    [PublicLanguage.Japanese]: "画像→ドット絵変換",
    [PublicLanguage.Korean]: "이미지 픽셀 아트 변환기",
    [PublicLanguage.Russian]: "Изображение в пиксель-арт",
    [PublicLanguage.BrazilianPortuguese]: "Imagem para pixel art",
    [PublicLanguage.Spanish]: "Imagen a pixel art",
  },
  "Normal Map Generator": {
    [PublicLanguage.English]: "Normal Map Generator",
    [PublicLanguage.SimplifiedChinese]: "法线贴图生成器",
    [PublicLanguage.Japanese]: "ノーマルマップジェネレーター",
    [PublicLanguage.Korean]: "노멀 맵 생성기",
    [PublicLanguage.Russian]: "Генератор карт нормалей",
    [PublicLanguage.BrazilianPortuguese]: "Gerador de Normal Map",
    [PublicLanguage.Spanish]: "Generador de Mapas Normales",
  },
  "Animal Crossing Design Converter": {
    [PublicLanguage.English]: "Animal Crossing Design Converter",
    [PublicLanguage.SimplifiedChinese]: "动物森友会设计转换器",
    [PublicLanguage.Japanese]: "どうぶつの森マイデザイン変換",
    [PublicLanguage.Korean]: "동물의 숲 마이 디자인 변환기",
    [PublicLanguage.Russian]: "Конвертер дизайнов Animal Crossing",
    [PublicLanguage.BrazilianPortuguese]: "Conversor de designs do Animal Crossing",
    [PublicLanguage.Spanish]: "Conversor de diseños de Animal Crossing",
  },
  "Fuse Bead Pattern Maker": {
    [PublicLanguage.English]: "Fuse Bead Pattern Maker",
    [PublicLanguage.SimplifiedChinese]: "拼豆图纸生成器",
    [PublicLanguage.Japanese]: "アイロンビーズ図案メーカー",
    [PublicLanguage.Korean]: "퓨즈 비즈 도안 메이커",
    [PublicLanguage.Russian]: "Генератор схем из термобусин",
    [PublicLanguage.BrazilianPortuguese]: "Criador de padrões de miçangas",
    [PublicLanguage.Spanish]: "Creador de patrones de cuentas Hama",
  },
  "Fix AI Pixel Art": {
    [PublicLanguage.English]: "Fix AI Pixel Art",
    [PublicLanguage.SimplifiedChinese]: "修复 AI 像素画",
    [PublicLanguage.Japanese]: "AI ドット絵を修正",
    [PublicLanguage.Korean]: "AI 픽셀 아트 수정",
    [PublicLanguage.Russian]: "Исправить AI пиксель-арт",
    [PublicLanguage.BrazilianPortuguese]: "Corrigir pixel art de IA",
    [PublicLanguage.Spanish]: "Corregir pixel art de IA",
  },
};

/** Lightweight tool-menu translation that keeps site navigation free of full tool dictionaries. */
export function translateToolLabel(label: PublicTool["label"], language: string): string {
  return TOOL_LABELS[label][publicLanguage(language)];
}
