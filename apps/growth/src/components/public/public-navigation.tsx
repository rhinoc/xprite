import { ARTICLES } from "$content/articles/index";
import {
  pickText,
  PUBLIC_LANGUAGE_LABELS,
  publicLanguage,
  unlocalizedPath,
} from "$content/site/language";
import { siteApplications, showcaseLabel } from "$content/site/navigation";
import { DOCUMENT_PAGES } from "$content/site/pages";

import { SiteMenubar, type SiteLanguage } from "@xprite/site-shell";
import { writeBrowserLanguagePreference } from "@xprite/site-shell/browser";
import { Menubar, type MenubarMenu, type MenubarNavigationLink } from "@xprite/ui";

interface PublicNavigationLink extends MenubarNavigationLink {
  icon?: "language";
}
export interface PublicNavigationProps {
  label: string;
  brandLabel: string;
  brandHref: string;
  brandImage?: string;
  language?: string;
  currentHref?: string;
  links: readonly PublicNavigationLink[];
  menus?: readonly MenubarMenu[];
}
export function PublicNavigation({
  label,
  brandLabel,
  brandHref,
  brandImage = "/menu-icon.svg",
  language = "en",
  currentHref = brandHref,
  links,
  menus = [],
}: PublicNavigationProps) {
  const current = publicLanguage(language);
  const languageLinks = links.filter((link) => link.icon === "language");
  const path = unlocalizedPath(currentHref.split("?")[0]);
  const article = ARTICLES.find((article) => article.path === path);
  const documentPage = DOCUMENT_PAGES.find((page) => page.path === currentHref.split("?")[0]);
  const applicationName =
    article?.shortTitle[current] ??
    documentPage?.title ??
    (path.startsWith("/help")
      ? pickText(
          current,
          "User guide",
          "使用指南",
          "使い方ガイド",
          "사용 가이드",
          "Руководство",
          "Guia do usuário",
          "Guía de usuario",
        )
      : path.startsWith("/compare")
        ? pickText(
            current,
            "Compare",
            "编辑器比较",
            "エディター比較",
            "에디터 비교",
            "Сравнение",
            "Comparar",
            "Comparar",
          )
        : showcaseLabel(language));
  const languages: readonly SiteLanguage[] | undefined = languageLinks.length
    ? [
        { value: language, label: PUBLIC_LANGUAGE_LABELS[current], href: currentHref },
        ...languageLinks.map((link) => {
          const target = publicLanguage(link.hrefLang);
          return {
            value: target,
            label: PUBLIC_LANGUAGE_LABELS[target],
            href: link.href,
            onClick: (event: Parameters<NonNullable<SiteLanguage["onClick"]>>[0]) => {
              writeBrowserLanguagePreference(target);
              link.onClick?.(event);
            },
          };
        }),
      ]
    : undefined;
  return (
    <div data-public-navigation style={{ display: "contents" }}>
      <SiteMenubar
        label={label}
        applicationName={applicationName}
        applications={siteApplications(currentHref, language)}
        language={language}
        languages={languages}
        brandImage={brandImage}
        menus={menus}
      />
      <noscript>
        <Menubar label={label} links={[{ label: brandLabel, href: brandHref }, ...links]} />
      </noscript>
    </div>
  );
}
