export const FEATURES_PATH = "/features/";
export const FEATURE_DETAIL_PATH = "/features/";

/** `searchTitle` and `searchDescription` only feed `<title>` and the meta description; the page shows `title` and its introduction. */
export const FEATURE_DETAILS = [
  {
    slug: "draw-pixel-art",
    title: {
      en: "Draw pixel art",
      "zh-CN": "绘制像素画",
      ja: "ドット絵を描く",
      ko: "픽셀 아트 그리기",
      ru: "Рисование пиксель-арта",
      "pt-BR": "Desenhar pixel art",
      es: "Dibujar pixel art",
    },
    searchTitle: {
      en: "Draw Pixel Art Online: Pencils, Fills and Shapes | Xprite",
      "zh-CN": "在线绘制像素画：铅笔、填充和形状工具 | Xprite",
      ja: "ドット絵をオンラインで描く：鉛筆・塗りつぶし・図形 | Xprite",
      ko: "온라인 도트 그리기: 연필, 채우기, 도형 도구 | Xprite",
      ru: "Пиксель арт онлайн: карандаш, заливка, фигуры | Xprite",
      "pt-BR": "Desenhe pixel art online: lápis, balde e formas | Xprite",
      es: "Dibuja pixel art online: lápiz, relleno y formas | Xprite",
    },
    searchDescription: {
      ko: "설치·가입 없이 브라우저에서 무료로 픽셀 아트와 도트를 그리세요. 연필, 채우기, 그라데이션, 도형, 사용자 브러시, 대칭·타일 모드를 지원합니다.",
      ru: "Рисуйте пиксель-арт онлайн бесплатно в браузере без установки: карандаш, заливка, градиенты, фигуры, свои кисти, симметрия и режим мозаики для спрайтов.",
    },
  },
  {
    slug: "layers-and-colors",
    title: {
      en: "Layers and colors",
      "zh-CN": "管理图层与颜色",
      ja: "レイヤーと色を扱う",
      ko: "레이어와 색 다루기",
      ru: "Слои и цвета",
      "pt-BR": "Camadas e cores",
      es: "Capas y colores",
    },
    searchTitle: {
      en: "Pixel Art Layers, Palettes and Color Modes | Xprite",
      "zh-CN": "像素画图层、调色板与颜色模式 | Xprite",
      ja: "ドット絵のレイヤー・パレット・カラーモード | Xprite",
      ko: "픽셀 아트 레이어, 팔레트, 색상 모드 | Xprite",
      ru: "Слои, палитры и цветовые режимы пиксель-арта | Xprite",
      "pt-BR": "Camadas, paletas e modos de cor em pixel art | Xprite",
      es: "Capas, paletas y modos de color para pixel art | Xprite",
    },
    searchDescription: {
      ru: "Редактируйте пиксель-арт со слоями и палитрами онлайн бесплатно в браузере: RGB, индексированные цвета, градации серого, кривые, коррекция тона и .aseprite.",
    },
  },
  {
    slug: "frame-animation",
    title: {
      en: "Frame animation",
      "zh-CN": "制作逐帧动画",
      ja: "フレームごとにアニメーション",
      ko: "프레임 단위 애니메이션",
      ru: "Покадровая анимация",
      "pt-BR": "Animação quadro a quadro",
      es: "Animación cuadro a cuadro",
    },
    searchTitle: {
      en: "Pixel Art Animation Online: Frames and Onion Skin | Xprite",
      "zh-CN": "在线制作像素动画：逐帧、标签与洋葱皮 | Xprite",
      ja: "ドット絵アニメ制作：フレームとオニオンスキン | Xprite",
      ko: "온라인 도트 애니메이션: 프레임과 어니언 스킨 | Xprite",
      ru: "Пиксельная анимация онлайн: кадры и калька | Xprite",
      "pt-BR": "Animação em pixel art online: quadros e onion skin | Xprite",
      es: "Animación pixel art online: cuadros y papel cebolla | Xprite",
    },
    searchDescription: {
      ja: "インストール・登録不要、ブラウザでドット絵アニメを無料制作。タイムライン、オニオンスキン、タグ、リンクセル対応、GIF やスプライトシート書き出しも可能。",
      ru: "Создавайте покадровую пиксельную анимацию онлайн бесплатно в браузере: таймлайн, калька, метки, связанные ячейки и экспорт в GIF или спрайт-лист.",
    },
  },
  {
    slug: "tilemaps",
    title: {
      en: "Build tilemaps",
      "zh-CN": "制作瓦片地图",
      ja: "タイルマップを作る",
      ko: "타일맵 만들기",
      ru: "Создание тайлмапов",
      "pt-BR": "Criar tilemaps",
      es: "Crear tilemaps",
    },
    searchTitle: {
      en: "Tilemap Editor for Pixel Art Game Maps | Xprite",
      "zh-CN": "像素游戏瓦片地图编辑器 | Xprite",
      ja: "ドット絵ゲームマップ用タイルマップエディター | Xprite",
      ko: "도트 게임 맵을 위한 타일맵 에디터 | Xprite",
      ru: "Редактор тайлмапов для пиксельных игр | Xprite",
      "pt-BR": "Editor de tilemaps para mapas de jogos em pixel art | Xprite",
      es: "Editor de tilemaps para mapas de juegos pixel art | Xprite",
    },
    searchDescription: {
      ko: "설치·가입 없이 브라우저에서 도트 게임 타일맵을 무료로 제작하세요. 타일셋 편집, 타일 회전·반전, .aseprite 저장과 타일셋 내보내기를 지원합니다.",
    },
  },
  {
    slug: "aseprite-projects",
    title: {
      en: "Edit Aseprite projects",
      "zh-CN": "继续编辑 Aseprite 工程",
      ja: "Aseprite プロジェクトを編集",
      ko: "Aseprite 프로젝트 편집",
      ru: "Редактирование проектов Aseprite",
      "pt-BR": "Editar projetos do Aseprite",
      es: "Editar proyectos de Aseprite",
    },
    searchTitle: {
      en: "Edit Aseprite Files Online: Open and Save .aseprite | Xprite",
      "zh-CN": "在线编辑 Aseprite 文件：打开并保存 .aseprite | Xprite",
      ja: "Aseprite をブラウザで無料編集：.aseprite 保存 | Xprite",
      ko: "Aseprite 무료 온라인 편집: .aseprite 열기·저장 | Xprite",
      ru: "Aseprite онлайн: открыть и сохранить .aseprite | Xprite",
      "pt-BR": "Edite arquivos do Aseprite online: abrir e salvar | Xprite",
      es: "Edita archivos de Aseprite online: abrir y guardar | Xprite",
    },
    searchDescription: {
      ja: "インストール・登録不要、ブラウザで .ase・.aseprite を無料編集。レイヤー・フレーム・タグを保ったまま .aseprite 保存、PNG・GIF 書き出しにも対応。",
      ko: "브라우저에서 에이스프라이트(.aseprite·.ase) 파일을 무료로 열고 편집·저장하세요. 설치와 가입 없이 레이어·프레임·태그를 유지하며 PNG·GIF로 내보냅니다.",
      ru: "Открывайте и редактируйте .ase и .aseprite онлайн бесплатно в браузере без установки и регистрации. Слои, кадры, метки, сохранение в .aseprite, PNG и GIF.",
      es: "Abre y edita archivos .ase y .aseprite gratis en tu navegador sin instalar ni cuenta: conserva capas, fotogramas y etiquetas, y guarda en .aseprite, PNG o GIF.",
    },
  },
  {
    slug: "export-images-and-animation",
    title: {
      en: "Export images and animation",
      "zh-CN": "导出图片与动画",
      ja: "画像とアニメーションをエクスポート",
      ko: "이미지와 애니메이션 내보내기",
      ru: "Экспорт изображений и анимации",
      "pt-BR": "Exportar imagens e animações",
      es: "Exportar imágenes y animaciones",
    },
    searchTitle: {
      en: "Export Pixel Art as PNG, GIF and Sprite Sheets | Xprite",
      "zh-CN": "导出像素画：PNG、GIF 动画和精灵表 | Xprite",
      ja: "ドット絵を PNG・GIF・スプライトシートでエクスポート | Xprite",
      ko: "픽셀 아트를 PNG, GIF, 스프라이트 시트로 내보내기 | Xprite",
      ru: "Экспорт пиксель-арта в PNG, GIF и спрайт-листы | Xprite",
      "pt-BR": "Exporte pixel art em PNG, GIF e sprite sheets | Xprite",
      es: "Exporta pixel art gratis a PNG, GIF y sprite sheet | Xprite",
    },
    searchDescription: {
      en: "Export pixel art and .aseprite projects free in your browser: PNG, animated GIF, APNG, WebP, tilesets, and sprite sheets with JSON data for games.",
      ko: "설치·가입 없이 브라우저에서 픽셀 아트와 .aseprite를 무료로 내보내세요. PNG, GIF, APNG, WebP 애니메이션과 게임용 JSON 스프라이트 시트를 지원합니다.",
      ru: "Экспортируйте пиксель-арт и .aseprite бесплатно в браузере без установки: PNG, анимации GIF, APNG, WebP, тайлсеты и спрайт-листы с JSON для игр.",
      es: "Exporta pixel art y .aseprite gratis en tu navegador, sin instalar ni cuenta: PNG, GIF, APNG, WebP y hojas de sprites con JSON para juegos.",
    },
  },
  {
    slug: "touch-drawing",
    title: {
      en: "Draw on tablets and phones",
      "zh-CN": "在平板和手机上绘画",
      ja: "タブレットやスマホで描く",
      ko: "태블릿과 휴대폰에서 그리기",
      ru: "Рисование на планшете и телефоне",
      "pt-BR": "Desenhar em tablets e celulares",
      es: "Dibujar en tabletas y móviles",
    },
    searchTitle: {
      en: "Pixel Art on iPad and Phones: Touch and Pen Drawing | Xprite",
      "zh-CN": "在 iPad 和手机上画像素画：触控与手写笔 | Xprite",
      ja: "iPad・スマホでドット絵：タッチとペンで描く | Xprite",
      ko: "아이패드·휴대폰 도트 그리기: 터치와 펜 | Xprite",
      ru: "Пиксель-арт на iPad и телефоне: касание и перо | Xprite",
      "pt-BR": "Pixel art no iPad e no celular: toque e caneta | Xprite",
      es: "Pixel art en iPad y móvil: tacto y lápiz óptico | Xprite",
    },
    searchDescription: {
      en: "Free, open-source pixel art on iPad and phones: touch, Apple Pencil, trackpad cursor mode, spring tools, two-finger undo and shortcut toolbar.",
      "zh-CN":
        "用免费开源的 Xprite 在 iPad 和手机浏览器里画像素画：支持 Apple Pencil、触控板光标、弹簧工具、双指撤销与快捷工具栏。",
      ja: "iPad やスマホのブラウザでドット絵を無料描画。Apple Pencil、トラックパッドカーソル、長押し一時切替、2 本指で元に戻すに対応。",
      ko: "아이패드·휴대폰 브라우저에서 무료 도트 그리기. Apple Pencil, 트랙패드 커서, 길게 눌러 임시 도구 전환, 두 손가락 실행 취소 지원.",
      ru: "Рисуйте пиксель-арт на iPad и телефоне пальцем или пером: курсор тачпада, пружинные инструменты, отмена двумя пальцами и панель быстрых действий.",
      "pt-BR":
        "Desenhe pixel art no iPad e celular com toque ou caneta: cursor touchpad, ferramentas de mola, desfazer com dois dedos e barra de atalhos.",
      es: "Dibuja pixel art en iPad y móvil con el dedo o lápiz óptico: cursor táctil, herramientas de resorte, deshacer con dos dedos y barra de accesos.",
    },
  },
  {
    slug: "workspace-layout",
    title: {
      en: "Arrange your workspace",
      "zh-CN": "安排工作区",
      ja: "ワークスペースを整える",
      ko: "작업 공간 정리",
      ru: "Настройка рабочей области",
      "pt-BR": "Organizar o espaço de trabalho",
      es: "Organizar tu espacio de trabajo",
    },
    searchTitle: {
      en: "Customizable Pixel Art Workspace, Offline Editing | Xprite",
      "zh-CN": "自定义像素画工作区与离线编辑 | Xprite",
      ja: "自由に配置できるワークスペースとオフライン編集 | Xprite",
      ko: "맞춤형 픽셀 아트 작업 공간과 오프라인 편집 | Xprite",
      ru: "Гибкая рабочая область и работа офлайн | Xprite",
      "pt-BR": "Espaço de trabalho personalizável e uso offline | Xprite",
      es: "Espacio de trabajo personalizable y sin conexión | Xprite",
    },
    searchDescription: {
      es: "Mueve, redimensiona y acopla paneles y guarda el diseño. Guarda proyectos en el navegador o en archivos y usa Xprite sin conexión desde tu pantalla de inicio.",
    },
  },
  {
    slug: "drawing-process",
    title: {
      en: "Record your drawing process",
      "zh-CN": "录制绘画过程",
      ja: "描画過程を録画",
      ko: "그리기 과정 녹화",
      ru: "Запись процесса рисования",
      "pt-BR": "Gravar o processo de desenho",
      es: "Grabar el proceso de dibujo",
    },
    searchTitle: {
      en: "Record Your Pixel Art Process and Export a GIF | Xprite",
      "zh-CN": "录制像素画绘画过程并导出 GIF | Xprite",
      ja: "ドット絵の制作過程を録画して GIF でエクスポート | Xprite",
      ko: "도트 작업 과정을 녹화하고 GIF로 내보내기 | Xprite",
      ru: "Запишите процесс рисования и экспортируйте GIF | Xprite",
      "pt-BR": "Grave seu processo de pixel art e exporte um GIF | Xprite",
      es: "Graba tu proceso de pixel art y exporta un GIF | Xprite",
    },
    searchDescription: {
      en: "Record your pixel art drawing process free in the browser, replay every stroke, and export a timelapse GIF or .xprite-replay file with no install.",
    },
  },
  {
    slug: "share-artwork",
    title: {
      en: "Share artwork",
      "zh-CN": "分享作品",
      ja: "作品を共有",
      ko: "작품 공유",
      ru: "Поделиться работой",
      "pt-BR": "Compartilhar arte",
      es: "Compartir tu arte",
    },
    searchTitle: {
      en: "Share Pixel Art with a Link or QR Code | Xprite",
      "zh-CN": "用链接或二维码分享像素画 | Xprite",
      ja: "ドット絵をリンクや QR コードで共有 | Xprite",
      ko: "링크나 QR 코드로 픽셀 아트 공유하기 | Xprite",
      ru: "Делитесь пиксель-артом по ссылке или QR-коду | Xprite",
      "pt-BR": "Compartilhe pixel art com link ou QR code | Xprite",
      es: "Comparte pixel art con un enlace o código QR | Xprite",
    },
  },
] as const;

export interface FeatureItem {
  title: string;
  description: string;
  href: string;
  /** What the entry consumes and produces, e.g. a tool's "PNG > QR". */
  io?: { input: string; output: string };
  contentHtml?: string;
  media?: FeatureMedia;
}

export interface FeatureMedia {
  src: string;
  animationSrc?: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
  credit?: { label: string; href: string };
}

export interface FeatureGroup {
  id: string;
  title: string;
  items: readonly FeatureItem[];
}
