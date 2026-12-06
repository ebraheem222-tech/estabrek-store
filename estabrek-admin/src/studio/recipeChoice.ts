/** The background maker's choice among the ones it makes (RecipeMaker.tsx), each looked at first (shaderPictures.ts). */
import type { ShaderRecipe } from "../../../estabrek-storefront/src/pageTree/shaderRecipe";
import { recipeLook, recipePictureColours } from "./shaderPictures";

export type Made = { recipe: ShaderRecipe; colours: Record<string, unknown> };

/** Of up to twelve made by `make`, the first that looks good; when none does, the one that varies the most. Without
 *  WebGL nothing can be looked at: the first. */
export function chooseMade(make: () => Made, tries = 12): Made {
  let best: Made | null = null;
  let most = -1;
  for (let i = 0; i < tries; i++) {
    const made = make();
    const look = recipeLook(made.recipe, recipePictureColours(made.recipe, made.colours));
    if (!look || look.good) return made;
    if (look.spread > most) {
      most = look.spread;
      best = made;
    }
  }
  return best!;
}
