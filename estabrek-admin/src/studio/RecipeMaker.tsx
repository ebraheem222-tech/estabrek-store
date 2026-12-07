/**
 * The background maker (the shop's pageTree/shaderRecipe.ts): a section's live background made rather than picked.
 * «فاجئني» makes a new one, «متل هاد بس مختلف» changes one or two of its layers, and each layer, its pattern, its
 * colours and its density can be set by hand. Or the owner describes it: the words are read here (recipeWords.ts),
 * and when the store's AI ("page writer") is on its takes come first. Each one made is looked at before it's given (shaderPictures.ts
 * recipeLook): one nearly black, nearly white or one flat colour is passed over for another.
 */
import { useEffect, useRef, useState, type FormEvent } from "react";
import { RECIPE_LAYERS, RECIPE_LAYER_LIST, RECIPE_SCALE, RECIPE_SEED_MAX, makeRecipe, recipeColours, seeded, similarRecipe, type RecipeLayer, type ShaderRecipe } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { Range } from "./LookPanels";
import { say } from "./say";
import { LAYER_TITLES, PIECE_NAMES } from "./recipeNames";
import { recipePictureColours, recipePictureLater, recipePictureNow } from "./shaderPictures";
import { chooseMade, type Made } from "./recipeChoice";
import { readWords, wordsMaker, type RecipeIdea } from "./recipeWords";
import { pagesAiStatus, recipeIdeas } from "../api/ai.api";

type Obj = Record<string, unknown>;
const control = "w-full rounded-lg border border-white/10 bg-surface-925 px-2 py-1 text-xs text-white";
const button = "rounded-lg bg-white/6 px-2 py-1 text-xs text-white/80 hover:bg-white/10 disabled:opacity-40";
/** The settings a made one keeps from the one before it. */
const KEPT = ["speed", "mouse", "grain", "veil"] as const;
const COLOURS = ["bg", "c1", "c2", "c3"] as const;
const only = (from: Obj | null, keys: readonly string[]): Obj => Object.fromEntries(keys.filter((k) => from?.[k] !== undefined).map((k) => [k, from![k]]));

/** A fresh stream of chance for each press. */
const chance = () => seeded(Math.floor(Math.random() * 2 ** 31));

/** Keyed by what it shows (a new one is a new picture). */
function RecipePicture({ recipe, now }: { recipe: ShaderRecipe; now: Obj | null }) {
  const cols = recipePictureColours(recipe, now ?? {});
  const [pic, setPic] = useState<string | null>(() => recipePictureNow(recipe, cols));
  // In the panels' shared line, after the panel shows.
  useEffect(() => (pic ? undefined : recipePictureLater(recipe, cols, setPic)), [pic]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span
      className="block aspect-16/10 w-full rounded-lg border border-white/8"
      style={pic ? { background: `center/cover url(${pic})` } : { background: `linear-gradient(135deg, ${cols.bg}, ${cols.c1} 55%, ${cols.c2})` }}
      data-testid="studio-recipe-picture"
      data-drawn={pic ? "" : undefined}
    />
  );
}

export function RecipeMaker({ now, recipe, busy, save }: { now: Obj | null; recipe: ShaderRecipe | null; busy: boolean; save: (next: Obj) => void }) {
  const [keep, setKeep] = useState(false);
  const [words, setWords] = useState("");
  const [thinking, setThinking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  /** Whether the store's AI may be asked (found out at the first description). */
  const aiOn = useRef<boolean | null>(null);
  const put = (made: Made) => save({ ...only(now, KEPT), kind: "recipe", recipe: made.recipe, ...made.colours });
  const ownColours = () => only(now, COLOURS);
  const surprise = () => {
    const rnd = chance();
    put(chooseMade(() => {
      const r = makeRecipe(rnd);
      return { recipe: r, colours: keep ? ownColours() : recipeColours(rnd) };
    }));
  };
  const similar = () => {
    if (!recipe) return;
    const rnd = chance();
    put(chooseMade(() => ({ recipe: similarRecipe(recipe, rnd), colours: ownColours() })));
  };
  const describe = async (e?: FormEvent) => {
    e?.preventDefault();
    const said = words.trim();
    if (said.length < 2 || busy || thinking) return;
    const reading = readWords(said);
    let ideas: RecipeIdea[] = [];
    let missed = false;
    setNote(null);
    setThinking(true);
    try {
      if (aiOn.current === null) aiOn.current = await pagesAiStatus().then((s) => s.pageWriter === true, () => false);
      if (aiOn.current) {
        try {
          ideas = (await recipeIdeas(said)).options ?? [];
        } catch {
          missed = true;
        }
      }
    } finally {
      setThinking(false);
    }
    if (missed) setNote(say("ما وصلني جواب من الذكاء الاصطناعي، فعملتها من كلماتك.|The AI didn't answer, so it was made from your words.|ה-AI לא ענה, אז הרקע נוצר מהמילים שלך."));
    else if (!ideas.length && !reading.understood) setNote(say("ما لقيت بكلامك أشياء بعرفها، فعملت وحدة على ذوقي. جرّب كلمات متل: بحر، ضباب، نجوم، نيون، بنفسجي، هادي.|Nothing in your words was something I know, so here's one of my own. Try words like: sea, fog, stars, neon, purple, calm.|לא מצאתי במילים שלך דברים שאני מכיר, אז הנה אחד משלי. נסו מילים כמו: ים, ערפל, כוכבים, ניאון, סגול, רגוע."));
    const rnd = chance();
    put(chooseMade(wordsMaker(reading, rnd, ideas, () => (keep ? ownColours() : recipeColours(rnd)))));
  };
  const change = (patch: Partial<ShaderRecipe>) => recipe && put({ recipe: { ...recipe, ...patch }, colours: ownColours() });
  const cols = recipe ? recipePictureColours(recipe, now ?? {}) : null;
  return (
    <div className="space-y-2 rounded-lg border border-accent-400/25 bg-accent-500/10 p-2" data-testid="studio-recipe">
      <div>
        <div className="text-xs font-medium text-white/85">{say("مولّد الخلفيات|Background maker|מחולל רקעים")}</div>
        <p className="text-[10px] leading-4 text-white/50">{say("كل كبسة خلفية جديدة من ملايين التركيبات، ما حدا عنده متلها.|Each press makes a new one out of millions of combinations, one nobody else has.|כל לחיצה יוצרת רקע חדש מתוך מיליוני צירופים, שאין לאף אחד אחר.")}</p>
      </div>
      <form className="flex gap-1.5" onSubmit={(e) => void describe(e)} data-testid="studio-recipe-words-form">
        <input
          className={`${control} min-w-0 flex-1`}
          value={words}
          maxLength={300}
          onChange={(e) => setWords(e.target.value)}
          placeholder={say("اوصفها… مثلاً: سما بنفسجية ونجوم بتلمع|Describe it… e.g. a purple sky with twinkling stars|תארו אותו… למשל: שמיים סגולים עם כוכבים מנצנצים")}
          aria-label={say("اوصف الخلفية|Describe the background|תארו את הרקע")}
          data-testid="studio-recipe-words"
        />
        <button type="submit" disabled={busy || thinking || words.trim().length < 2} className={`${button} shrink-0`} data-testid="studio-recipe-describe">
          {thinking ? "…" : say("اعملها|Make it|צרו אותו")}
        </button>
      </form>
      {note ? <p className="text-[10px] leading-4 text-amber-200/80" data-testid="studio-recipe-words-note">{note}</p> : null}
      <div className="flex flex-wrap gap-1.5">
        <button type="button" disabled={busy || thinking} onClick={surprise} className="rounded-lg bg-accent-500 px-2.5 py-1 text-xs font-medium text-white hover:bg-accent-400 disabled:opacity-40" data-testid="studio-recipe-surprise">
          ✨ {say("فاجئني|Surprise me|הפתיעו אותי")}
        </button>
        {recipe ? (
          <button type="button" disabled={busy || thinking} onClick={similar} className={button} data-testid="studio-recipe-similar">
            {say("متل هاد بس مختلف|Like this, but different|כמו זה, אבל אחר")}
          </button>
        ) : null}
      </div>
      <label className="flex items-center gap-2 text-[11px] text-white/60">
        <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} data-testid="studio-recipe-keep" />
        <span>{say("فاجئني بنفس الألوان اللي عندي|Surprise me in the colours I have|הפתיעו אותי בצבעים שיש לי")}</span>
      </label>
      {recipe && cols ? (
        <div className="space-y-2" data-testid="studio-recipe-layers">
          <RecipePicture key={`${RECIPE_LAYER_LIST.map((l) => recipe[l]).join(".")}:${recipe.seed}:${recipe.scale}:${cols.bg}${cols.c1}${cols.c2}${cols.c3}`} recipe={recipe} now={now} />
          {RECIPE_LAYER_LIST.map((layer: RecipeLayer) => (
            <label key={layer} className="grid grid-cols-[5.5rem_1fr] items-center gap-2 text-[11px] text-white/55">
              <span>{say(LAYER_TITLES[layer])}</span>
              <select className={control} disabled={busy} value={recipe[layer]} onChange={(e) => change({ [layer]: e.target.value } as Partial<ShaderRecipe>)} data-testid={`studio-recipe-${layer}`}>
                {(RECIPE_LAYERS[layer] as readonly string[]).map((piece) => (
                  <option key={piece} value={piece}>{say((PIECE_NAMES[layer] as Record<string, string>)[piece])}</option>
                ))}
              </select>
            </label>
          ))}
          <Range label={say("الكثافة (أكتر: أشكال أصغر وأكتر)|Density (more: smaller, more of them)|צפיפות (יותר: קטנים ורבים יותר)")} value={recipe.scale} min={RECIPE_SCALE.min} max={RECIPE_SCALE.max} step={0.1} busy={busy} onSave={(scale) => change({ scale })} testId="studio-recipe-scale" />
          <div className="flex flex-wrap gap-1.5">
            <button type="button" disabled={busy} className={button} onClick={() => change({ seed: (recipe.seed + 1 + Math.floor(Math.random() * RECIPE_SEED_MAX)) % (RECIPE_SEED_MAX + 1) })} data-testid="studio-recipe-seed">
              {say("نقشة تانية|Another pattern|דוגמה אחרת")}
            </button>
            <button type="button" disabled={busy} className={button} onClick={() => put({ recipe, colours: recipeColours(chance()) })} data-testid="studio-recipe-colours">
              {say("ألوان تانية|Other colours|צבעים אחרים")}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
