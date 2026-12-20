import { browser } from 'wxt/browser';

type IconFrame =
  | 'idle'
  | 'glow-low'
  | 'glow-mid'
  | 'active'
  | 'received-rise'
  | 'received-peak'
  | 'received-fall';

type AnimationFrame = { icon: IconFrame; duration: number };

function iconPaths(frame: IconFrame) {
  if (frame === 'idle') return { 16: 'icon/16.png', 32: 'icon/32.png' };
  return {
    16: `icon/toolbar-${frame}-16.png`,
    32: `icon/toolbar-${frame}-32.png`,
  };
}

const fadeIn: AnimationFrame[] = [
  { icon: 'glow-low', duration: 90 },
  { icon: 'glow-mid', duration: 90 },
];
const fadeOut = [...fadeIn].reverse();

export function createDownloadFeedback() {
  let active: boolean | undefined;
  let pulsing = false;
  let sequence = 0;
  let frameTimer: ReturnType<typeof setTimeout> | undefined;
  let titleTimer: ReturnType<typeof setTimeout> | undefined;
  let update = Promise.resolve();

  const steadyIcon = () => (active ? 'active' : 'idle');
  const steadyTitle = () => (active ? 'Ario — Downloading' : 'Ario');

  function enqueue(write: () => Promise<void>) {
    update = update.then(write).catch(() => undefined);
  }

  function setTitle(title: string) {
    enqueue(() => browser.action.setTitle({ title }));
  }

  function animate(frames: AnimationFrame[], finish: () => IconFrame) {
    clearTimeout(frameTimer);
    const animation = ++sequence;

    function showFrame(index: number) {
      const frame = frames[index];
      const icon = frame?.icon ?? finish();
      enqueue(async () => {
        if (sequence === animation)
          await browser.action.setIcon({ path: iconPaths(icon) });
      });
      if (frame)
        frameTimer = setTimeout(() => showFrame(index + 1), frame.duration);
    }

    showFrame(0);
  }

  function setActive(next: boolean) {
    if (next === active) return;
    const previous = active;
    active = next;
    if (titleTimer === undefined) setTitle(steadyTitle());
    if (!pulsing) animate(next ? fadeIn : previous ? fadeOut : [], steadyIcon);
  }

  function show() {
    clearTimeout(titleTimer);
    setTitle('Ario — Download added');
    titleTimer = setTimeout(() => {
      titleTimer = undefined;
      setTitle(steadyTitle());
    }, 1800);

    pulsing = true;
    animate(
      [
        { icon: steadyIcon(), duration: 55 },
        { icon: 'received-rise', duration: 90 },
        { icon: 'received-peak', duration: 155 },
        { icon: 'received-fall', duration: 160 },
      ],
      () => {
        pulsing = false;
        return steadyIcon();
      },
    );
  }

  return { setActive, show };
}
