/**
 * The editor's model and saving without any DOM, CSS or code sanitiser: the reducer, the document operations, the gifts guard,
 * the autosaver and publishing. The native editor of the phone imports this entry; the web editor (`./ui`) is built on the same
 * modules, so both apply the same operations to the same document. Nothing here may import `react-dom`, a stylesheet, `postcss`
 * or `parse5` (a test walks the imports).
 */
export * from "./model/guards.js";
export * from "./model/history.js";
export * from "./model/ops.js";
export * from "./model/state.js";
export * from "./model/basic.js";
export * from "./model/palettes.js";
export * from "./save/autosave.js";
export * from "./save/versions.js";
export * from "./save/publish.js";
