/**
 * What a theme library piece tells the visitor of the store's answer (a form taken, a product put in the bag): one
 * line at the foot of the screen for the whole page (two pieces share it), read aloud as it changes. The piece's own
 * layout is left alone.
 */
let line: HTMLElement | null = null;
let hide = 0;

export function tellLibNote(text: string, kind: "ok" | "bad" | "wait") {
  if (!line?.isConnected) {
    line = document.createElement("div");
    line.setAttribute("role", "status");
    line.setAttribute("aria-live", "polite");
    line.setAttribute("data-lx-note", "");
    line.dir = "auto";
    Object.assign(line.style, { position: "fixed", insetInline: "0", bottom: "24px", marginInline: "auto", width: "fit-content", maxWidth: "min(92vw, 520px)", zIndex: "2147483000", padding: "12px 18px", borderRadius: "14px", font: "500 15px/1.4 system-ui, sans-serif", color: "#fff", boxShadow: "0 12px 40px rgba(0,0,0,.28)", textAlign: "center", pointerEvents: "none" });
    document.body.append(line);
  }
  line.textContent = text;
  line.dataset.kind = kind;
  line.style.background = kind === "bad" ? "#9f1239" : "#111827";
  line.hidden = false;
  window.clearTimeout(hide);
  if (kind !== "wait") hide = window.setTimeout(() => { if (line) line.hidden = true; }, 7000);
}
