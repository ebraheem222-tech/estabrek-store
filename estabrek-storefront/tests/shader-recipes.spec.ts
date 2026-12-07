import { expect, test } from "@playwright/test";
import { RECIPE_LAYERS, RECIPE_LAYER_LIST, makeRecipe, recipeColours, recipeOf, seeded, type ShaderRecipe } from "../src/pageTree/shaderRecipe";
import { recipeDef, recipeSource } from "../src/pageTree/shaderRecipeGlsl";

// The background maker's pieces (src/pageTree/shaderRecipeGlsl.ts) in the browser's own WebGL: every piece of every
// layer compiles beside the other layers' first pieces and draws real numbers (the pointer over it too), and so does
// a run of made ones. No shop needed: the programs are put together here and drawn on a blank page.
test("every piece of the background maker compiles and draws in WebGL, alone and in made ones", async ({ page }) => {
  test.setTimeout(120_000);
  const first = recipeOf({})!;
  const recipes: ShaderRecipe[] = [];
  for (const layer of RECIPE_LAYER_LIST) for (const piece of RECIPE_LAYERS[layer]) recipes.push({ ...first, [layer]: piece } as ShaderRecipe);
  const rnd = seeded(2026);
  for (let i = 0; i < 24; i++) recipes.push(makeRecipe(rnd));
  const jobs = recipes.map((r) => ({ name: RECIPE_LAYER_LIST.map((l) => r[l]).join("."), src: recipeSource(r), uniforms: recipeDef(r).uniforms, colours: recipeColours(rnd) }));
  await page.setContent("<canvas width=96 height=60></canvas>");
  const failed = await page.evaluate((all) => {
    const canvas = document.querySelector("canvas")!;
    const gl = canvas.getContext("webgl", { preserveDrawingBuffer: true })!;
    if (!gl) return ["no WebGL"];
    const vs = gl.createShader(gl.VERTEX_SHADER)!;
    gl.shaderSource(vs, "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }");
    gl.compileShader(vs);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    const out: string[] = [];
    for (const job of all) {
      const fs = gl.createShader(gl.FRAGMENT_SHADER)!;
      gl.shaderSource(fs, job.src);
      gl.compileShader(fs);
      if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) { out.push(`${job.name}: ${gl.getShaderInfoLog(fs)}`); continue; }
      const prog = gl.createProgram()!;
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { out.push(`${job.name}: ${gl.getProgramInfoLog(prog)}`); continue; }
      gl.useProgram(prog);
      const loc = gl.getAttribLocation(prog, "p");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const u = (n: string) => gl.getUniformLocation(prog, n);
      gl.uniform2f(u("u_res"), canvas.width, canvas.height);
      gl.uniform2f(u("u_mouse"), 0.35, 0.6);
      for (const k of ["bg", "c1", "c2", "c3"] as const) gl.uniform3fv(u(`u_${k}`), rgb(job.colours[k]));
      gl.uniform4fv(u("u_seed"), job.uniforms.u_seed);
      gl.uniform1f(u("u_scale"), job.uniforms.u_scale);
      gl.uniform1f(u("u_hover"), 1);
      const px = new Uint8Array(4);
      // Two moments: a frame that comes out all black and the same at both is a broken one.
      const at = (t: number) => {
        gl.uniform1f(u("u_time"), t);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        let sum = 0;
        for (const [x, y] of [[20, 15], [48, 30], [76, 45], [10, 50]]) {
          gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
          sum += px[0] + px[1] + px[2];
        }
        return sum;
      };
      const a = at(3), b = at(40);
      if (gl.getError() !== gl.NO_ERROR) out.push(`${job.name}: a WebGL error`);
      else if (a === 0 && b === 0) out.push(`${job.name}: black`);
      gl.deleteProgram(prog);
      gl.deleteShader(fs);
    }
    return out;
  }, jobs);
  expect(failed).toEqual([]);
});
