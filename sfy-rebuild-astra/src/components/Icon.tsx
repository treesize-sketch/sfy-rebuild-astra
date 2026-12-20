// Icon.tsx — the app's single line-icon set.
//
// WHY THIS EXISTS: the tabs shipped with system emoji in the icon chips (🦶 🪑 🥗
// 💪 🔥 …). Emoji render differently on every OS, carry a cartoon palette that
// fights the brand, and read as low-budget next to the rest of the UI. The
// marketing aesthetic reference is "editorial, premium, minimalist — New Balance
// or Athletic Greens, not cartoon kale," and emoji are cartoon kale.
//
// House style is set by AppNav's tab bar and every icon here matches it exactly:
//   viewBox 0 0 24 24 · fill none · stroke currentColor · strokeWidth 2
//   strokeLinecap round · strokeLinejoin round
// Nothing here is filled, so an icon inherits the colour of whatever wraps it —
// which is what lets the existing per-item tint/edge colour system keep working
// untouched.
//
// ZERO DEPENDENCIES on purpose. Pulling in lucide-react would add an install
// step to Derek's pre-deploy gate this close to submission; a hand-rolled set is
// ~4 KB and cannot break the build.
//
// Adding one: keep it inside a 20x20 optical box (2px of breathing room on all
// sides of the 24 grid), stroke-only, and no more than ~5 path commands. Icons
// that are busier than that turn to mud at the 22px they're rendered at.

import type { SVGProps } from "react";

export type IconName =
  // longevity tests
  | "balance"
  | "sitRise"
  | "hang"
  | "chair"
  | "bolt"
  // nutrition daily five
  | "note"
  | "bowl"
  | "bean"
  | "apple"
  | "strength"
  | "plate"
  | "walk"
  // dashboard focus + general
  | "shield"
  | "sprout"
  | "flame"
  | "target"
  | "trophy"
  | "sliders"
  | "heart"
  | "megaphone"
  | "message"
  | "checkCircle"
  | "wave"
  | "spark"
  | "camera"
  | "soundOn"
  | "soundOff"
  | "gear";

/**
 * Every glyph, keyed by name. Children only — the <svg> wrapper with the shared
 * stroke attributes is applied once, in <Icon>, so no individual icon can drift
 * off the house style.
 */
const PATHS: Record<IconName, React.ReactNode> = {
  // --- Longevity tests -----------------------------------------------------
  // Single-leg balance: a beam tipping on a fulcrum.
  balance: (
    <>
      <path d="M12 4v16" />
      <path d="M5 8h14" />
      <path d="M5 8l-2.5 5a2.8 2.8 0 0 0 5 0Z" />
      <path d="M19 8l2.5 5a2.8 2.8 0 0 1-5 0Z" />
    </>
  ),
  // Floor sit-to-stand: rising off a baseline.
  sitRise: (
    <>
      <path d="M4 20h16" />
      <path d="M12 16V5" />
      <path d="M8 9l4-4 4 4" />
    </>
  ),
  // Dead hang: a bar with two hands gripping and a body hanging plumb.
  hang: (
    <>
      <path d="M3 5h18" />
      <path d="M8 5v3M16 5v3" />
      <path d="M12 8v8" />
      <path d="M9 20l3-4 3 4" />
    </>
  ),
  // 5x chair sit-to-stand.
  chair: (
    <>
      <path d="M7 4v9M17 4v9" />
      <path d="M6 13h12" />
      <path d="M7 13v7M17 13v7" />
      <path d="M8 9h8" />
    </>
  ),
  // Reaction time.
  bolt: <path d="M13 2 4.5 13.5H11l-1 8.5 9-11.5h-6.5L13 2Z" />,

  // --- Nutrition daily five ------------------------------------------------
  note: (
    <>
      <path d="M5 3h11l3 3v15H5Z" />
      <path d="M9 9h7M9 13h7M9 17h4" />
    </>
  ),
  // Big salad: a bowl.
  bowl: (
    <>
      <path d="M3 11h18a9 9 0 0 1-18 0Z" />
      <path d="M8 11c0-2.2 1.8-4 4-4s4 1.8 4 4" />
      <path d="M12 7V4" />
    </>
  ),
  // Beans / legumes.
  bean: (
    <>
      <path d="M4.5 14.5c0-5 4-9.5 9-9.5 3.6 0 6 2.4 6 5.5 0 5-4 8.5-9 8.5-3.6 0-6-2-6-4.5Z" />
      <path d="M9.5 17c-1.6-1.2-2-3.6-.8-5.6 1.2-2 3.6-2.9 5.6-2.2" />
    </>
  ),
  // Plants at every meal.
  apple: (
    <>
      <path d="M12 8.5c-1.2-1.2-3-1.6-4.6-.8C5.4 8.7 4.5 11 5 13.4c.6 3 2.8 6.6 4.8 6.6 1 0 1.4-.5 2.2-.5s1.2.5 2.2.5c2 0 4.2-3.6 4.8-6.6.5-2.4-.4-4.7-2.4-5.7-1.6-.8-3.4-.4-4.6.8Z" />
      <path d="M12 8.5V6a3 3 0 0 1 3-3" />
    </>
  ),
  // Protein — a dumbbell reads as strength without the cartoon bicep.
  strength: (
    <>
      <path d="M6.5 7.5v9M17.5 7.5v9" />
      <path d="M3.5 10v4M20.5 10v4" />
      <path d="M6.5 12h11" />
    </>
  ),
  // Half the plate vegetables — a plate split down the middle.
  plate: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3v18" />
      <path d="M12 7a5 5 0 0 1 0 10" />
    </>
  ),
  walk: (
    <>
      <circle cx="13" cy="4.5" r="2" />
      <path d="M13 9.5 9.5 12l1.5 4" />
      <path d="M13 9.5l3 2 1 3.5" />
      <path d="M11 16l-2 5M13 9.5l-1.5 6.5 3 4.5" />
    </>
  ),

  // --- Dashboard focus + general ------------------------------------------
  shield: (
    <>
      <path d="M12 3l7.5 3v6c0 4.3-3 7.6-7.5 9-4.5-1.4-7.5-4.7-7.5-9V6Z" />
      <path d="M9 12l2 2 4-4" />
    </>
  ),
  sprout: (
    <>
      <path d="M12 21v-8" />
      <path d="M12 13C12 9.7 9.3 7 6 7c0 3.3 2.7 6 6 6Z" />
      <path d="M12 13c0-3 2.4-5.5 5.5-5.5C17.5 10.5 15 13 12 13Z" />
    </>
  ),
  flame: (
    <>
      <path d="M12 2.5s5.5 4.2 5.5 9.5a5.5 5.5 0 0 1-11 0c0-2 1-3.7 2-4.8 0 1.6.8 2.6 1.8 2.6 1.4 0 2-1.4 1.7-3.3-.2-1.5 0-3 0-4Z" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  trophy: (
    <>
      <path d="M7 4h10v5a5 5 0 0 1-10 0Z" />
      <path d="M7 5.5H4.5V7a3.5 3.5 0 0 0 3 3.4M17 5.5h2.5V7a3.5 3.5 0 0 1-3 3.4" />
      <path d="M12 14v3.5" />
      <path d="M8.5 20.5h7" />
      <path d="M9.5 20.5c0-1.7 1-3 2.5-3s2.5 1.3 2.5 3" />
    </>
  ),
  // "Adjust this session" — sliders say adjustment; a lightning bolt says hype.
  sliders: (
    <>
      <path d="M4 7h6M14 7h6M4 17h10M18 17h2" />
      <circle cx="12" cy="7" r="2" />
      <circle cx="16" cy="17" r="2" />
    </>
  ),
  heart: (
    <path d="M19.5 12.6 12 20l-7.5-7.4A5 5 0 1 1 12 6.1a5 5 0 1 1 7.5 6.5Z" />
  ),
  megaphone: (
    <>
      <path d="M4 10v4a2 2 0 0 0 2 2h2l9 4V4l-9 4H6a2 2 0 0 0-2 2Z" />
      <path d="M8 16v4.5" />
    </>
  ),
  message: (
    <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-2.9-.3-4.1-1L3 20l1.1-5A8.5 8.5 0 1 1 21 11.5Z" />
  ),
  checkCircle: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.2l2.7 2.8L16 9.5" />
    </>
  ),
  // Intro / say hi.
  wave: (
    <>
      <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M11 10.5V4.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M14 10.5V6a1.5 1.5 0 0 1 3 0v7.5c0 4-2.5 7-6.2 7C7.4 20.5 5 18 5 14.5V12a1.4 1.4 0 0 1 3 0" />
    </>
  ),
  spark: (
    <>
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9Z" />
      <path d="M18 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8Z" />
    </>
  ),
  camera: (
    <>
      <path d="M3 8.5h3.5L8 6h8l1.5 2.5H21v11H3Z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </>
  ),
  soundOn: (
    <>
      <path d="M4 9.5h3.5L12 5.5v13L7.5 14.5H4Z" />
      <path d="M15.5 9a4.5 4.5 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />
    </>
  ),
  soundOff: (
    <>
      <path d="M4 9.5h3.5L12 5.5v13L7.5 14.5H4Z" />
      <path d="M16 10l5 4M21 10l-5 4" />
    </>
  ),
  // Was a bare "⚙" (U+2699 with no variation selector), which some platforms
  // resolve to the full-colour emoji gear and some to a text glyph — the same
  // button looked different on iOS and Android.
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4 5.3 5.3" />
    </>
  ),
};

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, "name" | "title"> {
  name: IconName;
  /** Rendered square size in px. 22 suits the 48px .icon-chip; 16 suits inline text. */
  size?: number;
  /**
   * Accessible name for an icon-only control. Declared explicitly because React's
   * SVGProps has no `title` attribute — the accessible name for an SVG comes from
   * a child `<title>` element, not a prop — so this is rendered as one below.
   */
  title?: string;
}

/**
 * Line icon, stroked in `currentColor`.
 *
 * Decorative by default (`aria-hidden`) because every place these are used
 * already has a real text label beside it — announcing "trophy" after the label
 * "Personal record" is noise for a screen reader. Pass a `title` for the rare
 * icon-only control (the feedback FAB, the mute toggle) and it becomes an
 * `img`-role element with an accessible name instead.
 */
export default function Icon({ name, size = 22, title, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      focusable="false"
      {...rest}
    >
      {title ? <title>{title}</title> : null}
      {PATHS[name]}
    </svg>
  );
}
