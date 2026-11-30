import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useBasicSections, type BasicSources } from "./basic-panel.js";
import { useEditor } from "./editor-context.js";
import { ChevronDownIcon, ImageIcon, PaletteIcon, SectionsIcon, SendIcon, SlidersIcon, TemplateIcon, TextIcon, TypeIcon } from "./icons.js";

/** The tools of the Basic level, in the order a host usually goes: the look first, the words after, publishing last. */
export const TOOLS = ["template", "colours", "fonts", "photos", "texts", "sections", "style", "publish"] as const;
export type ToolId = (typeof TOOLS)[number];

const key = (name: string): string => `designEditor.tools.${name}`;

/** The mark of each tool in the phone's bottom bar, always beside its name. */
const ICONS: Readonly<Record<ToolId, () => ReactNode>> = {
  template: () => <TemplateIcon size={22} />, colours: () => <PaletteIcon size={22} />, fonts: () => <TypeIcon size={22} />, photos: () => <ImageIcon size={22} />,
  texts: () => <TextIcon size={22} />, sections: () => <SectionsIcon size={22} />, style: () => <SlidersIcon size={22} />, publish: () => <SendIcon size={22} />
};

/**
 * The phone's sheet has two heights, never more than half the screen (M6): «half» (the default: room for the controls) and «low» (more
 * invitation in view). Dragging the handle moves between them; dragging down from «low» folds the sheet.
 */
export type SheetSize = "half" | "low";
/** How far (CSS px) the handle must travel before a drag counts: shorter is a tap. */
const DRAG_STEP = 40;

const isTyping = (node: Element | null): boolean => node instanceof HTMLTextAreaElement || (node instanceof HTMLInputElement && !["color", "checkbox", "radio", "range", "button", "file"].includes(node.type)) || (node instanceof HTMLElement && node.isContentEditable);

export interface ToolPanelProps extends BasicSources {
  /** The open tool, or null when the sheet is folded (phone: the invitation takes the whole screen but the tool bar). */
  readonly active: ToolId | null;
  readonly onActive: (tool: ToolId | null) => void;
  /** Phone layout: the tool bar sits at the bottom, under a sheet that the open tool fills; tapping the open tool folds it. */
  readonly dock: boolean;
  /** The contrast list, shown with the colours. */
  readonly contrast: ReactNode;
  /** Publishing and the history of versions, or null when the editor only keeps the draft. */
  readonly publish: ReactNode;
  /** Extra panels of later editor levels, under «Estilo». */
  readonly extra?: ReactNode;
  /** Phone: the Basic / Advanced switch, which does not fit the bar there; it heads «Estilo» (Advanced puts it back in the bar). */
  readonly levels?: ReactNode;
  /** Bumped when something outside the tab bar opened a tool (the bar's «Publicar»): the focus goes into that tool, never to the page. */
  readonly focusRequest?: number;
  /** Phone: the sheet's height (M6) and who changes it. */
  readonly size?: SheetSize;
  readonly onSize?: (size: SheetSize) => void;
}

/**
 * The Basic level as a set of tools (Canva-like): one bar of tabs and the open tool's controls beside the invitation (wide) or in
 * a sheet over the tab bar (phone), so the invitation stays in view while it changes. Every tool stays mounted while hidden: a
 * text being typed, a list already loaded or an upload in progress survive switching tools.
 */
export function ToolPanel({ active, onActive, dock, contrast, publish, extra, levels, focusRequest = 0, size = "half", onSize, ...sources }: ToolPanelProps) {
  const { t } = useEditor();
  const sections = useBasicSections(sources);
  const base = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const sheet = useRef<HTMLDivElement | null>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  /** Phone: which ends of the tool strip hide tools, so the strip shows a fade there (a cut-off «Text…» alone does not say «more»). */
  const [more, setMore] = useState<{ readonly start: boolean; readonly end: boolean }>({ start: false, end: false });
  const measure = useCallback(() => {
    const node = stripRef.current;
    if (!node) return;
    const next = { start: node.scrollLeft > 1, end: node.scrollLeft + node.clientWidth < node.scrollWidth - 1 };
    setMore((last) => (last.start === next.start && last.end === next.end ? last : next));
  }, []);
  useEffect(() => {
    measure();
    if (typeof ResizeObserver === "undefined" || !stripRef.current) return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(stripRef.current);
    return () => observer.disconnect();
  }, [measure, dock]);
  // The open tool's tab is brought into view in the strip (it may be one of the hidden ones).
  useEffect(() => {
    const index = TOOLS.findIndex((tool) => tool === active);
    tabs.current[index]?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [active]);
  // Each tool opens at its top, not where the previous one was scrolled to.
  useEffect(() => { if (sheet.current) sheet.current.scrollTop = 0; }, [active]);
  const panelRefs = useRef(new Map<ToolId, HTMLDivElement>());
  // Only a new request moves the focus (not every change of tool): the last one handled is remembered.
  const handled = useRef(0);
  useEffect(() => {
    if (focusRequest === handled.current || active === null) return;
    handled.current = focusRequest;
    // Without scrolling: the panel already starts at the top of the sheet, right under its sticky head.
    panelRefs.current.get(active)?.focus({ preventScroll: true });
  }, [focusRequest, active]);
  const tools = TOOLS.filter((tool) => tool !== "publish" || publish !== null);
  /**
   * Phone (M6): «Publicar» is the bar's own button, so the bottom bar keeps the seven tools that change the invitation, each wide
   * enough for its mark and its whole name. Its panel is still here, opened from the bar.
   */
  const strip = dock ? tools.filter((tool) => tool !== "publish") : tools;
  /** Folding hides the button that folded: the focus goes back to the open tool's tab (the bar's «Publicar» for publishing), which stays on screen. */
  const fold = (): void => {
    const index = strip.findIndex((tool) => tool === active);
    onActive(null);
    if (index >= 0) { tabs.current[index]?.focus(); return; }
    // The bar's «Publicar» comes back with the fold: it gets the focus once it is on screen again.
    const shell = stripRef.current?.closest(".de-shell");
    window.requestAnimationFrame(() => shell?.querySelector<HTMLElement>("[data-testid='open-publish']")?.focus());
  };
  // Phone: the handle is dragged (finger, pen or mouse) or tapped; a drag moves the sheet with the finger and then settles on a height.
  const drag = useRef<{ readonly id: number; readonly y: number; moved: number; captured: boolean } | null>(null);
  /** A drag that just ended: the click the browser sends after it is not a tap. */
  const dragged = useRef(false);
  const [offset, setOffset] = useState(0);
  const onGrabDown = (event: PointerEvent<HTMLElement>): void => {
    if (!dock || (event.target as Element).closest(".de-sheet-fold")) return;
    dragged.current = false;
    drag.current = { id: event.pointerId, y: event.clientY, moved: 0, captured: false };
  };
  const onGrabMove = (event: PointerEvent<HTMLElement>): void => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    current.moved = event.clientY - current.y;
    if (!current.captured && Math.abs(current.moved) > 6) { current.captured = true; event.currentTarget.setPointerCapture?.(event.pointerId); }
    if (!current.captured) return;
    // Down follows the finger; up only a little (the sheet never grows past half the screen).
    setOffset(current.moved > 0 ? current.moved : Math.max(current.moved, -24) / 2);
  };
  const settle = (moved: number): void => {
    if (moved > DRAG_STEP) { if (size === "half") onSize?.("low"); else fold(); }
    else if (moved < -DRAG_STEP && size === "low") onSize?.("half");
  };
  const onGrabUp = (event: PointerEvent<HTMLElement>): void => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    setOffset(0);
    if (!current.captured) return;
    dragged.current = true;
    settle(current.moved);
  };
  const onGrabCancel = (): void => { drag.current = null; setOffset(0); };
  // The handle is also a button: a tap (or Enter/Space) switches the height; the arrows move it as a drag would.
  const onGrabKey = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key === "ArrowDown") { event.preventDefault(); settle(DRAG_STEP + 1); }
    else if (event.key === "ArrowUp") { event.preventDefault(); settle(-DRAG_STEP - 1); }
  };
  const onGrabClick = (): void => {
    if (dragged.current) { dragged.current = false; return; }
    onSize?.(size === "half" ? "low" : "half");
  };
  // Escape folds the sheet from anywhere inside it (phone): the invitation comes back whole.
  const onSheetKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (!dock || event.key !== "Escape" || event.defaultPrevented) return;
    event.preventDefault();
    fold();
  };
  // The keyboard (phone): the screen's visible height shrinks when it opens; the field being typed in is brought back into the sheet's view.
  useEffect(() => {
    const viewport = typeof window === "undefined" ? undefined : window.visualViewport;
    if (!dock || active === null) return undefined;
    const reveal = (): void => {
      const focused = window.document.activeElement;
      if (!focused || !sheet.current?.contains(focused) || !isTyping(focused)) return;
      // The whole field (its label too), not only the box being typed in: the host still reads what she is writing.
      const field = focused.closest(".de-field") ?? focused;
      // Then the box itself, in case the whole field is taller than what the keyboard leaves.
      window.requestAnimationFrame(() => { field.scrollIntoView?.({ block: "nearest", inline: "nearest" }); if (field !== focused) focused.scrollIntoView?.({ block: "nearest", inline: "nearest" }); });
    };
    viewport?.addEventListener("resize", reveal);
    window.addEventListener("resize", reveal);
    sheet.current?.addEventListener("focusin", reveal);
    const node = sheet.current;
    return () => { viewport?.removeEventListener("resize", reveal); window.removeEventListener("resize", reveal); node?.removeEventListener("focusin", reveal); };
  }, [dock, active]);
  const panels: Readonly<Record<ToolId, ReactNode>> = {
    template: sections.template ?? <p className="de-hint">{t(key("noTemplates"))}</p>,
    colours: <>{sections.colours}{contrast}</>,
    fonts: sections.fonts,
    photos: <>{sections.photos}{sections.drawings}</>,
    texts: sections.texts,
    sections: <>{sections.sections}{sections.giftsNote}</>,
    style: <>{levels ? <div className="de-levels"><p className="de-hint">{t(key("levelsHint"))}</p>{levels}</div> : null}{sections.spacing}{sections.look}{extra}</>,
    publish
  };
  const pick = (tool: ToolId): void => onActive(dock && active === tool ? null : tool);
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number): void => {
    const last = strip.length - 1;
    const to = event.key === "ArrowRight" || event.key === "ArrowDown" ? (index === last ? 0 : index + 1)
      : event.key === "ArrowLeft" || event.key === "ArrowUp" ? (index === 0 ? last : index - 1)
      : event.key === "Home" ? 0 : event.key === "End" ? last : -1;
    const next = strip[to];
    if (next === undefined) return;
    event.preventDefault();
    onActive(next);
    tabs.current[to]?.focus();
  };
  const stop = active !== null && strip.includes(active) ? active : strip[0];
  const titleId = `${base}-sheet-title`;
  return (
    <aside className="de-toolpanel" data-dock={dock} data-open={active !== null} aria-label={t(key("label"))}>
      <div className="de-tabs" role="tablist" ref={stripRef} onScroll={measure} data-more-start={more.start} data-more-end={more.end} data-count={strip.length} aria-label={t(key("label"))} aria-orientation="horizontal">
        {strip.map((tool, index) => (
          <button key={tool} ref={(node) => { tabs.current[index] = node; }} type="button" role="tab" id={`${base}-tab-${tool}`} aria-controls={`${base}-panel-${tool}`}
            aria-selected={active === tool} tabIndex={tool === stop ? 0 : -1} data-tool={tool} className="de-tab"
            onClick={() => pick(tool)} onKeyDown={(event) => onKeyDown(event, index)}>
            {dock ? <>{ICONS[tool]()}<span className="de-tab-label">{t(key(tool))}</span></> : t(key(tool))}
          </button>
        ))}
      </div>
      <div className="de-sheet" ref={sheet} hidden={active === null} data-size={dock ? size : undefined} onKeyDown={onSheetKey} style={dock && offset !== 0 ? { transform: `translateY(${offset}px)` } : undefined}>
        {dock && active !== null ? (
          <div className="de-sheet-head" onPointerDown={onGrabDown} onPointerMove={onGrabMove} onPointerUp={onGrabUp} onPointerCancel={onGrabCancel}>
            {/* The handle (44 pt tall, the whole middle of the head): drag it, tap it or use the arrows to change the sheet's height. The tool's
                name is drawn over it and lets the touch through. The tool's own section keeps the real heading; this only repeats its name
                (and names the publishing panel, which has no tab here). */}
            <button type="button" className="de-grab" aria-label={t(key("grab"))} aria-describedby={`${base}-grab-hint`} onClick={onGrabClick} onKeyDown={onGrabKey}>
              <span className="de-grab-pill" aria-hidden="true" />
            </button>
            <p className="de-sheet-title" id={titleId} aria-hidden={strip.includes(active) ? true : undefined}>{t(key(active))}</p>
            <span id={`${base}-grab-hint`} hidden>{t(key("sheetHint"))}</span>
            <button type="button" className="de-btn de-btn--icon de-sheet-fold" aria-label={t(key("fold"))} title={t(key("fold"))} onClick={fold}><ChevronDownIcon size={22} /></button>
          </div>
        ) : null}
        {tools.map((tool) => {
          // A tool without a tab (the phone's «Publicar») is a named region, not a tab panel.
          const tabbed = strip.includes(tool);
          return (
            <div key={tool} role={tabbed ? "tabpanel" : "region"} id={`${base}-panel-${tool}`} {...(tabbed ? { "aria-labelledby": `${base}-tab-${tool}` } : { "aria-labelledby": titleId })} hidden={active !== tool} className="de-tabpanel de-basic" data-tool={tool} tabIndex={0} ref={(node) => { if (node) panelRefs.current.set(tool, node); else panelRefs.current.delete(tool); }}>
              {panels[tool]}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
