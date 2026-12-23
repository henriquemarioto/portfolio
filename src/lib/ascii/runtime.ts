import type { Scene, SceneContext } from './core';

const FRAME_INTERVAL = 38;

interface Entry {
  scene: Scene;
  isReady: boolean;
  isVisible: boolean;
}

const entries = new Map<Element, Entry>();
let motionQuery: MediaQueryList | undefined;
let resizeObserver: ResizeObserver | undefined;
let visibilityObserver: IntersectionObserver | undefined;
let request = 0;
let previous = 0;

const isReduced = () => motionQuery?.matches ?? false;

function draw({ scene, isReady }: Entry, now: number) {
  if (isReady) scene.frame(isReduced() ? scene.still : now / 1000 + scene.still);
}

function tick(now: number) {
  request = requestAnimationFrame(tick);
  if (now - previous < FRAME_INTERVAL) return;
  previous = now;
  for (const entry of entries.values()) {
    if (entry.isVisible && entry.scene.animated) draw(entry, now);
  }
}

/** Runs the loop only while something on screen moves. */
function schedule() {
  const isNeeded =
    !isReduced() && [...entries.values()].some(entry => entry.isVisible && entry.scene.animated);
  if (isNeeded && !request) request = requestAnimationFrame(tick);
  if (!isNeeded && request) {
    cancelAnimationFrame(request);
    request = 0;
  }
}

function onMotionChange() {
  schedule();
  if (isReduced()) for (const entry of entries.values()) draw(entry, 0);
}

/** With reduced motion the loop is off, so scenes tied to the scroll position redraw here. */
function onScroll() {
  if (!isReduced()) return;
  for (const entry of entries.values()) if (entry.isVisible && entry.scene.followsScroll) draw(entry, 0);
}

function start() {
  if (motionQuery) return;
  motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  motionQuery.addEventListener('change', onMotionChange);
  window.addEventListener('scroll', onScroll, { passive: true });
  resizeObserver = new ResizeObserver(changes => {
    for (const { target } of changes) {
      const entry = entries.get(target);
      if (!entry) continue;
      entry.isReady = entry.scene.resize();
      draw(entry, performance.now());
    }
  });
  visibilityObserver = new IntersectionObserver(
    changes => {
      for (const { target, isIntersecting } of changes) {
        const entry = entries.get(target);
        if (entry) entry.isVisible = isIntersecting;
      }
      schedule();
    },
    { rootMargin: '80px' }
  );
}

/** Resolves the canvas's own font, waiting briefly for it so the first frame is measured right. */
async function loadFont(canvas: HTMLCanvasElement) {
  const font = getComputedStyle(canvas).fontFamily;
  const timeout = new Promise(resolve => setTimeout(resolve, 2500));
  await Promise.race([document.fonts.load(`500 13px ${font}`), timeout]).catch(() => undefined);
  return font;
}

/** Resolves when the element is about to enter the screen, so scenes far below do not slow the load. */
function approach(element: Element, signal: AbortSignal) {
  return new Promise<void>(resolve => {
    const observer = new IntersectionObserver(
      changes => {
        if (!changes.some(change => change.isIntersecting)) return;
        observer.disconnect();
        resolve();
      },
      { rootMargin: '400px' }
    );
    observer.observe(element);
    signal.addEventListener('abort', () => observer.disconnect());
  });
}

/** Attaches a scene to a canvas. Returns a function that removes it. */
export function mountScene(canvas: HTMLCanvasElement, create: (context: SceneContext) => Promise<Scene>) {
  const unmount = new AbortController();
  start();
  const ready = approach(canvas, unmount.signal)
    .then(() => loadFont(canvas))
    .then(font => (unmount.signal.aborted ? undefined : create({ canvas, font, reducedMotion: isReduced })))
    .then(scene => {
      if (!scene) return;
      if (unmount.signal.aborted) return scene.dispose?.();
      entries.set(canvas, { scene, isReady: false, isVisible: true });
      resizeObserver?.observe(canvas);
      visibilityObserver?.observe(canvas);
      canvas.dataset.ready = 'true';
      schedule();
    });
  // The drawing is decoration: the page stays complete without it.
  ready.catch(error => console.error('ASCII scene failed to start', error));

  return () => {
    unmount.abort();
    const entry = entries.get(canvas);
    if (!entry) return;
    entries.delete(canvas);
    resizeObserver?.unobserve(canvas);
    visibilityObserver?.unobserve(canvas);
    entry.scene.dispose?.();
    schedule();
  };
}
