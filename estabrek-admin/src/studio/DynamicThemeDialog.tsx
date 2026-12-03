/**
 * The dynamic theme maker (templates/dynamic.ts, plan 4.3 of the themes library): ready themes that change the whole
 * page's look live, and "Generate" for as many more as wanted, each drawn as its looks (their grounds, words and
 * standing-out colours). The one picked goes on the page as the editor's own elements with the page's switcher, in
 * place of the page or after what it has: every word, colour, place and size of it then changes like any element's.
 */
import { useMemo, useState } from "react";
import { Modal } from "../components/ui/Modal";
import type { Lang } from "../lib/lang";
import { say } from "./say";
import { SHADER_NAMES } from "./shaderNames";
import { REVEAL_CHOICES } from "./SwitcherPanel";
import { DYNAMIC_THEMES, dynamicSwatches, randomDynamicTheme, type DynamicHero, type DynamicTheme } from "./templates/dynamic";

export type DynamicWhere = "replace" | "end";

const HERO_NAMES: Record<DynamicHero, string> = {
  center: "الكلام بالنص|Words in the middle|מילים באמצע",
  split: "كلام وصورة|Words and a picture|מילים ותמונה",
  type: "حروف كبيرة|Big type|אותיות גדולות",
};
const revealName = (id: string) => say(REVEAL_CHOICES.find(([k]) => k === id)?.[2] ?? id);
const groundName = (id: string) => say((SHADER_NAMES as Record<string, string>)[id] ?? id);

/** A theme's looks side by side, each in its own colours (the store's own: a hatched tile). */
function Looks({ theme, lang }: { theme: DynamicTheme; lang: Lang }) {
  const looks = dynamicSwatches(theme);
  return (
    <div className="flex h-24 overflow-hidden rounded-xl border border-white/10" aria-hidden="true">
      {looks.map((l, i) => (
        <div
          key={i}
          className="flex min-w-0 flex-1 flex-col justify-between p-2"
          style={l.bg ? { background: l.bg, color: l.text ?? undefined } : { background: "repeating-linear-gradient(135deg,#2a2a33 0 8px,#34343f 8px 16px)", color: "#ffffff" }}
        >
          <span className="truncate text-[10px] font-semibold opacity-80">{l.name[lang]}</span>
          <span className="flex items-end justify-between gap-1">
            <span className="text-xl font-bold leading-none">Aa</span>
            <span className="size-4 shrink-0 rounded-full" style={{ background: l.accent ?? "var(--color-accent-400, #c86b98)" }} />
          </span>
        </div>
      ))}
    </div>
  );
}

export function DynamicThemeDialog({ open, onClose, lang, busy, hasContent, onUse }: {
  open: boolean;
  onClose: () => void;
  /** The shop language being edited (the themes' names here). */
  lang: Lang;
  busy: boolean;
  /** The page has sections already: the theme goes in their place, or after them. */
  hasContent: boolean;
  onUse: (theme: DynamicTheme, where: DynamicWhere) => void;
}) {
  // Themes made by chance in this visit, the newest first.
  const [made, setMade] = useState<DynamicTheme[]>([]);
  const [picked, setPicked] = useState<string>(DYNAMIC_THEMES[0].key);
  const [where, setWhere] = useState<DynamicWhere>("replace");
  const themes = useMemo(() => [...made, ...DYNAMIC_THEMES], [made]);
  const theme = themes.find((t) => t.key === picked) ?? themes[0];
  const generate = () => {
    const t = randomDynamicTheme(Math.floor(Math.random() * 0xffffffff) + 1);
    setMade((list) => [t, ...list.filter((x) => x.key !== t.key)].slice(0, 12));
    setPicked(t.key);
  };
  const place = hasContent ? where : "replace";
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={say("✦ ثيم ديناميكي|✦ Dynamic theme|✦ ערכה דינמית")}
      description={say("صفحة كاملة بتغيّر شكلها كله بكبسة: كل شكل إله ألوانه وخطّه وكلامه وصورته. بتنبني من عناصر المحرر، فكل شي فيها بتعدّليه وبتسحبيه وبتكبّريه.|A whole page that changes its look in a press: each look has its own colours, font, words and picture. It is built from the editor's own elements, so everything in it is yours to edit, drag and resize.|דף שלם שמחליף את כל המראה שלו בלחיצה: לכל מראה צבעים, גופן, מילים ותמונה משלו. הוא בנוי מרכיבי העורך, כך שאפשר לערוך, לגרור ולשנות גודל של כל דבר.")}
      widthClassName="max-w-4xl"
      footer={
        <div className="flex w-full flex-wrap items-center gap-2">
          {hasContent ? (
            <div className="flex gap-1" role="group" aria-label={say("وين ينحط|Where it goes|לאן זה הולך")} data-testid="dynamic-where">
              {([["replace", "مكان الصفحة كلها|In place of the whole page|במקום כל הדף"], ["end", "بآخر الصفحة|At the end of the page|בסוף הדף"]] as const).map(([w, name]) => (
                <button key={w} type="button" aria-pressed={where === w} onClick={() => setWhere(w)} className={`rounded-lg px-2.5 py-1.5 text-xs ${where === w ? "bg-accent-500/30 text-white ring-1 ring-accent-400" : "bg-white/6 text-white/70 hover:bg-white/10"}`} data-where={w}>
                  {say(name)}
                </button>
              ))}
            </div>
          ) : null}
          <span className="min-w-0 flex-1 truncate text-xs text-white/55" data-testid="dynamic-picked">{theme.name[lang]}</span>
          <button type="button" disabled={busy} onClick={() => onUse(theme, place)} className="rounded-lg bg-accent-500 px-4 py-2 text-xs font-medium text-white hover:bg-accent-400 disabled:opacity-40" data-testid="dynamic-use">
            {say("حطّيه عالصفحة|Put it on the page|שימו אותו בדף")}
          </button>
        </div>
      }
    >
      <div className="space-y-3" data-testid="dynamic-themes">
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-fuchsia-400/30 bg-linear-to-r from-fuchsia-500/15 to-cyan-500/10 p-3">
          <div className="min-w-0 flex-1 text-xs text-white/80">
            <div className="font-medium text-white">{say("ولّدي ثيم جديد|Generate a new theme|צרו ערכה חדשה")}</div>
            <div className="text-[11px] text-white/55">{say("كل كبسة بتركّب ثيم غير: أشكال، حركة تبديل، خلفية حيّة وترتيب.|Each press puts another one together: looks, a reveal, a live ground and a layout.|כל לחיצה מרכיבה ערכה אחרת: מראות, מעבר, רקע חי ופריסה.")}</div>
          </div>
          <button type="button" onClick={generate} className="rounded-lg bg-white/12 px-3 py-2 text-xs font-medium text-white hover:bg-white/20" data-testid="dynamic-generate">
            🎲 {say("ولّدي|Generate|צרו")}
          </button>
        </div>
        <div className="grid max-h-[52vh] grid-cols-1 gap-3 overflow-y-auto pe-1 sm:grid-cols-2 lg:grid-cols-3" role="listbox" aria-label={say("الثيمات الديناميكية|Dynamic themes|ערכות דינמיות")}>
          {themes.map((t) => {
            const on = t.key === theme.key;
            return (
              <button
                key={t.key}
                type="button"
                role="option"
                aria-selected={on}
                onClick={() => setPicked(t.key)}
                onDoubleClick={() => !busy && onUse(t, place)}
                className={`space-y-2 rounded-2xl border p-2.5 text-start transition ${on ? "border-accent-400 bg-accent-500/12 ring-1 ring-accent-400" : "border-white/8 bg-white/3 hover:bg-white/6"}`}
                data-testid="dynamic-card"
                data-theme={t.key}
              >
                <Looks theme={t} lang={lang} />
                <div className="flex items-center gap-1.5">
                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">{t.name[lang]}</span>
                  {t.key.startsWith("mix-") ? <span className="shrink-0 rounded-full bg-fuchsia-500/25 px-1.5 py-px text-[9px] text-fuchsia-100">{say("مولّد|Generated|נוצר")}</span> : null}
                  <span className="shrink-0 text-[10px] text-white/45">{say(`${t.looks.length} أشكال|${t.looks.length} looks|${t.looks.length} מראות`)}</span>
                </div>
                <p className="line-clamp-2 text-[11px] leading-4 text-white/55">{t.blurb[lang]}</p>
                <div className="flex flex-wrap gap-1 text-[10px] text-white/60">
                  <span className="rounded-full bg-white/8 px-1.5 py-px">◐ {revealName(t.reveal)}</span>
                  <span className="rounded-full bg-white/8 px-1.5 py-px">✦ {groundName(t.shader)}</span>
                  <span className="rounded-full bg-white/8 px-1.5 py-px">▤ {say(HERO_NAMES[t.hero])}</span>
                </div>
              </button>
            );
          })}
        </div>
        <p className="text-[11px] leading-5 text-white/45">
          {say("بعد ما ينحط: «حركة الصفحة» ← مبدّل الشكل لتغيّري الأشكال وألوانها وخطوطها، و«فرجيني بالمحرر» لتعدّلي كلام وصورة كل شكل.|Once it is on the page: “Page motion” → the look switcher changes the looks, their colours and fonts, and “Show on the editor's page” lets you edit each look's words and picture.|אחרי שהוא בדף: ״תנועת הדף״ ← מחליף המראה משנה את המראות, הצבעים והגופנים, ו״הצג בעורך״ מאפשר לערוך את המילים והתמונה של כל מראה.")}
        </p>
      </div>
    </Modal>
  );
}
