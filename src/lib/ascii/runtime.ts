import type { Scene, SceneContext } from './core';

/** Shortest time between frames, in milliseconds. Screens above 100 Hz skip some, to save battery. */
const FULL_RATE = 10.5;
/** About 30 frames a second on any screen, for devices that cannot keep up. */
const HALF_RATE = 28;
/** An average gap above this, in milliseconds, means that frames are being lost. */
const SLOW_GAP = 24;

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
let interval = FULL_RATE;
let lastTick = 0;
let averageGap = 16;

const isReduced = () => motionQuery?.matches ?? false;

function draw({ scene, isReady }: Entry, now: number, delta = 0) {
  if (isReady) scene.frame(isReduced() ? scene.still : now / 1000 + scene.still, delta);
}

/** Drops to half the frames when the device falls behind: a steady 30 looks better than an uneven 45. */
function pace(now: number) {
  averageGap += (Math.min(now - lastTick, 40) - averageGap) * 0.03;
  lastTick = now;
  if (averageGap > SLOW_GAP) interval = HALF_RATE;
}

function tick(now: number) {
  request = requestAnimationFrame(tick);
  pace(now);
  if (now - previous < interval) return;
  const delta = Math.min((now - previous) / 1000, 0.05);
  previous = now;
  for (const entry of entries.values()) {
    if (entry.isVisible && entry.scene.animated) draw(entry, now, delta);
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
      // Other scenes are on screen now, so give the full rate another chance.
      interval = FULL_RATE;
      averageGap = 16;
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
