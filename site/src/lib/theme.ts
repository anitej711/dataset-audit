import type { CSSProperties } from "react";
import { accentFor, bestOn, rgbTriplet } from "./color";

/** CSS custom properties that theme a subtree in a club's colours. */
export function clubTheme(primary: string, secondary: string): CSSProperties {
  const accent = accentFor(primary, secondary);
  return {
    "--accent": accent.color,
    "--accent-rgb": rgbTriplet(accent.color),
    // text placed on an accent-filled surface (buttons, chips)
    "--on-accent": bestOn(accent.color, ["#0b0d12", "#ffffff"]),
  } as CSSProperties;
}
