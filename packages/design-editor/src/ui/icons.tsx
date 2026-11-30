import type { ReactNode } from "react";

/** One set of uniform 1.5 px strokes (DESIGN.md: no glyphs or emoji as icons). Decorative: the button's text names it. */
const draw = (children: ReactNode) => function Icon({ size = 18 }: { readonly size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>;
};

export const UndoIcon = draw(<><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></>);
export const RedoIcon = draw(<><path d="m15 14 5-5-5-5" /><path d="M20 9H10a6 6 0 0 0 0 12h3" /></>);
export const PhoneIcon = draw(<><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M11 18.5h2" /></>);
export const DesktopIcon = draw(<><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M9 20h6M12 16v4" /></>);
export const CheckIcon = draw(<path d="m5 12.5 4.5 4.5L19 7.5" />);
export const AlertIcon = draw(<><path d="M12 4 2.5 20h19L12 4Z" /><path d="M12 10v4.5M12 17.5v.01" /></>);
export const SlidersIcon = draw(<><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></>);
export const LayersIcon = draw(<><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 13 9 5 9-5" /></>);
export const LockIcon = draw(<><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>);
export const ClockIcon = draw(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>);
export const DotIcon = draw(<circle cx="12" cy="12" r="4" fill="currentColor" />);
/** An open ring: it turns while the draft is being saved (a still ring under reduced motion). */
export const SpinnerIcon = draw(<path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5" />);
export const EyeOffIcon = draw(<><path d="M3 3l18 18" /><path d="M10.6 6.2A9.6 9.6 0 0 1 12 6c5 0 8.5 4.2 9.5 6-.4.8-1.3 2.1-2.6 3.3M6.6 7.7C4.6 9 3.3 10.8 2.5 12c1 1.8 4.5 6 9.5 6 1.5 0 2.8-.4 4-.9" /><path d="M9.9 10a3 3 0 0 0 4.1 4.1" /></>);
export const BackIcon = draw(<><path d="M19 12H5" /><path d="m11 18-6-6 6-6" /></>);
/** The tools of the phone's bottom bar (M6): one drawn mark per tool, beside its name (never instead of it). */
export const TemplateIcon = draw(<><rect x="4" y="3.5" width="16" height="17" rx="1.5" /><path d="M4 9h16M10 9v11.5" /></>);
export const PaletteIcon = draw(<><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.3-1.2-1.6-1.2-2.8 0-1 .8-1.6 1.8-1.6H17a3.5 3.5 0 0 0 3.5-3.5c0-4-3.8-7.4-8.5-7.4Z" /><circle cx="8" cy="11" r="1" /><circle cx="11" cy="7.5" r="1" /><circle cx="15.5" cy="8.5" r="1" /></>);
export const TypeIcon = draw(<><path d="M5 7V5h14v2" /><path d="M12 5v14M9 19h6" /></>);
export const ImageIcon = draw(<><rect x="3.5" y="5" width="17" height="14" rx="1.5" /><circle cx="9" cy="10" r="1.6" /><path d="m4 17 5-4.5 3.5 3 2.5-2 5 4" /></>);
export const TextIcon = draw(<><path d="M4 6.5h16M4 11h16M4 15.5h10M4 20h7" /></>);
export const SectionsIcon = draw(<><rect x="4" y="4" width="16" height="5" rx="1" /><rect x="4" y="11" width="16" height="4" rx="1" /><path d="M4 19h16" /></>);
export const SendIcon = draw(<><path d="M20.5 3.5 10 14" /><path d="m20.5 3.5-6.5 17-4-6.5-6.5-4 17-6.5Z" /></>);
export const ChevronDownIcon = draw(<path d="m6 9.5 6 6 6-6" />);
