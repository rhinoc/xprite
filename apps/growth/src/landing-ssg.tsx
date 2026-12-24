export { landingStylesheet } from "$/components/landing/landing-palette";
export { publicCursorVariables } from "$/theme-stylesheet";

import { Landing } from "$/components/landing/landing";
import { PublicNavigation } from "$/components/public/public-navigation";
import { prepareMacintoshThemeStylesheet } from "$/theme-stylesheet";
import { SiteFooter } from "@xprite/site-shell";
import { ScrollArea } from "@xprite/ui";

/** Keep Landing, PublicNavigation, SiteFooter and ScrollArea CSS in the lean landing stylesheet. */
void [Landing, PublicNavigation, SiteFooter, ScrollArea];

export async function prepareLandingThemeStylesheet(): Promise<string> {
  return prepareMacintoshThemeStylesheet().then(({ themeStylesheet }) => themeStylesheet);
}
