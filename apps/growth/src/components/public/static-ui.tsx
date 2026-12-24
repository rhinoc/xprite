import { pickText, publicLanguage } from "$content/site/language";
import { siteFooterGroups } from "$content/site/navigation";
import { type HTMLAttributes } from "react";

import { SiteFooter, type SiteFooterProps } from "@xprite/site-shell";
import {
  Button,
  Icon,
  IconKind,
  ButtonAppearance,
  StatusBar,
  Text,
  TextVariant,
  TextRole,
  ContentPadding,
  RichText,
  SurfaceTone,
  Panel,
  PanelVariant,
  ButtonVariant,
  IconSize,
  ScrollArea,
  ScrollbarRendering,
} from "@xprite/ui";

export { PublicIndex } from "$/components/public/public-index";
export {
  PublicNavigation,
  type PublicNavigationProps,
} from "$/components/public/public-navigation";

import "$/components/public/site-preset.module.css";
import scrollStyles from "$/public-controls.module.css";

/** Business markup is kept intact; shared controls own their anatomy and skin. */
export function PublicHtml({ html }: { html: string }) {
  return <div style={{ display: "contents" }} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function PublicReaderScroll({
  content,
  language = "en",
}: {
  content: string;
  language?: string;
}) {
  return (
    <ScrollArea
      className={scrollStyles.documentScroll}
      scrollbarRendering={ScrollbarRendering.Browser}
      scrollX={false}
      reserveScrollbarGutter
      aria-label={pickText(
        publicLanguage(language),
        "Document scroll",
        "文档滚动",
        "ドキュメントのスクロール",
        "문서 스크롤",
        "Прокрутка документа",
        "Rolagem do documento",
        "Desplazamiento del documento",
      )}
      viewportProps={{
        tabIndex: 0,
        "data-public-reader-scroll": "",
        "data-ui-scroll-region-focus": "true",
      }}
    >
      <PublicHtml html={content} />
    </ScrollArea>
  );
}

export function PublicFooter({
  language = "en",
  groups = siteFooterGroups(language),
}: {
  language?: string;
  groups?: SiteFooterProps["groups"];
}) {
  return (
    <SiteFooter
      groups={groups}
      label={pickText(
        publicLanguage(language),
        "Website navigation",
        "网站导航",
        "サイトナビゲーション",
        "웹사이트 탐색",
        "Навигация по сайту",
        "Navegação do site",
        "Navegación del sitio",
      )}
    />
  );
}

export interface PublicWindowProps {
  language?: string;
  title: string;
  content: string;
  attributes?: HTMLAttributes<HTMLElement>;
  footer?: string;
  heading?: boolean;
}
export function PublicWindow({
  title,
  content,
  attributes,
  footer,
  heading,
  language,
}: PublicWindowProps) {
  return (
    <Panel
      {...attributes}
      variant={
        attributes && "data-public-contents" in attributes
          ? PanelVariant.Utility
          : PanelVariant.Document
      }
      defaultCollapsed={!!attributes && "data-public-related-window" in attributes}
      data-ui-window-priority={
        attributes && "data-public-document" in attributes ? "primary" : undefined
      }
      emphasized
      contentPadding={ContentPadding.None}
      tone={
        attributes && "data-public-directory-window" in attributes
          ? SurfaceTone.Info
          : attributes && "data-public-related-window" in attributes
            ? SurfaceTone.Accent
            : attributes && "data-public-contents" in attributes
              ? SurfaceTone.Warning
              : attributes && "data-public-folders" in attributes
                ? SurfaceTone.Accent
                : attributes && "data-public-document" in attributes
                  ? SurfaceTone.Success
                  : SurfaceTone.Neutral
      }
      title={heading ? <h1 data-public-window-heading>{title}</h1> : title}
      aria-label={title}
      footer={footer ? <PublicHtml html={footer} /> : undefined}
    >
      {attributes &&
      ("data-public-document" in attributes || "data-public-contents" in attributes) ? (
        <PublicHtml html={content} />
      ) : (
        <PublicReaderScroll content={content} language={language} />
      )}
    </Panel>
  );
}

export function PublicIcon({
  label,
  href,
  variant,
}: {
  label: string;
  href: string;
  variant: IconKind;
}) {
  return (
    <Button
      variant={ButtonVariant.Tile}
      slots={{ leading: <Icon kind={variant} size={IconSize.Large} /> }}
      compactOnSmallScreens
      text={label}
      href={href}
    />
  );
}
export function PublicButton({
  href,
  label,
  className,
}: {
  href: string;
  label: string;
  className?: string;
}) {
  return (
    <Button href={href} slots={{}} className={className}>
      {label}
    </Button>
  );
}

export function PublicRichText({
  content,
  attributes,
}: {
  content: string;
  attributes?: HTMLAttributes<HTMLDivElement>;
}) {
  return <RichText {...attributes} dangerouslySetInnerHTML={{ __html: content }} />;
}

export function PublicStatus({
  label,
  trailing,
  href,
}: {
  label: string;
  trailing: string;
  href?: string;
}) {
  return (
    <StatusBar
      leading={
        href ? (
          <Button href={href} appearance={ButtonAppearance.Quiet} slots={{}}>
            {label}
          </Button>
        ) : (
          <Text variant={TextVariant.Reading} textRole={TextRole.Caption}>
            {label}
          </Text>
        )
      }
      trailing={
        <Text variant={TextVariant.Reading} textRole={TextRole.Caption}>
          {trailing}
        </Text>
      }
    />
  );
}
