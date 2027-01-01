import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useBasicSections, type BasicSources } from "./basic-panel.js";
import { useEditor } from "./editor-context.js";

/** The tools of the Basic level, in the order a host usually goes: the look first, the words after, publishing last. */
export const TOOLS = ["template", "colours", "fonts", "photos", "texts", "sections", "style", "publish"] as const;
export type ToolId = (typeof TOOLS)[number];

const key = (name: string): string => `designEditor.tools.${name}`;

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
}

/**
 * The Basic level as a set of tools (Canva-like): one bar of tabs and the open tool's controls beside the invitation (wide) or in
 * a sheet over the tab bar (phone), so the invitation stays in view while it changes. Every tool stays mounted while hidden: a
 * text being typed, a list already loaded or an upload in progress survive switching tools.
 */
export function ToolPanel({ active, onActive, dock, contrast, publish, extra, levels, focusRequest = 0, ...sources }: ToolPanelProps) {
  const { t } = useEditor();
  const sections = useBasicSections(sources);
  const base = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const sheet = useRef<HTMLDivElement | null>(null);
  const strip = useRef<HTMLDivElement | null>(null);
  /** Phone: which ends of the tool strip hide tools, so the strip shows a fade there (a cut-off «Text…» alone does not say «more»). */
  const [more, setMore] = useState<{ readonly start: boolean; readonly end: boolean }>({ start: false, end: false });
  const measure = useCallback(() => {
    const node = strip.current;
    if (!node) return;
    const next = { start: node.scrollLeft > 1, end: node.scrollLeft + node.clientWidth < node.scrollWidth - 1 };
    setMore((last) => (last.start === next.start && last.end === next.end ? last : next));
  }, []);
  useEffect(() => {
    measure();
    if (typeof ResizeObserver === "undefined" || !strip.current) return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(strip.current);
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
    panelRefs.current.get(active)?.focus();
  }, [focusRequest, active]);
  /** Folding hides the button that folded: the focus goes back to the open tool's tab, which stays on screen. */
  const fold = (): void => {
    const index = tools.findIndex((tool) => tool === active);
    tabs.current[index]?.focus();
    onActive(null);
  };
  const tools = TOOLS.filter((tool) => tool !== "publish" || publish !== null);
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
    const last = tools.length - 1;
    const to = event.key === "ArrowRight" || event.key === "ArrowDown" ? (index === last ? 0 : index + 1)
      : event.key === "ArrowLeft" || event.key === "ArrowUp" ? (index === 0 ? last : index - 1)
      : event.key === "Home" ? 0 : event.key === "End" ? last : -1;
    const next = tools[to];
    if (next === undefined) return;
    event.preventDefault();
    onActive(next);
    tabs.current[to]?.focus();
  };
  const stop = active ?? tools[0];
  return (
    <aside className="de-toolpanel" data-dock={dock} data-open={active !== null} aria-label={t(key("label"))}>
      <div className="de-tabs" role="tablist" ref={strip} onScroll={measure} data-more-start={more.start} data-more-end={more.end} aria-label={t(key("label"))} aria-orientation="horizontal">
        {tools.map((tool, index) => (
          <button key={tool} ref={(node) => { tabs.current[index] = node; }} type="button" role="tab" id={`${base}-tab-${tool}`} aria-controls={`${base}-panel-${tool}`}
            aria-selected={active === tool} tabIndex={tool === stop ? 0 : -1} data-tool={tool} className="de-tab"
            onClick={() => pick(tool)} onKeyDown={(event) => onKeyDown(event, index)}>
            {t(key(tool))}
          </button>
        ))}
      </div>
      <div className="de-sheet" ref={sheet} hidden={active === null}>
        {dock && active !== null ? (
          <div className="de-sheet-head">
            {/* The tool's own section keeps the real heading; this one only repeats its name on screen. */}
            <p className="de-sheet-title" aria-hidden="true">{t(key(active))}</p>
            <button type="button" className="de-btn de-btn--small" onClick={fold}>{t(key("fold"))}</button>
          </div>
        ) : null}
        {tools.map((tool) => (
          <div key={tool} role="tabpanel" id={`${base}-panel-${tool}`} aria-labelledby={`${base}-tab-${tool}`} hidden={active !== tool} className="de-tabpanel de-basic" data-tool={tool} tabIndex={0} ref={(node) => { if (node) panelRefs.current.set(tool, node); else panelRefs.current.delete(tool); }}>
            {panels[tool]}
          </div>
        ))}
      </div>
    </aside>
  );
}
