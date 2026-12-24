import { publicLanguage, PublicLanguage } from "../site/language.ts";

interface ToolLocaleRules {
  closeName: string;
  patterns: readonly (readonly [RegExp, string])[];
  colon: string;
  frames: string;
  workspace: (name: string) => string;
}

const LOCALE_RULES: Readonly<Partial<Record<PublicLanguage, ToolLocaleRules>>> = {
  [PublicLanguage.SimplifiedChinese]: {
    closeName: "关闭 {name}",
    patterns: [
      [/^Accepted files: /, "支持文件："],
      [/^Source: /, "源图："],
      [/^Frame (\d+) of (\d+)$/, "第 $1 帧，共 $2 帧"],
      [/^(?:Select )?[Rr]ow (\d+), column (\d+)$/, "第 $1 行，第 $2 列"],
      [/^Download all (\d+) designs$/, "下载全部 $1 个设计"],
      [/^(\d+) applications$/, "$1 个应用"],
      [/tiles · select a tile for Preview and QR$/, "个图块 · 选择图块以预览二维码"],
      [/^Tag /, "标签 "],
      [/, frame (\d+)$/, "，第 $1 帧"],
      [/^Frame (\d+)$/, "第 $1 帧"],
      [/^Tile (\d+),(\d+)$/, "图块 $1,$2"],
    ],
    colon: "：",
    frames: " 帧",
    workspace: (name) => `${name}工作区`,
  },
  [PublicLanguage.Japanese]: {
    closeName: "{name} を閉じる",
    patterns: [
      [/^Accepted files: /, "対応ファイル："],
      [/^Source: /, "元画像："],
      [/^Frame (\d+) of (\d+)$/, "フレーム $1 / $2"],
      [/^(?:Select )?[Rr]ow (\d+), column (\d+)$/, "$1 行 $2 列"],
      [/^Download all (\d+) designs$/, "マイデザイン $1 枚をすべてダウンロード"],
      [/^(\d+) applications$/, "$1 個のアプリケーション"],
      [
        /tiles · select a tile for Preview and QR$/,
        "枚のタイル · タイルを選ぶとプレビューと QR を表示",
      ],
      [/^Tag /, "タグ "],
      [/, frame (\d+)$/, "、フレーム $1"],
      [/^Frame (\d+)$/, "フレーム $1"],
      [/^Tile (\d+),(\d+)$/, "タイル $1,$2"],
    ],
    colon: "：",
    frames: " フレーム",
    workspace: (name) => `${name}のワークスペース`,
  },
  [PublicLanguage.Korean]: {
    closeName: "{name} 닫기",
    patterns: [
      [/^Accepted files: /, "지원 파일: "],
      [/^Source: /, "원본: "],
      [/^Frame (\d+) of (\d+)$/, "프레임 $1/$2"],
      [/^(?:Select )?[Rr]ow (\d+), column (\d+)$/, "$1행 $2열"],
      [/^Download all (\d+) designs$/, "마이 디자인 $1개 모두 다운로드"],
      [/^(\d+) applications$/, "응용 프로그램 $1개"],
      [
        /tiles · select a tile for Preview and QR$/,
        "개 타일 · 타일을 선택하면 미리 보기와 QR이 표시됩니다",
      ],
      [/^Tag /, "태그 "],
      [/, frame (\d+)$/, ", 프레임 $1"],
      [/^Frame (\d+)$/, "프레임 $1"],
      [/^Tile (\d+),(\d+)$/, "타일 $1,$2"],
    ],
    colon: ":",
    frames: "프레임",
    workspace: (name) => `${name} 작업 공간`,
  },
  [PublicLanguage.Russian]: {
    closeName: "Закрыть {name}",
    patterns: [
      [/^Accepted files: /, "Поддерживаемые файлы: "],
      [/^Source: /, "Источник: "],
      [/^Frame (\d+) of (\d+)$/, "Кадр $1 из $2"],
      [/^(?:Select )?[Rr]ow (\d+), column (\d+)$/, "Строка $1, столбец $2"],
      [/^Download all (\d+) designs$/, "Скачать все дизайны ($1)"],
      [/^(\d+) applications$/, "Приложений: $1"],
      [
        /tiles · select a tile for Preview and QR$/,
        " — тайлы · выберите тайл для предпросмотра и QR",
      ],
      [/^Tag /, "Метка "],
      [/, frame (\d+)$/, ", кадр $1"],
      [/^Frame (\d+)$/, "Кадр $1"],
      [/^Tile (\d+),(\d+)$/, "Тайл $1,$2"],
    ],
    colon: ":",
    frames: " кадр.",
    workspace: (name) => `Рабочая область: ${name}`,
  },
  [PublicLanguage.BrazilianPortuguese]: {
    closeName: "Fechar {name}",
    patterns: [
      [/^Accepted files: /, "Arquivos aceitos: "],
      [/^Source: /, "Origem: "],
      [/^Frame (\d+) of (\d+)$/, "Quadro $1 de $2"],
      [/^(?:Select )?[Rr]ow (\d+), column (\d+)$/, "Linha $1, coluna $2"],
      [/^Download all (\d+) designs$/, "Baixar todos os $1 designs"],
      [/^(\d+) applications$/, "$1 aplicativos"],
      [
        /tiles · select a tile for Preview and QR$/,
        "tiles · selecione um tile para ver a pré-visualização e o QR",
      ],
      [/^Tag /, "Tag "],
      [/, frame (\d+)$/, ", quadro $1"],
      [/^Frame (\d+)$/, "Quadro $1"],
      [/^Tile (\d+),(\d+)$/, "Tile $1,$2"],
    ],
    colon: ":",
    frames: " quadros",
    workspace: (name) => `Espaço de trabalho do ${name}`,
  },
  [PublicLanguage.Spanish]: {
    closeName: "Cerrar {name}",
    patterns: [
      [/^Accepted files: /, "Archivos admitidos: "],
      [/^Source: /, "Origen: "],
      [/^Frame (\d+) of (\d+)$/, "Cuadro $1 de $2"],
      [/^(?:Select )?[Rr]ow (\d+), column (\d+)$/, "Fila $1, columna $2"],
      [/^Download all (\d+) designs$/, "Descargar los $1 diseños"],
      [/^(\d+) applications$/, "$1 aplicaciones"],
      [
        /tiles · select a tile for Preview and QR$/,
        "tiles · selecciona un tile para ver la vista previa y el QR",
      ],
      [/^Tag /, "Etiqueta "],
      [/, frame (\d+)$/, ", cuadro $1"],
      [/^Frame (\d+)$/, "Cuadro $1"],
      [/^Tile (\d+),(\d+)$/, "Tile $1,$2"],
    ],
    colon: ":",
    frames: " cuadros",
    workspace: (name) => `Espacio de trabajo de ${name}`,
  },
};

const loadedDictionaries = new Map<PublicLanguage, Readonly<Record<string, string>>>();
const pendingDictionaries = new Map<PublicLanguage, Promise<void>>();

/** Register a dictionary synchronously (used by Node SSG). */
export function registerToolLocale(
  language: PublicLanguage,
  dictionary: Readonly<Record<string, string>>,
) {
  loadedDictionaries.set(language, dictionary);
}

/** Load only the active tool language dictionary; English needs no extra network request. */
export function preloadToolLocale(language: PublicLanguage | string): Promise<void> {
  const selected = publicLanguage(language);
  if (selected === PublicLanguage.English || loadedDictionaries.has(selected))
    return Promise.resolve();
  let pending = pendingDictionaries.get(selected);
  if (!pending) {
    pending = (async () => {
      switch (selected) {
        case PublicLanguage.SimplifiedChinese:
          loadedDictionaries.set(selected, (await import("./zh-CN.ts")).TOOL_CHINESE_TEXT);
          break;
        case PublicLanguage.Japanese:
          loadedDictionaries.set(selected, (await import("./ja.ts")).TOOL_JAPANESE_TEXT);
          break;
        case PublicLanguage.Korean:
          loadedDictionaries.set(selected, (await import("./ko.ts")).TOOL_KOREAN_TEXT);
          break;
        case PublicLanguage.Russian:
          loadedDictionaries.set(selected, (await import("./ru.ts")).TOOL_RUSSIAN_TEXT);
          break;
        case PublicLanguage.BrazilianPortuguese:
          loadedDictionaries.set(selected, (await import("./pt-BR.ts")).TOOL_PORTUGUESE_TEXT);
          break;
        case PublicLanguage.Spanish:
          loadedDictionaries.set(selected, (await import("./es.ts")).TOOL_SPANISH_TEXT);
          break;
      }
    })();
    pendingDictionaries.set(selected, pending);
    void pending.catch(() => {
      if (pendingDictionaries.get(selected) === pending) pendingDictionaries.delete(selected);
    });
  }
  return pending;
}

/** Translate using a loaded locale dictionary without statically bundling all 6 languages. */
export function translateWithDictionary(
  source: string,
  language: string,
  dictionary: Readonly<Record<string, string>> | undefined,
): string {
  const selected = publicLanguage(language);
  const rules = LOCALE_RULES[selected];
  if (source === "ui.close.name") return rules?.closeName ?? "Close {name}";
  if (!rules) return source;
  const text = source.replace(/\s+/g, " ").trim();
  if (dictionary?.[text]) return dictionary[text];
  for (const [pattern, replacement] of rules.patterns) {
    if (pattern.test(text)) return text.replace(pattern, replacement);
  }
  if (text.endsWith(":"))
    return `${translateWithDictionary(text.slice(0, -1), language, dictionary)}${rules.colon}`;
  if (text.endsWith(" frames")) return text.replace(/ frames$/, rules.frames);
  if (text.endsWith(" workspace"))
    return rules.workspace(
      translateWithDictionary(text.replace(/ workspace$/, ""), language, dictionary),
    );
  if (text.endsWith("…"))
    return `${translateWithDictionary(text.slice(0, -1), language, dictionary)}…`;
  return source;
}

export function translateLoadedToolText(source: string, language: string): string {
  const selected = publicLanguage(language);
  return translateWithDictionary(source, selected, loadedDictionaries.get(selected));
}

export function loadedToolHeading(tool: { title: string }, language: string): string {
  return translateLoadedToolText(tool.title, language).replace(/ \| Xprite$/, "");
}
