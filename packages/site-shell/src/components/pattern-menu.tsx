import {
  MenuCheckType,
  PATTERNS,
  Pattern,
  PatternGroup,
  PatternKind,
  type MenuItem,
  type PatternDefinition,
} from "@xprite/ui";

import type { DesktopManager, DesktopPreferences } from "../managers/desktop";
import { sitePatternLabel } from "../site-language";

export { PatternColors } from "./pattern-colors";

export function findPattern(id?: string): PatternDefinition | undefined {
  return PATTERNS.find((pattern) => pattern.id === id);
}

export function isTwoColorPattern(pattern?: PatternDefinition): boolean {
  return pattern?.kind === PatternKind.TwoColor;
}

export function buildDesktopPatternGroups(
  preferences: DesktopPreferences,
  language: string,
  manager?: DesktopManager,
): MenuItem[] {
  const patternItem = (pattern: PatternDefinition): MenuItem => ({
    label: sitePatternLabel(pattern, language),
    icon: (
      <Pattern
        preview
        pattern={pattern.id}
        scale={16 / Math.max(pattern.width, pattern.height)}
        foreground={preferences.patternForeground}
        background={preferences.patternBackground}
        style={{ width: 16, height: 16 }}
      />
    ),
    checked: preferences.pattern === pattern.id,
    checkType: MenuCheckType.Radio,
    onSelect: () => manager?.setPattern(pattern.id),
  });
  return [
    { group: PatternGroup.System7, label: "System 7" },
    { group: PatternGroup.System75, label: "System 7.5" },
    { group: PatternGroup.MacOS8, label: "Mac OS 8" },
  ].map(({ group, label }) => ({
    label,
    children: PATTERNS.filter((pattern) => pattern.group === group).map(patternItem),
  }));
}
