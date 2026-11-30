import type { PropsWithChildren, ReactNode } from "react";
import { ScreenActivityProvider } from "@rsvp/query-hooks";
import { useScreenFocused } from "./screen-arrival";

/**
 * M1: a screen the stack keeps behind the current one stops polling (see `ScreenActivityProvider`). Every route that loads its screen
 * through `lazyScreen` goes through here, so the whole signed-in app follows the rule without each screen opting in. Focus is the
 * navigator's (`useScreenFocused`), the same signal that moves the screen reader's focus on arrival.
 */
export function ScreenFocusGate({ children }: PropsWithChildren): ReactNode {
  return <ScreenActivityProvider active={useScreenFocused().focused}>{children}</ScreenActivityProvider>;
}
