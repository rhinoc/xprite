export enum HapticFeedbackKind {
  Selection = "selection",
  Impact = "impact",
}

/** Platform-owned tactile feedback trigger for touch gestures. */
export interface HapticsPort {
  trigger(kind: HapticFeedbackKind): void;
}
