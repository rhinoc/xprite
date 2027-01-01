import { localizedSiteHref, PUBLIC_LANGUAGES, PublicLanguage } from "../site/language.ts";
import { SPANISH_ARTICLES, SPANISH_COLLECTIONS } from "./es.ts";
import { JAPANESE_ARTICLES, JAPANESE_COLLECTIONS } from "./ja.ts";
import { KOREAN_ARTICLES, KOREAN_COLLECTIONS } from "./ko.ts";
import { PORTUGUESE_ARTICLES, PORTUGUESE_COLLECTIONS } from "./pt-BR.ts";
import { RUSSIAN_ARTICLES, RUSSIAN_COLLECTIONS } from "./ru.ts";
import { CHINESE_ARTICLES, CHINESE_COLLECTIONS } from "./zh-CN.ts";

const ARTICLE_UPDATE_DATE = "2027-01-01";

export interface PublicArticle {
  collection: keyof typeof ARTICLE_COLLECTIONS;
  slug: string;
  path: string;
  title: string;
  shortTitle: Readonly<Record<PublicLanguage, string>>;
  description: string;
  summary: string;
  topic: string;
  dateModified: string;
  datePublished?: string;
}

export const ARTICLE_COLLECTIONS = {
  compare: {
    collection: "compare",
    path: "/compare/",
    label: "Compare",
    title: "Compare Pixel Art Editors | Xprite",
    headline: "Pixel art editor comparison",
    description:
      "Choose a pixel art editor for your browser or iPad. Compare Aseprite, Piskel, Xprite, and tablet apps by animation, file formats, and input.",
  },
} as const;

export const ARTICLES: readonly PublicArticle[] = [
  {
    collection: "compare",
    slug: "aseprite-online",
    path: "/compare/aseprite-online/",
    title: "Aseprite Online: Edit .aseprite Free in Browser | Xprite",
    shortTitle: {
      en: "Aseprite online",
      "zh-CN": "在线编辑 Aseprite",
      ja: "Aseprite をオンラインで",
      ko: "온라인 Aseprite",
      ru: "Aseprite онлайн",
      "pt-BR": "Aseprite online",
      es: "Aseprite online",
    },
    description:
      "No official Aseprite online app—edit and save .aseprite files free in your browser with Xprite (no install or account), or compare 3 browser alternatives.",
    summary:
      "Xprite edits and saves .aseprite free in the browser with no install or account; compare Pixelorama, Novaboard and Manabit.",
    topic: "Browser editing",
    dateModified: ARTICLE_UPDATE_DATE,
  },
  {
    collection: "compare",
    slug: "aseprite-on-ipad",
    path: "/compare/aseprite-on-ipad/",
    title: "Aseprite on iPad & iOS: Free Safari Editor & 3 Apps | Xprite",
    shortTitle: {
      en: "Aseprite on iPad",
      "zh-CN": "iPad 上的 Aseprite",
      ja: "iPad で Aseprite",
      ko: "아이패드 Aseprite",
      ru: "Aseprite на iPad",
      "pt-BR": "Aseprite no iPad",
      es: "Aseprite en iPad",
    },
    description:
      "Use Aseprite files on iPad & iOS free in Safari—open and save .aseprite with Apple Pencil and touch, no install. Plus compare Pixquare, Resprite & Pixaki.",
    summary:
      "Xprite opens and saves .aseprite free in Safari with Apple Pencil and touch—no download; for Pencil double-tap, squeeze and iCloud sync, compare Pixquare, Resprite and Pixaki Pro.",
    topic: "iPad and touch",
    dateModified: ARTICLE_UPDATE_DATE,
  },
  {
    collection: "compare",
    slug: "piskel-alternatives",
    path: "/compare/piskel-alternatives/",
    title: "Best Free Piskel Alternatives: Xprite vs Pixelorama | Xprite",
    shortTitle: {
      en: "Xprite vs Piskel",
      "zh-CN": "Xprite 与 Piskel",
      ja: "Piskel の代替",
      ko: "Piskel 대안",
      ru: "Альтернативы Piskel",
      "pt-BR": "Alternativas ao Piskel",
      es: "Alternativas a Piskel",
    },
    description:
      "Compare free, open-source Piskel alternatives in the browser: Xprite edits .aseprite on desktop, iPad and phones with no ads; Pixelorama opens .piskel.",
    summary:
      "Xprite opens and saves .aseprite and works on phones and tablets; Piskel is simpler for small desktop animations; Pixelorama opens .piskel files directly.",
    topic: "Editor alternatives",
    dateModified: ARTICLE_UPDATE_DATE,
  },
  {
    collection: "compare",
    slug: "fix-ai-pixel-art",
    path: "/compare/fix-ai-pixel-art/",
    title: "Fix AI Pixel Art: Recover the Real Grid | Xprite",
    shortTitle: {
      en: "Fix AI pixel art",
      "zh-CN": "修复 AI 像素画",
      ja: "AI ドット絵を修正",
      ko: "AI 픽셀 아트 수정",
      ru: "Исправить AI пиксель-арт",
      "pt-BR": "Corrigir pixel art de IA",
      es: "Corregir pixel art de IA",
    },
    description:
      "Fix soft or off-grid AI pixel art in your browser: recover the true pixel grid locally with no upload, then edit in Xprite or download PNG.",
    summary:
      "Recover Grid detects and rebuilds the true pixel grid locally from soft or off-grid AI images, then lets you edit in Xprite or download PNG.",
    topic: "Converters and grid recovery",
    dateModified: ARTICLE_UPDATE_DATE,
  },
  {
    collection: "compare",
    slug: "wplace-palette",
    path: "/compare/wplace-palette/",
    title: "Wplace Palette Converter: Image → Map Colors | Xprite",
    shortTitle: {
      en: "Wplace map palette",
      "zh-CN": "Wplace map 调色板",
      ja: "Wplace map パレット",
      ko: "Wplace map 팔레트",
      ru: "Палитра Wplace map",
      "pt-BR": "Paleta Wplace map",
      es: "Paleta Wplace map",
    },
    description:
      "Free unofficial Wplace map palette converter in the browser—no upload. Match an image to Wplace map colors, export PNG for Overlays, then paint on wplace.live.",
    summary:
      "Unofficial Wplace map palette in Pixelate: match an image on-device, export PNG for a reference overlay, then paint manually on wplace.live.",
    topic: "Converters and map palettes",
    dateModified: ARTICLE_UPDATE_DATE,
  },
  {
    collection: "compare",
    slug: "psd-to-aseprite",
    path: "/compare/psd-to-aseprite/",
    title: "PSD to Aseprite: Open PSD Online Free & Import | Xprite",
    shortTitle: {
      en: "PSD to Aseprite",
      "zh-CN": "PSD 转 Aseprite",
      ja: "PSD を Aseprite で開く",
      ko: "PSD를 Aseprite로",
      ru: "PSD в Aseprite",
      "pt-BR": "PSD para Aseprite",
      es: "PSD a Aseprite",
    },
    description:
      "Can't open PSD in Aseprite? Convert PSD/PSB to .aseprite free in your browser—layers, groups & frames kept, masks & styles baked to pixels, no upload.",
    summary:
      "Xprite converts PSD/PSB to .aseprite locally in your browser: layers, groups and frames stay editable, while supported masks and styles bake into pixels.",
    topic: "File formats and conversion",
    dateModified: ARTICLE_UPDATE_DATE,
  },
  {
    collection: "compare",
    slug: "phone-pixel-art-editors",
    path: "/compare/phone-pixel-art-editors/",
    title: "Pixel Art Editor for Phone: Pixel Studio, dotpict | Xprite",
    shortTitle: {
      en: "Phone pixel art editors",
      "zh-CN": "手机像素画软件",
      ja: "スマホでドット絵",
      ko: "모바일 도트 앱",
      ru: "Пиксель-арт на телефоне",
      "pt-BR": "Pixel art no celular",
      es: "Pixel art en el móvil",
    },
    description:
      "Compare phone pixel art editors: Xprite is free & open source in the browser with trackpad cursor & .aseprite; Pixel Studio and dotpict are native apps.",
    summary:
      "Xprite is free and open source in phone browsers with trackpad cursor and .aseprite read/write; Pixel Studio is a native app; dotpict adds daily prompts and a community.",
    topic: "Phone and touch",
    dateModified: ARTICLE_UPDATE_DATE,
  },
];

const LOCALIZED_ARTICLES: Partial<
  Record<PublicLanguage, Readonly<Record<keyof typeof CHINESE_ARTICLES, Partial<PublicArticle>>>>
> = {
  [PublicLanguage.SimplifiedChinese]: CHINESE_ARTICLES,
  [PublicLanguage.Japanese]: JAPANESE_ARTICLES,
  [PublicLanguage.Korean]: KOREAN_ARTICLES,
  [PublicLanguage.Russian]: RUSSIAN_ARTICLES,
  [PublicLanguage.BrazilianPortuguese]: PORTUGUESE_ARTICLES,
  [PublicLanguage.Spanish]: SPANISH_ARTICLES,
};

const LOCALIZED_COLLECTIONS: Partial<
  Record<
    PublicLanguage,
    Readonly<
      Record<
        keyof typeof ARTICLE_COLLECTIONS,
        Partial<Record<"label" | "title" | "headline" | "description", string>>
      >
    >
  >
> = {
  [PublicLanguage.SimplifiedChinese]: CHINESE_COLLECTIONS,
  [PublicLanguage.Japanese]: JAPANESE_COLLECTIONS,
  [PublicLanguage.Korean]: KOREAN_COLLECTIONS,
  [PublicLanguage.Russian]: RUSSIAN_COLLECTIONS,
  [PublicLanguage.BrazilianPortuguese]: PORTUGUESE_COLLECTIONS,
  [PublicLanguage.Spanish]: SPANISH_COLLECTIONS,
};

export function localizedArticle(article: PublicArticle, language: PublicLanguage) {
  return {
    ...article,
    ...LOCALIZED_ARTICLES[language]?.[article.slug as keyof typeof CHINESE_ARTICLES],
    path: localizedSiteHref(article.path, language),
    language,
  };
}

export function localizedCollection(
  collection: keyof typeof ARTICLE_COLLECTIONS,
  language: PublicLanguage,
) {
  return {
    ...ARTICLE_COLLECTIONS[collection],
    ...LOCALIZED_COLLECTIONS[language]?.[collection],
    path: localizedSiteHref(ARTICLE_COLLECTIONS[collection].path, language),
    language,
  };
}

export const ARTICLE_PATHS: readonly string[] = PUBLIC_LANGUAGES.flatMap((language) => [
  ...Object.keys(ARTICLE_COLLECTIONS).map(
    (collection) =>
      localizedCollection(collection as keyof typeof ARTICLE_COLLECTIONS, language).path,
  ),
  ...ARTICLES.map((article) => localizedArticle(article, language).path),
]);
