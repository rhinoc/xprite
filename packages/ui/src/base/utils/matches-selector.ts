/** Element.matches that tolerates browsers rejecting newer selectors (Safari < 15.4 for :focus-visible). */
export function matchesSelector(
  element: { matches(selector: string): boolean },
  selector: string,
): boolean {
  try {
    return element.matches(selector);
  } catch (error) {
    if (error instanceof SyntaxError || (error as { name?: string } | null)?.name === "SyntaxError")
      return false;
    throw error;
  }
}

/** Prefer :focus-visible when the engine understands it; otherwise treat any focus as visible. */
export function matchesFocusVisible(element: { matches(selector: string): boolean }): boolean {
  try {
    return element.matches(":focus-visible");
  } catch (error) {
    if (error instanceof SyntaxError || (error as { name?: string } | null)?.name === "SyntaxError")
      return element.matches(":focus");
    throw error;
  }
}
