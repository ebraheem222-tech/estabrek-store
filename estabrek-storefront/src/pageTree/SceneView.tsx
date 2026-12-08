"use client";

import { useEffect, useRef } from "react";
import type { SceneSpec } from "./scene";
import { sceneRecipeKey } from "./sceneRecipe";
import { mountScene } from "./sceneCanvas";
import styles from "./SceneView.module.css";

/** Decorative canvas: section content remains the sole pointer/focus target. */
export function SceneView({ spec, primary, secondary }: { spec: SceneSpec; primary: string; secondary: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  // A made scene is its layers: a change in any of them is another drawing.
  const recipe = spec.recipe ? sceneRecipeKey(spec.recipe) : "";
  useEffect(() => { const canvas = ref.current; return canvas ? mountScene(canvas, spec) : undefined; }, [spec.kind, spec.amount, spec.speed, spec.intensity, spec.interactive, spec.color, spec.secondary, recipe]);
  const style = { color: primary, borderColor: secondary };
  return <canvas ref={ref} className={styles.canvas} style={style} aria-hidden="true" data-pt-scene={spec.kind} data-scene-state="idle" />;
}
