/**
 * A whole part of the page's words at once (the API's /admin/ai-pages/section, behind the store's "page writer"
 * switch): every heading, text, button and other piece of words in the element picked, or in the whole page,
 * written anew about something, made better or shorter, or put into another of the shop's languages, so they go
 * together. Each piece is shown before and after with a tick, and only the ticked ones go on the page, in one
 * step that can be undone.
 *
 * The pieces are found by shared/wordPieces.ts and sent in calls of at most SECTION_BATCH; `ask` makes one call
 * (the studio passes the API's).
 */
import { useMemo, useState } from "react";
import type { Lang } from "../lib/lang";
import type { PageTreeNode } from "../api/pages.api";
import type { SectionWordsAnswer, SectionWordsBody } from "../api/ai.api";
import { nodesIn, pieceKey, pieceKind, piecesFor, wordBatches, wordPieces, type SectionAction, type WordPath } from "../../../shared/wordPieces";
import { AiOffNote, LANG_WORD } from "./AiWordsCard";
import { say } from "./say";

export type SectionPick = { node: string; path: WordPath; text: string };
type Row = { key: string; node: string; kind: string; path: WordPath; before: string; from?: string; after: string; on: boolean };
type Result = { action: SectionAction; to: Lang; rows: Row[]; left: Record<string, number> };

const btn = "rounded-lg bg-white/6 px-2 py-1 text-xs hover:bg-white/10 disabled:opacity-40";
const input = "w-full min-w-0 rounded-md border border-white/10 bg-surface-925 px-1.5 py-1 text-xs text-white";
/** What a piece is, in the list. */
const KIND_WORD: Record<string, string> = {
  heading: "عنوان|Heading|כותרת",
  text: "نص|Text|טקסט",
  button: "زر|Button|כפתור",
  alt: "وصف الصورة|Picture's description|תיאור התמונה",
  title: "عنوان|Title|כותרת",
  subtitle: "سطر تحت العنوان|Subtitle|כותרת משנה",
  q: "سؤال|Question|שאלה",
  a: "جواب|Answer|תשובה",
  cta: "زر|Button|כפתור",
  label: "تسمية|Label|תווית",
  note: "ملاحظة|Note|הערה",
  caption: "شرح|Caption|כיתוב",
  quote: "اقتباس|Quote|ציטוט",
  name: "اسم|Name|שם",
};
/** Why pieces came back as they were. */
const LEFT_WORD: Record<string, string> = {
  picture: "وصف صورة (بيترجم بس)|a picture's description (only translated)|תיאור תמונה (רק מתורגם)",
  empty: "ما رجعله كلام|no words came back|לא חזרו מילים",
  same: "ما تغيّر|unchanged|לא השתנה",
  format: "ضاع تنسيقه فتركناه متل ما هو|its formatting got lost, so it was left as it was|העיצוב אבד ולכן הושאר",
  refused: "ما بيركب بمكانه|doesn't fit its place|לא מתאים למקומו",
};
const kindWord = (k: string) => (KIND_WORD[k] ? say(KIND_WORD[k]) : k);
/** Whose words and what they are: "Hero heading · Heading", or "Heading" once when the element has no name of its own. */
const whoWhat = (who: string, kind: string) => (who === kindWord(kind) ? who : `${who} · ${kindWord(kind)}`);

export function AiSectionCard({ part, page, lang, others, status, busy, ask, nameOf, onApply, onClose }: {
  /** The element picked, with what is in it; and the whole page (the other choice). */
  part: PageTreeNode;
  page: PageTreeNode | null;
  /** The language being edited, and the shop's other languages (a translation goes into one of them). */
  lang: Lang;
  others: Lang[];
  /** Whether the store's switch is on: "off" explains where it is, "wait" is still being asked. */
  status: "on" | "off" | "wait";
  busy: boolean;
  /** One call (at most SECTION_BATCH pieces). */
  ask: (body: SectionWordsBody) => Promise<SectionWordsAnswer>;
  /** An element's name in the list. */
  nameOf: (nodeId: string) => string;
  /** The ticked pieces, their words in `to`, in one step. */
  onApply: (picked: SectionPick[], to: Lang) => void;
  onClose: () => void;
}) {
  const [scope, setScope] = useState<"part" | "page">("part");
  const [about, setAbout] = useState("");
  const [to, setTo] = useState<Lang | "">(others[0] ?? "");
  const [missingOnly, setMissingOnly] = useState(false);
  const [working, setWorking] = useState<{ action: SectionAction; done: number; of: number } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [put, setPut] = useState<number | null>(null);
  const whole = Boolean(page && page.id !== part.id);
  const root = scope === "page" && page ? page : part;
  const nodes = useMemo(() => nodesIn(root), [root]);
  const pieces = useMemo(() => wordPieces(nodes), [nodes]);
  const counts = useMemo(() => ({ part: wordPieces(nodesIn(part)).length, page: page ? wordPieces(nodesIn(page)).length : 0 }), [part, page]);
  const chosen = (action: SectionAction) => piecesFor(pieces, { action, lang, to: action === "translate" && to ? to : undefined, missingOnly });
  const stopped = busy || Boolean(working);

  const run = async (action: SectionAction) => {
    const target: Lang = action === "translate" && to ? to : lang;
    const list = chosen(action);
    if (!list.length) return;
    const calls = wordBatches(list, lang);
    const byNode = new Map(nodes.map((n) => [n.id, n]));
    const byKey = new Map(list.map((p) => [pieceKey(p), p]));
    const rows: Row[] = [];
    const left: Record<string, number> = {};
    let failed: string | null = null;
    setResult(null);
    setError(null);
    setPut(null);
    setWorking({ action, done: 0, of: calls.length });
    for (const [i, call] of calls.entries()) {
      const ids = [...new Set(call.map((p) => p.node))];
      const body: SectionWordsBody = {
        action,
        lang,
        ...(action === "translate" ? { to: target } : {}),
        ...(action === "write" ? { about: about.trim() } : {}),
        nodes: ids.map((id) => {
          const n = byNode.get(id)!;
          return { id: n.id, type: n.type, props: n.props ?? {} };
        }),
        pieces: call.map((p) => ({ node: p.node, path: p.path })),
      };
      try {
        const answer = await ask(body);
        for (const w of answer.words) {
          const p = byKey.get(pieceKey(w));
          if (!p) continue;
          rows.push({ key: pieceKey(p), node: p.node, kind: pieceKind(p), path: p.path, before: p.words[target] ?? "", from: action === "translate" ? p.words[lang] : undefined, after: w.text, on: true });
        }
        for (const l of answer.left) left[l.why] = (left[l.why] ?? 0) + 1;
      } catch (e) {
        failed = e instanceof Error && e.message ? e.message : say("ما زبطت: جرّب كمان مرة.|It didn't work: try again.|לא הצליח: נסה שוב.");
        break;
      }
      setWorking({ action, done: i + 1, of: calls.length });
    }
    setWorking(null);
    if (failed) setError(rows.length ? `${failed} ${say("(هاد اللي رجع لهلّق)|(this is what came back so far)|(זה מה שחזר עד עכשיו)")}` : failed);
    if (rows.length || (!failed && Object.keys(left).length)) setResult({ action, to: target, rows, left });
  };

  const ticked = result?.rows.filter((r) => r.on) ?? [];
  const leftNote = result && Object.keys(result.left).length
    ? Object.entries(result.left).map(([why, n]) => `${n} ${say(LEFT_WORD[why] ?? why)}`).join(" · ")
    : "";
  return (
    <div className="space-y-2 rounded-xl border border-white/8 p-2" data-testid="studio-ai-section" data-status={status} data-scope={scope}>
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-medium text-white/80">🤖 {say("كلام هالجزء كلّه بالذكاء|All its words, with AI|כל המילים שלו עם AI")}</div>
        <button type="button" className="px-1 text-white/50 hover:text-white" aria-label={say("سكّر|Close|סגור")} onClick={onClose} data-testid="studio-ai-section-close">×</button>
      </div>
      {status === "off" ? (
        <AiOffNote />
      ) : status === "wait" ? (
        <p className="text-[11px] text-white/45">{say("لحظة…|A moment…|רגע…")}</p>
      ) : result ? (
        <div className="space-y-1.5" data-testid="studio-ai-section-result" data-action={result.action}>
          <div className="text-[10px] leading-4 text-white/45">
            {result.rows.length
              ? result.to !== lang
                ? `${say("شيل الصح عن اللي ما بدك ياه. بينحطوا بكلام|Untick what you don't want. They go into the words in|בטל סימון ממה שלא רוצים. ייכנסו למילים ב")} ${say(LANG_WORD[result.to])}`
                : say("شيل الصح عن اللي ما بدك ياه، والباقي بينحط مرة وحدة (بتقدر تتراجع).|Untick what you don't want; the rest go on together (it can be undone).|בטל סימון ממה שלא רוצים; השאר ייכנסו יחד (אפשר לבטל).")
              : say("ما تغيّر شي.|Nothing changed.|שום דבר לא השתנה.")}
          </div>
          <div className="max-h-80 space-y-1 overflow-y-auto pe-0.5">
            {result.rows.map((r) => (
              <label key={r.key} className={`block cursor-pointer rounded-lg border px-2 py-1.5 ${r.on ? "border-accent-400/40 bg-white/4" : "border-white/8 opacity-55"}`} data-testid="studio-ai-section-row" data-key={r.key} data-on={r.on ? "true" : "false"}>
                <span className="flex items-center gap-1.5 text-[10px] text-white/50">
                  <input
                    type="checkbox"
                    checked={r.on}
                    disabled={busy}
                    onChange={(e) => setResult((s) => (s ? { ...s, rows: s.rows.map((x) => (x.key === r.key ? { ...x, on: e.target.checked } : x)) } : s))}
                    data-testid="studio-ai-section-tick"
                  />
                  <span className="truncate">{whoWhat(nameOf(r.node), r.kind)}</span>
                </span>
                {r.from ? <span dir="auto" className="mt-0.5 block text-[11px] leading-4 text-white/45">{r.from}</span> : null}
                {r.before && r.before !== r.from ? <span dir="auto" className="mt-0.5 block text-[11px] leading-4 text-white/40 line-through">{r.before}</span> : null}
                <span dir="auto" className="mt-0.5 block whitespace-pre-line text-xs leading-5 text-white/90" data-testid="studio-ai-section-after">{r.after}</span>
              </label>
            ))}
          </div>
          {leftNote ? <p className="text-[10px] leading-4 text-white/45" data-testid="studio-ai-section-left">{say("ما تغيّروا:|Left as they were:|הושארו כמו שהם:")} {leftNote}</p> : null}
          <div className="flex flex-wrap gap-1">
            {result.rows.length ? (
              <button
                type="button"
                className="rounded-lg bg-accent-500 px-2 py-1 text-xs text-white hover:bg-accent-400 disabled:opacity-40"
                disabled={busy || !ticked.length}
                onClick={() => {
                  onApply(ticked.map((r) => ({ node: r.node, path: r.path, text: r.after })), result.to);
                  setPut(ticked.length);
                  setResult(null);
                }}
                data-testid="studio-ai-section-apply"
              >
                {say("حطّهم|Put them on|הכנס אותם")} ({ticked.length})
              </button>
            ) : null}
            <button type="button" className={btn} disabled={busy} onClick={() => setResult(null)} data-testid="studio-ai-section-back">{say("رجوع|Back|חזרה")}</button>
          </div>
        </div>
      ) : (
        <>
          {whole ? (
            <div className="flex gap-1" role="group" aria-label={say("وين|Where|איפה")}>
              {(["part", "page"] as const).map((s) => (
                <button key={s} type="button" aria-pressed={scope === s} disabled={stopped} onClick={() => setScope(s)} className={`${btn} ${scope === s ? "bg-white/15 text-white" : "text-white/60"}`} data-testid="studio-ai-section-scope" data-scope={s}>
                  {s === "part" ? say("هالجزء|This part|החלק הזה") : say("الصفحة كلها|The whole page|כל הדף")} ({counts[s]})
                </button>
              ))}
            </div>
          ) : null}
          <p className="text-[10px] leading-4 text-white/45" data-testid="studio-ai-section-count" data-count={pieces.length}>
            {pieces.length
              ? `${pieces.length} ${say("قطعة كلام: عناوين، نصوص، أزرار وغيرهم. بتشوف كل وحدة قبل وبعد قبل ما تنحط.|pieces of words: headings, texts, buttons and more. You see each one before and after, before it goes on.|קטעי מילים: כותרות, טקסטים, כפתורים ועוד. רואים כל אחד לפני ואחרי.")}`
              : say("ما في كلام هون.|There are no words here.|אין כאן מילים.")}
          </p>
          <div className="flex gap-1">
            <input className={input} value={about} maxLength={400} onChange={(e) => setAbout(e.target.value)} placeholder={say("عن شو الكلام؟ مثلاً: مجموعة الكتان للصيف|What are the words about? e.g. the summer linen range|על מה המילים? למשל: קולקציית הפשתן לקיץ")} data-testid="studio-ai-section-about" />
            <button type="button" className={`${btn} shrink-0`} disabled={stopped || !about.trim() || !chosen("write").length} onClick={() => void run("write")} data-testid="studio-ai-section-write">{say("اكتبلي الكل|Write them all|כתוב הכול")}</button>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" className={btn} disabled={stopped || !chosen("improve").length} onClick={() => void run("improve")} data-testid="studio-ai-section-improve">{say("حسّن الكل|Make them better|שפר הכול")}</button>
            <button type="button" className={btn} disabled={stopped || !chosen("shorter").length} onClick={() => void run("shorter")} data-testid="studio-ai-section-shorter">{say("قصّر الكل|Make them shorter|קצר הכול")}</button>
          </div>
          {others.length ? (
            <div className="space-y-1">
              <span className="flex items-center gap-1">
                <button type="button" className={`${btn} whitespace-nowrap`} disabled={stopped || !to || !chosen("translate").length} onClick={() => void run("translate")} data-testid="studio-ai-section-translate">{say("ترجم الكل لـ|Translate them all into|תרגם הכול ל")}</button>
                <select className={`${input} w-auto`} value={to} onChange={(e) => setTo(e.target.value as Lang)} aria-label={say("اللغة|Language|שפה")} data-testid="studio-ai-section-to">
                  {others.map((l) => <option key={l} value={l}>{say(LANG_WORD[l])}</option>)}
                </select>
              </span>
              <label className="flex items-center gap-1.5 text-[10px] text-white/55">
                <input type="checkbox" checked={missingOnly} onChange={(e) => setMissingOnly(e.target.checked)} data-testid="studio-ai-section-missing" />
                {say("بس اللي ما إلو كلام بهاللغة لهلّق|Only what has no words in that language yet|רק מה שעוד אין לו מילים בשפה הזו")}
              </label>
            </div>
          ) : null}
          {working ? (
            <p className="text-[11px] text-white/45" data-testid="studio-ai-section-working" data-done={working.done} data-of={working.of}>
              {working.action === "translate" ? say("عم يترجم…|Translating…|מתרגם…") : say("عم يكتب…|Writing…|כותב…")}{working.of > 1 ? ` ${working.done}/${working.of}` : ""}
            </p>
          ) : null}
          {put !== null ? <p className="text-[11px] text-emerald-300/90" data-testid="studio-ai-section-done">{`${put} ${say("انحطّوا عالصفحة (بتقدر تتراجع).|went on the page (it can be undone).|נכנסו לדף (אפשר לבטל).")}`}</p> : null}
        </>
      )}
      {error ? <p className="text-[11px] text-amber-200/90" data-testid="studio-ai-section-error">{error}</p> : null}
    </div>
  );
}
