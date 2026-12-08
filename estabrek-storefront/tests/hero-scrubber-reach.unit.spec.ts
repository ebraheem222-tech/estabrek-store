import { test, expect } from "@playwright/test";
import { createFilmScrubber } from "../src/components/cinematic/heroFilmPlayback";

// The opening's film is played forward to the scroll and sought when the scroll is more than PLAY_REACH (2 s of
// film) ahead (heroFilmPlayback.ts). A scroll that ran out of reach WHILE the film was playing stopped the film
// where it was and called that arrived: with the scroll then resting at the film's end (its last eighth is all
// "the end"), the finished opening showed a hijab two or three seconds short of complete until the next scroll.
// Seen on a slow test machine as scenes.spec.ts's film resting at 7.1–7.7 s of 9.9; the numbers below are that run's.
test("a scroll that runs out of reach while the film plays is sought, not called arrived", () => {
  const originals = ["document", "requestAnimationFrame", "cancelAnimationFrame", "HTMLMediaElement"].map(key =>
    [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
  let pending: FrameRequestCallback | null = null;
  try {
    Object.defineProperty(globalThis, "document", { configurable: true, value: { hidden: false, documentElement: { dataset: {} }, addEventListener() {}, removeEventListener() {} } });
    Object.defineProperty(globalThis, "requestAnimationFrame", { configurable: true, value: (callback: FrameRequestCallback) => { pending = callback; return 1; } });
    Object.defineProperty(globalThis, "cancelAnimationFrame", { configurable: true, value: () => { pending = null; } });
    Object.defineProperty(globalThis, "HTMLMediaElement", { configurable: true, value: { HAVE_METADATA: 1, HAVE_CURRENT_DATA: 2 } });
    const beat = (time: number) => { const callback = pending; pending = null; callback?.(time); };
    class PlayingVideo extends EventTarget {
      readyState = 2;
      duration = 9.925;
      seeking = false;
      paused = true;
      playbackRate = 1;
      seeks: number[] = [];
      constructor(private time: number) { super(); }
      get currentTime() { return this.time; }
      set currentTime(value: number) { this.time = value; this.seeks.push(value); }
      /** Moves the film as playback would over `seconds` of the page's time. */
      run(seconds: number) { if (!this.paused) this.time = Math.min(this.duration, this.time + seconds * this.playbackRate); }
      play() { this.paused = false; return Promise.resolve(); }
      pause() { this.paused = true; }
    }
    // The film at 6.8 s, the scroll at 74% of the opening: 1.5 s of film ahead, so it plays there.
    const video = new PlayingVideo(6.8);
    const shown: number[] = [];
    const scrubber = createFilmScrubber(video as unknown as HTMLVideoElement, (i) => shown.push(i), 120, 6, { play: true });
    try {
      scrubber.update(0.738 / 0.88);
      beat(1000);
      expect(video.paused).toBe(false);
      expect(video.seeks).toHaveLength(0);
      // One slow frame later the scroll is at the end: 2.6 s ahead of the film, out of reach.
      video.run(0.12);
      scrubber.update(1);
      beat(1120);
      // Sought to the end (the last key frame's neighbourhood), not left at 7.3 s.
      expect(video.paused).toBe(true);
      expect(video.seeks).toHaveLength(1);
      expect(video.seeks[0]).toBeGreaterThan(video.duration - 0.06);
      // The scroll's last frames all say "the end" again: nothing more is asked of the film, and it shows its end.
      video.dispatchEvent(new Event("seeked"));
      for (let t = 1; t <= 5; t++) { scrubber.update(1); beat(1120 + t * 120); video.run(0.12); }
      expect(video.seeks).toHaveLength(1);
      expect(video.currentTime).toBeGreaterThan(video.duration - 0.06);
      expect(shown.at(-1)).toBeGreaterThanOrEqual(Math.ceil(video.duration * 120) - 1 - 6);
    } finally { scrubber.stop(); }
  } finally {
    for (const [key, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
