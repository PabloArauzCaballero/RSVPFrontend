/**
 * V53 · why the server refused a save or a publish, in the host's words. The editor's own sentence for a code it knows (the save
 * notice's `notice.code.*`, then the guard's `refusal.*`), otherwise the general sentence the caller names. The server's code is
 * only a key to look up: it never reaches the screen. The web editor and the phone's native editor both read refusals through here.
 */
export function refusalWords(code: string | undefined, t: (key: string) => string, fallbackKey: string): string {
  for (const wanted of code ? [`designEditor.notice.code.${code}`, `designEditor.refusal.${code}`] : []) {
    const text = t(wanted);
    if (text !== wanted) return text;
  }
  return t(fallbackKey);
}
