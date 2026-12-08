/**
 * The particle-scene maker (glMakerParts.ts): a WebGL scene made rather than started from a ready design. «فاجئني» makes a
 * whole new one, «متل هاد بس مختلف» changes one or two things of the one there (any scene: a ready design, or one
 * built by hand), and each of its eight layers can be set to one of its pieces. Or the owner describes it: the words
 * are read here (glMakerWords.ts), and when the store's AI ("page writer") is on its takes come first. What it makes is
 * an ordinary scene: everything stays the owner's to change in the builder below (GlScenePanel.tsx).
 * Each one made is drawn small and looked at before it's given (glPictures.ts): one with its particles out of sight,
 * one flat colour, or burnt out to white is passed over for another.
 */
import { useRef, useState, type FormEvent } from "react";
import type { Lang } from "../lib/lang";
import { GL_FLOWS, GL_FORMS, type GlShape } from "../../../estabrek-storefront/src/pageTree/glScene";
import { seeded } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { GL_MAKER_LAYERS, GL_MAKER_LAYER_LIST, GL_MAKER_WAYS, GL_TRAVELLING, glColoursOf, glOtherColours, makeGlScene, readGlMaker, similarGlScene, withGlPiece, type GlMakerLayer, type GlMakerPieces, type GlSubject } from "./glMakerParts";
import { GL_MAKER_NAMES, GL_MAKER_OWN, GL_MAKER_TITLES } from "./glMakerNames";
import { chooseGlMade, glLookOf } from "./glPictures";
import { glWordsMaker, readGlWords, type GlIdea } from "./glMakerWords";
import { glIdeas, pagesAiStatus } from "../api/ai.api";
import { say } from "./say";

type Obj = Record<string, unknown>;
const control = "w-full rounded-lg border border-white/10 bg-surface-925 px-2 py-1 text-xs text-white";
const button = "rounded-lg bg-white/6 px-2 py-1 text-xs text-white/80 hover:bg-white/10 disabled:opacity-40";
/** A fresh stream of chance for each press. */
const chance = () => seeded(Math.floor(Math.random() * 2 ** 31));
const FIRST_MATHS_FORM = GL_FORMS.indexOf("lissajous");
const FIRST_PHYSICS_FLOW = GL_FLOWS.indexOf("lorenz");
const SUBJECTS = GL_MAKER_LAYERS.subject as readonly string[];
const SUBJECT_GROUPS: Array<[string, readonly GlShape[]]> = [
  ["أشكال|Forms|צורות", GL_FORMS.slice(0, FIRST_MATHS_FORM)],
  ["أشكال من الرياضيات|Forms from mathematics|צורות מהמתמטיקה", GL_FORMS.slice(FIRST_MATHS_FORM)],
  ["حركة ما بتوقف|Motions that never stop|תנועות שלא נעצרות", GL_FLOWS.slice(0, FIRST_PHYSICS_FLOW)],
  ["فيزياء ورياضيات|Physics and maths|פיזיקה ומתמטיקה", GL_FLOWS.slice(FIRST_PHYSICS_FLOW)],
];

export function GlMaker({ raw, lang, busy, shapeNames, save }: { raw: Obj | null; lang: Lang; busy: boolean; shapeNames: Record<GlShape, string>; save: (label: string, gl: Obj) => void }) {
  const [keep, setKeep] = useState(false);
  const [words, setWords] = useState("");
  const [thinking, setThinking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  /** Whether the store's AI may be asked (found out at the first description). */
  const aiOn = useRef<boolean | null>(null);
  const has = Boolean(raw && Array.isArray(raw.layers) && raw.layers.length);
  const now = has ? readGlMaker(raw!) : null;
  const look = (gl: Obj) => glLookOf(gl, lang);
  /** What a made one keeps of the scene before it: the veil that keeps words on it readable. */
  const kept = (gl: Obj): Obj => (typeof raw?.veil === "number" ? { ...gl, veil: raw.veil } : gl);
  const surprise = () => {
    const rnd = chance();
    const coloured = keep && has ? glColoursOf(raw!) : (gl: Obj) => gl;
    save(say("مولّد المشاهد: فاجئني|Scene maker: a surprise|מחולל הסצנות: הפתעה"), kept(chooseGlMade(() => coloured(makeGlScene(rnd)), look)));
  };
  const similar = () => {
    if (!has) return;
    const rnd = chance();
    save(say("مولّد المشاهد: متل هاد بس مختلف|Scene maker: like this, but different|מחולל הסצנות: כמו זה, אבל אחר"), chooseGlMade(() => similarGlScene(raw!, rnd), look));
  };
  const describe = async (e?: FormEvent) => {
    e?.preventDefault();
    const said = words.trim();
    if (said.length < 2 || busy || thinking) return;
    const reading = readGlWords(said);
    let ideas: GlIdea[] = [];
    let missed = false;
    setNote(null);
    setThinking(true);
    try {
      if (aiOn.current === null) aiOn.current = await pagesAiStatus().then((s) => s.pageWriter === true, () => false);
      if (aiOn.current) {
        try {
          ideas = (await glIdeas(said)).options ?? [];
        } catch {
          missed = true;
        }
      }
    } finally {
      setThinking(false);
    }
    if (missed) setNote(say("ما وصلني جواب من الذكاء الاصطناعي، فعملته من كلماتك.|The AI didn't answer, so it was made from your words.|ה-AI לא ענה, אז הסצנה נוצרה מהמילים שלך."));
    else if (!ideas.length && !reading.understood) setNote(say("ما لقيت بكلامك أشياء بعرفها، فعملت واحد على ذوقي. جرّب كلمات متل: مجرّة، قلب، تلج، ألعاب نارية، بتلف، نجوم وراها، بنفسجي.|Nothing in your words was something I know, so here's one of my own. Try words like: galaxy, heart, snow, fireworks, turning, stars behind, purple.|לא מצאתי במילים שלך דברים שאני מכיר, אז הנה אחת משלי. נסו מילים כמו: גלקסיה, לב, שלג, זיקוקים, מסתובב, כוכבים מאחור, סגול."));
    const rnd = chance();
    // «In the colours I have»: only colours the words name outright come before the scene's own.
    const mine = keep && has && !reading.hues.length && !reading.rainbow;
    const takes = mine ? ideas.map((idea) => ({ ...idea, colours: undefined, colouring: undefined })) : ideas;
    const make = glWordsMaker(mine ? { ...reading, hint: null } : reading, rnd, takes, mine ? glColoursOf(raw!) : undefined);
    save(say("مولّد المشاهد: من وصفك|Scene maker: from your words|מחולל הסצנות: מהתיאור שלך"), kept(chooseGlMade(make, look)));
  };
  const put = <K extends GlMakerLayer>(layer: K, piece: GlMakerPieces[K]) => has && save(`${say("مولّد المشاهد|Scene maker|מחולל הסצנות")}: ${say(GL_MAKER_TITLES[layer])}`, withGlPiece(raw!, layer, piece, chance()));
  const subject = now?.subject ?? undefined;
  const travels = Boolean(subject && GL_TRAVELLING.includes(subject));
  const millions = Math.floor(GL_MAKER_WAYS / 1_000_000);
  return (
    <div className="space-y-2 rounded-lg border border-accent-400/25 bg-accent-500/10 p-2" data-testid="studio-gl-maker">
      <div>
        <div className="text-xs font-medium text-white/85">{say("مولّد مشاهد الجزيئات|Particle scene maker|מחולל סצנות החלקיקים")}</div>
        <p className="text-[10px] leading-4 text-white/50">
          {say(`كل كبسة مشهد جديد من أكتر من ${millions} مليون تركيبة، قبل الألوان والخلفيات. وكلشي فيه بيضل إلك تغيّره تحت.|Each press makes a new scene out of more than ${millions} million combinations, before the colours and the backgrounds. Everything in it stays yours to change below.|כל לחיצה יוצרת סצנה חדשה מתוך יותר מ-${millions} מיליון צירופים, לפני הצבעים והרקעים. הכל בה נשאר שלך לשנות למטה.`)}
        </p>
      </div>
      <form className="flex gap-1.5" onSubmit={(e) => void describe(e)} data-testid="studio-gl-maker-words-form">
        <input
          className={`${control} min-w-0 flex-1`}
          value={words}
          maxLength={300}
          disabled={busy}
          onChange={(e) => setWords(e.target.value)}
          placeholder={say("اوصفه… مثلاً: مجرّة بنفسجية بتلف ونجوم وراها|Describe it… e.g. a purple galaxy turning, with stars behind|תארו אותה… למשל: גלקסיה סגולה מסתובבת עם כוכבים מאחור")}
          aria-label={say("اوصف مشهد الجزيئات|Describe the particle scene|תארו את סצנת החלקיקים")}
          data-testid="studio-gl-maker-words"
        />
        <button type="submit" disabled={busy || thinking || words.trim().length < 2} className={`${button} shrink-0`} data-testid="studio-gl-maker-describe">
          {thinking ? "…" : say("اعمله|Make it|צרו אותה")}
        </button>
      </form>
      {note ? <p className="text-[10px] leading-4 text-amber-200/80" data-testid="studio-gl-maker-words-note">{note}</p> : null}
      <div className="flex flex-wrap gap-1.5">
        <button type="button" disabled={busy || thinking} onClick={surprise} className="rounded-lg bg-accent-500 px-2.5 py-1 text-xs font-medium text-white hover:bg-accent-400 disabled:opacity-40" data-testid="studio-gl-maker-surprise">
          ✨ {say("فاجئني|Surprise me|הפתיעו אותי")}
        </button>
        {has ? (
          <button type="button" disabled={busy || thinking} onClick={similar} className={button} data-testid="studio-gl-maker-similar">
            {say("متل هاد بس مختلف|Like this, but different|כמו זה, אבל אחר")}
          </button>
        ) : null}
      </div>
      {has ? (
        <label className="flex items-center gap-2 text-[11px] text-white/60">
          <input type="checkbox" disabled={busy} checked={keep} onChange={(e) => setKeep(e.target.checked)} data-testid="studio-gl-maker-keep" />
          <span>{say("فاجئني بنفس الألوان اللي عندي|Surprise me in the colours I have|הפתיעו אותי בצבעים שיש לי")}</span>
        </label>
      ) : null}
      {has && now ? (
        <div className="space-y-2" data-testid="studio-gl-maker-layers">
          {GL_MAKER_LAYER_LIST.map((layer) => (
            <label key={layer} className="grid grid-cols-[6.5rem_1fr] items-center gap-2 text-[11px] text-white/55">
              <span>{say(GL_MAKER_TITLES[layer])}</span>
              <select className={control} disabled={busy} value={now[layer] ?? ""} onChange={(e) => e.target.value && put(layer, e.target.value as never)} data-testid={`studio-gl-maker-${layer}`}>
                {now[layer] === null ? <option value="" disabled>{say(GL_MAKER_OWN)}</option> : null}
                {layer === "subject"
                  ? SUBJECT_GROUPS.map(([title, shapes]) => (
                    <optgroup key={title} label={say(title)}>
                      {shapes.filter((s) => SUBJECTS.includes(s)).map((s) => <option key={s} value={s}>{say(shapeNames[s as GlSubject])}</option>)}
                    </optgroup>
                  ))
                  // A streak shows only behind particles that travel.
                  : (GL_MAKER_LAYERS[layer] as readonly string[]).filter((piece) => !(layer === "look" && piece === "streaks" && !travels && now.look !== "streaks")).map((piece) => (
                    <option key={piece} value={piece}>{say((GL_MAKER_NAMES[layer] as Record<string, string>)[piece])}</option>
                  ))}
              </select>
            </label>
          ))}
          <div className="flex flex-wrap gap-1.5">
            <button type="button" disabled={busy} className={button} onClick={() => save(say("مولّد المشاهد: ألوان تانية|Scene maker: other colours|מחולל הסצנות: צבעים אחרים"), glOtherColours(raw!, chance()))} data-testid="studio-gl-maker-recolour">
              {say("ألوان تانية|Other colours|צבעים אחרים")}
            </button>
            {now.ground === "library" || now.ground === "made" ? (
              <button type="button" disabled={busy} className={button} onClick={() => put("ground", now.ground!)} data-testid="studio-gl-maker-reground">
                {say("خلفية تانية|Another background|רקע אחר")}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
