/**
 * A theme library piece's forms that reach the store (plan 5.3 of docs/themes-library-plan.ar.md). As the library
 * made them a form goes nowhere: it only says "thanks". The owner picks one in the editor and says where it goes:
 * the store's newsletter list, or its messages. Any store: each has both (the same two the shop's own forms use:
 * pageTree/FormView.tsx), so nothing is set up, and what was typed reaches the store the page belongs to.
 *
 * A form is named by its place among the piece's own elements, as a part's look, link and picture are
 * (selectionParts.ts: "~div.1.main.1.form.1"): a form of the piece, or a box that holds its boxes to type in and
 * its button (a sign-up made of an input and a button, with no form around them).
 *
 * What was typed is read from the boxes as they are (the piece keeps drawing them): an email by its kind or its
 * words ("Email", "البريد"), a phone, a name, a message; anything else goes with the message under its own label,
 * so nothing a visitor typed is lost. Once the store has taken it, the piece's own way runs (it empties its boxes
 * and says its thanks): never before, so a visitor is told "sent" only when it was.
 */
import { domPartSelector } from "../pageTree/selectionParts";
import { formWords } from "../pageTree/formSpec";
import type { TreeLang } from "../pageTree/tree";
import { submitContactMessage } from "../lib/contactForm";
import { tellLibNote as tell } from "./note";

/** Where a form goes, and what the visitor is told once it is taken (in the page's language; none: the shop's own words). */
export type LibForm = { to: "newsletter" | "contact"; done: string };

/** At most this many in a piece (the server's LIB_FORMS_LIMIT). */
const LIMIT = 20;

/** The owner's forms as the page keeps them (`say`: the words in this page's language). */
export function libFormsOf(raw: unknown, say: (v: unknown) => unknown): Record<string, LibForm> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: Record<string, LibForm> = {};
  for (const [path, v] of Object.entries(raw as Record<string, unknown>).slice(0, LIMIT)) {
    if (!domPartSelector(path) || !v || typeof v !== "object") continue;
    const to = (v as { to?: unknown }).to;
    if (to !== "newsletter" && to !== "contact") continue;
    const done = say((v as { done?: unknown }).done);
    out[path] = { to, done: typeof done === "string" ? done.trim().slice(0, 200) : "" };
  }
  return Object.keys(out).length ? out : undefined;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const HINTS: ReadonlyArray<readonly ["email" | "phone" | "subject" | "message" | "name", RegExp]> = [
  // (Its example may be all a box says of itself: "you@example.com".)
  ["email", /e-?mail|@|بريد|[إاأ]يميل|מייל|דוא/],
  ["phone", /phone|\btel\b|mobile|whats|جوال|هاتف|موبايل|تلفون|واتس|טלפון|נייד/],
  ["subject", /subject|topic|موضوع|נושא/],
  ["message", /message|comment|\bnotes?\b|details|tell us|how can|رسال|ملاحظ|تفاصيل|הודעה|הערות/],
  ["name", /name|اسم|שם/],
];
const clean = (s: string) => s.replace(/[*:：]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);

/** What a box to type in is called on the page: its own label, the words that hold it, or the words just before it. */
function labelOf(el: Element): string {
  const own = el.getAttribute("aria-label") || el.getAttribute("placeholder") || "";
  if (own.trim()) return clean(own);
  const id = el.getAttribute("id");
  const named = id ? el.ownerDocument.querySelector(`label[for="${CSS.escape(id)}"]`) : null;
  const held = (named ?? el.closest("label"))?.textContent ?? "";
  if (held.trim()) return clean(held);
  const before = el.previousElementSibling ?? el.parentElement?.previousElementSibling ?? null;
  const said = before && !before.querySelector("input,textarea,select") ? before.textContent ?? "" : "";
  return clean(said) || clean(el.getAttribute("name") ?? "");
}

/** What a visitor typed into a form (or a box that holds one's parts), as the store's messages and newsletter take it. */
export type LibFormRead = {
  name?: string; email?: string; phone?: string; subject?: string; message?: string;
  /** Everything else typed, by what its box is called. */
  fields: Record<string, string>;
  /** Everything typed, by what its box is called (a message with no words of its own is sent as these). */
  all: Record<string, string>;
  /** The box an email goes in (to go back to when it's wrong), and the first box. */
  emailBox: HTMLElement | null;
  first: HTMLElement | null;
};
export function readLibForm(scope: Element): LibFormRead {
  const out: LibFormRead = { fields: {}, all: {}, emailBox: null, first: null };
  const keep = (map: Record<string, string>, label: string, value: string) => {
    let key = label || "Field";
    for (let n = 2; key in map; n++) key = `${label || "Field"} ${n}`;
    map[key] = value;
  };
  for (const el of scope.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input,textarea,select")) {
    const type = el instanceof HTMLInputElement ? el.type : el.localName;
    if (el.disabled || /^(hidden|submit|button|reset|image|file|password)$/.test(type)) continue;
    const label = labelOf(el);
    const hint = [el.getAttribute("name"), el.getAttribute("id"), el.getAttribute("autocomplete"), label].filter(Boolean).join(" ").toLowerCase();
    const kind = type === "email" ? "email" : type === "tel" ? "phone" : el instanceof HTMLTextAreaElement ? "message" : HINTS.find(([, re]) => re.test(hint))?.[0];
    if (!out.first && !/^(checkbox|radio)$/.test(type)) out.first = el;
    if (kind === "email" && !out.emailBox) out.emailBox = el;
    let value: string;
    if (type === "checkbox" || type === "radio") {
      if (!(el as HTMLInputElement).checked) continue;
      value = type === "radio" && el.value && el.value !== "on" ? el.value : "✓";
    } else if (el instanceof HTMLSelectElement) value = el.value ? (el.selectedOptions[0]?.textContent ?? el.value).trim() : "";
    else value = el.value.trim();
    if (!value) continue;
    value = value.slice(0, kind === "message" ? 5000 : 200);
    keep(out.all, label, value);
    if (kind && /^(text|email|tel|search|url|textarea)$/.test(type) && out[kind] === undefined) out[kind] = value;
    else keep(out.fields, label, value);
  }
  return out;
}

/**
 * The piece on the page (`host`, LibBlock's box) with the owner's forms: a form sent (its button pressed, Enter in
 * one of its boxes) goes to the store, and the visitor is told so in a line at the foot of the screen (the piece's
 * own layout is left alone). In the editor's frame (`studio`) nothing is sent. Returns how to undo it all.
 */
export function wireLibForms(host: HTMLElement, forms: Readonly<Record<string, LibForm>>, studio: boolean, lang: TreeLang): () => void {
  const owner = host.closest("[data-tree-node]") ?? host;
  const wanted = Object.entries(forms).flatMap(([path, form]) => {
    const sel = domPartSelector(path);
    return sel ? [[sel, form] as const] : [];
  });
  if (!wanted.length) return () => {};
  const w = formWords(lang);
  // The forms as they are now: a piece draws some of them late (a window that opens), and again as it's used.
  const found = () => wanted.flatMap(([sel, form]) => {
    const el = owner.querySelector(sel);
    return el && host.contains(el) ? [[el, form] as const] : [];
  });
  /** The owner's form that `inner` belongs to: the innermost one that holds it. */
  const boundTo = (inner: Element) => {
    let best: readonly [Element, LibForm] | null = null;
    for (const hit of found()) if (hit[0].contains(inner) && (!best || best[0].contains(hit[0]))) best = hit;
    return best;
  };

  let busy = false;
  // The piece's own way with its form, run by this once the store has taken it: let through.
  let passing = false;
  async function take(e: Event, form: LibForm, scope: Element, again: () => void) {
    // The piece's own "thanks" waits for the store's answer.
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    if (studio) return tell(w.inShop, "ok");
    const read = readLibForm(scope);
    const lone = Object.keys(read.all).length === 1 ? Object.values(read.all)[0] : undefined;
    const back = (text: string, box: HTMLElement | null) => { tell(text, "bad"); box?.focus(); };
    busy = true;
    try {
      if (form.to === "newsletter") {
        const email = read.email ?? lone ?? "";
        if (!EMAIL.test(email)) return back(email ? w.email : w.needed, read.emailBox ?? read.first);
        tell(w.sending, "wait");
        const res = await fetch("/api/newsletter/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, source: "library_form" }) });
        if (!res.ok) return tell(res.status === 429 ? w.busy : w.other, "bad");
      } else {
        if (read.email && !EMAIL.test(read.email)) return back(w.email, read.emailBox);
        if (!Object.keys(read.all).length) return back(w.needed, read.first);
        // The store answers a message: it says where to.
        if (!read.email && !read.phone) return back(w.reach, read.emailBox ?? read.first);
        tell(w.sending, "wait");
        // A form with no message of its own (a booking, a call back) is sent as what was typed, box by box.
        const fields = read.message || read.subject ? read.fields : read.all;
        await submitContactMessage({ name: read.name?.slice(0, 200), email: read.email, phone: read.phone?.slice(0, 50), subject: read.subject, message: read.message, ...(Object.keys(fields).length ? { fields } : {}), pageUrl: location.href.slice(0, 2000), source: "library_form" });
      }
    } catch {
      return tell(w.other, "bad");
    } finally {
      busy = false;
    }
    tell(form.done || (form.to === "newsletter" ? w.subscribed : w.thanks), "ok");
    // The piece's own way now: it empties its boxes and says its thanks. A form with no way of its own is emptied here.
    passing = true;
    try { again(); } finally { passing = false; }
    window.setTimeout(() => { if (scope instanceof HTMLFormElement && scope.isConnected && Object.keys(readLibForm(scope).all).length) scope.reset(); }, 60);
  }

  const submit = (e: Event) => {
    if (passing || !(e.target instanceof HTMLFormElement) || !host.contains(e.target)) return;
    const f = e.target;
    // The form itself, a box around it, or a part of it the owner picked.
    const hit = boundTo(f) ?? found().find(([el]) => f.contains(el)) ?? null;
    if (hit) void take(e, hit[1], f, () => f.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  };
  /** A box with no form around its parts: the first box to type in, if it holds any. */
  const loose = (el: Element, inner: Element) => (inner.closest("form") && host.contains(inner.closest("form")) ? null : el.querySelector<HTMLElement>("input:not([type=hidden]):not([type=checkbox]):not([type=radio]),textarea,select"));
  const click = (e: MouseEvent) => {
    if (passing || !(e.target instanceof Element)) return;
    const btn = e.target.closest<HTMLElement>("button,[role='button'],input[type='submit'],input[type='button'],a");
    const hit = btn && host.contains(btn) ? boundTo(btn) : null;
    if (!btn || !hit) return;
    const first = loose(hit[0], btn);
    // Its send button comes after its boxes (what is before them is the piece's own: a tab, a close).
    if (first && first.compareDocumentPosition(btn) & Node.DOCUMENT_POSITION_FOLLOWING) void take(e, hit[1], hit[0], () => btn.click());
  };
  const key = (e: KeyboardEvent) => {
    if (passing || e.key !== "Enter" || !(e.target instanceof HTMLInputElement) || /^(checkbox|radio|submit|button)$/.test(e.target.type)) return;
    const box = e.target;
    const hit = host.contains(box) ? boundTo(box) : null;
    if (hit && loose(hit[0], box)) void take(e, hit[1], hit[0], () => box.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })));
  };
  owner.addEventListener("submit", submit, true);
  owner.addEventListener("click", click as EventListener, true);
  owner.addEventListener("keydown", key as EventListener, true);
  return () => {
    owner.removeEventListener("submit", submit, true);
    owner.removeEventListener("click", click as EventListener, true);
    owner.removeEventListener("keydown", key as EventListener, true);
  };
}
