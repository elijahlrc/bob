import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { Controller } from '../run/controller';
import { FLASK_REFILL } from '../data/glossary';
import { isCoarse } from './device';
import { seeIntro } from './intro';
import { uiZoom } from './uiScale';

type Rect = { left: number; right: number; top: number; bottom: number };
type Spots = {
  life: Rect | null;
  mana: Rect | null;
  speeds: Rect | null;
  skills: Rect | null;
  flasks: Rect | null;
  abandon: Rect | null;
  W: number;
  H: number;
};

/** The HUD's controls and icons, in interface pixels (the layer may be zoomed, uiScale.ts). */
function measure(): Spots {
  const z = uiZoom();
  const rect = (sel: string): Rect | null => {
    const r = document.querySelector(`.hud ${sel}`)?.getBoundingClientRect();
    return r && r.width > 0
      ? { left: r.left / z, right: r.right / z, top: r.top / z, bottom: r.bottom / z }
      : null;
  };
  return {
    W: window.innerWidth / z,
    H: window.innerHeight / z,
    life: rect('.orb.life'),
    mana: rect('.orb.mana'),
    speeds: rect('.speeds'),
    skills: rect('.skillbar'),
    flasks: rect('.flasks'),
    abandon: rect('.hud-abandon'),
  };
}

/** A tag above an element, centred on it and kept on the screen. */
function Above({ r, H, children }: { r: Rect; H: number; children: ComponentChildren }) {
  return (
    <div
      class="intro-tag"
      data-paint="panel"
      data-thin
      style={{
        left: `${(r.left + r.right) / 2}px`,
        bottom: `${H - r.top + 8}px`,
        transform: 'translateX(-50%)',
      }}
    >
      {children}
    </div>
  );
}

/**
 * The first map of a player's first run (docs/NEWPLAYER.md N9, docs/PLAYTEST.md 1): the map waits, paused, under three
 * cards read one after the other: what the game is, what the player controls (with tags on pause, speed and Abandon), and
 * the icons that explain themselves (tags on the orbs, the flasks and the skills). Only the card's button moves it on, and
 * it is not shown again.
 */
export function FirstMap({ c, onDone }: { c: Controller; onDone: () => void }) {
  const [spots, setSpots] = useState<Spots>(() => measure());
  const [step, setStep] = useState(0);
  useLayoutEffect(() => {
    const again = () => setSpots(measure());
    again();
    window.addEventListener('resize', again);
    return () => window.removeEventListener('resize', again);
  }, []);
  useEffect(() => {
    if (!c.paused) c.togglePause();
  }, []);
  const done = () => {
    seeIntro('map');
    if (c.paused) c.togglePause();
    onDone();
  };
  const { life, mana, speeds, skills, flasks, abandon, W, H } = spots;
  const hover = isCoarse() ? 'Tap' : 'Hover over';
  // The speed buttons are a row under the dock, or a column down the right edge on a phone. The tag goes beside a row
  // when there is room before the life orb, above it when there is not, and to the left of a column (with the card
  // below the column, clear of it).
  const column = !!speeds && speeds.bottom - speeds.top > speeds.right - speeds.left;
  const side = !column && !!(speeds && life && speeds.left - life.right > 260);
  const cards = [
    {
      head: 'Your character fights on its own',
      text: ['You watch each map. Between maps, you make your character stronger.'],
    },
    {
      head: 'What you control',
      text: [
        'Pause or adjust the game speed, at any time.',
        'Abandon map leaves a map early, keeping what you found.',
      ],
    },
    {
      head: `${hover} the icons`,
      text: [
        'Your life, mana, flasks and skills each say more.',
        `Flasks are drunk on their own. ${FLASK_REFILL}`,
      ],
    },
  ];
  const card = cards[step];
  const last = step === cards.length - 1;
  return (
    <div class="intro-layer">
      <div
        class="intro-card"
        data-paint="panel"
        style={
          column && speeds ? { top: `${Math.max(H * 0.16, speeds.bottom + 16)}px` } : undefined
        }
      >
        <div class="intro-head lf-h">{card.head}</div>
        {card.text.map((t, i) => (
          <div key={i} class="intro-text">
            {t}
          </div>
        ))}
        <div class="intro-foot">
          <span class="muted">
            {step + 1} / {cards.length}
          </span>
          <button
            class="btn primary"
            data-sfx={last ? 'begin' : undefined}
            onClick={() => (last ? done() : setStep(step + 1))}
          >
            {last ? 'Begin' : 'Next'}
          </button>
        </div>
      </div>
      {step === 1 && speeds && (
        <div
          class="intro-tag"
          data-paint="panel"
          data-thin
          style={
            column
              ? {
                  right: `${W - speeds.left + 8}px`,
                  top: `${(speeds.top + speeds.bottom) / 2 - 24}px`,
                }
              : side
                ? {
                    right: `${W - speeds.left + 10}px`,
                    bottom: `${H - speeds.bottom}px`,
                  }
                : {
                    left: `${(speeds.left + speeds.right) / 2}px`,
                    bottom: `${H - speeds.top + 8}px`,
                    transform: 'translateX(-50%)',
                  }
          }
        >
          {column || side ? 'Pause and game speed →' : 'Pause and game speed ↓'}
        </div>
      )}
      {step === 1 && abandon && (
        <div
          class="intro-tag"
          data-paint="panel"
          data-thin
          style={{ right: `${Math.max(8, W - abandon.right)}px`, top: `${abandon.bottom + 8}px` }}
        >
          Abandon ↑
        </div>
      )}
      {step === 2 && life && (
        <div
          class="intro-tag"
          data-paint="panel"
          data-thin
          style={{ left: `${Math.max(8, life.left)}px`, bottom: `${H - life.top + 8}px` }}
        >
          ↓ Life
        </div>
      )}
      {step === 2 && mana && (
        <div
          class="intro-tag"
          data-paint="panel"
          data-thin
          style={{ right: `${Math.max(8, W - mana.right)}px`, bottom: `${H - mana.top + 8}px` }}
        >
          Mana ↓
        </div>
      )}
      {step === 2 && flasks && (
        <Above r={flasks} H={H}>
          Flasks ↓
        </Above>
      )}
      {step === 2 && skills && (
        <Above r={skills} H={H}>
          Skills ↓
        </Above>
      )}
    </div>
  );
}
