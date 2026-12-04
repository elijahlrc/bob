import { GLOSSARY } from '../data/glossary';
import { dangerDef, DESCENT_DEPTHS } from '../data/descent';
import type { Controller } from '../run/controller';
import { deeper, depthDangers, depthPrize } from '../run/descent';
import { infoProps } from './info';
import { Reward } from './Reward';
import { sfx } from './sound/engine';

/** What a depth's prize is, in a few words. */
export function prizeText(n: number): string {
  const p = depthPrize(n);
  switch (p.kind) {
    case 'dust':
      return 'Bone Dust';
    case 'rare':
      return 'a fine rare';
    case 'gems':
      return `one of ${p.choices} gems`;
    case 'jewellery':
      return 'a fine ring, amulet or belt';
    case 'unique':
      return 'a unique';
    case 'uniques':
      return `one of ${p.choices} uniques`;
    case 'relics':
      return `one of ${p.choices} relics`;
  }
}

/**
 * The Descent's choice (docs/DESCENT.md), over the cleared map: the prize of the depth just cleared (a pick, when it has cards),
 * then go down or leave. What the next depth brings and pays is shown, and what the character carries down.
 */
export function DescentChoice({ c }: { c: Controller }) {
  const run = c.run!;
  const d = c.descent!;
  const next = d.depth + 1;
  const v = d.start;
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const flasks = Object.values(v.flasks);
  const picking = !!run.reward?.length;
  if (picking) return <Reward c={c} />;
  const more = deeper(d.depth);
  const dangers = more ? depthDangers(run, d.offer, next) : [];
  return (
    <div class="reward-modal" role="dialog" aria-modal="true" aria-labelledby="descent-head">
      <div class="reward-scroll">
        <div class="reward descent" data-paint="panel" data-field="porphyry">
          <h2 id="descent-head" class="lf-h" {...infoProps(GLOSSARY.descent)}>
            {d.depth === 0 ? 'A way down' : more ? `Depth ${d.depth} cleared` : 'The bottom'}
          </h2>
          <div class="reward-sub">
            {d.depth === 0
              ? 'Something below breathes. It has never seen the light, and it is hungry.'
              : d.dust
                ? `${d.dust} Bone Dust`
                : 'The prize is yours.'}
          </div>
          {more && (
            <div class="descent-next">
              <div class="lf-h">
                Depth {next} of {DESCENT_DEPTHS}
              </div>
              <div>Pays {prizeText(next)}.</div>
              <ul class="descent-dangers">
                {dangers.map((x) => (
                  <li key={x.id}>
                    <strong>{dangerDef(x.id).name}:</strong> {dangerDef(x.id).text}
                  </li>
                ))}
              </ul>
              <div class="muted">
                You go down as you are: life {pct(v.life)}, mana {pct(v.mana)}
                {v.es < 1 && <>, energy shield {pct(v.es)}</>}
                {flasks.length > 0 && (
                  <>, flask charges {pct(flasks.reduce((a, b) => a + b, 0) / flasks.length)}</>
                )}
                .
              </div>
            </div>
          )}
          <div class="stop-buttons">
            {more && (
              <button
                class="btn primary"
                onClick={() => {
                  if (!c.descend()) sfx('denied');
                }}
              >
                Go down
              </button>
            )}
            <button
              class="btn"
              onClick={() => {
                if (!c.leaveDescent()) sfx('denied');
              }}
            >
              Leave
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
