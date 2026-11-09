import { useState } from 'preact/hooks';
import type { Character } from '../calc/character';
import { supportLive } from '../calc/reach';
import { gemDef } from '../data/gems';
import { typesAllow } from '../data/skillTypes';
import type { GemItem } from '../data/types';
import type { RunState } from '../run/run';
import { introSeen, seeIntro } from './intro';

/**
 * The first support gem a player picks up (docs/PLAYTEST.md 12): a card over the camp, read once per device, saying what a
 * support gem does, with a pairing to try when the main skill takes it, and a button to the Skills tab with the gem picked.
 */
export function SupportIntro({
  run,
  ch,
  onSocket,
}: {
  run: RunState;
  ch: Character;
  onSocket: (uid: number) => void;
}) {
  const [seen, setSeen] = useState(() => introSeen('support'));
  if (seen) return null;
  const g = run.inventory.find(
    (x): x is GemItem => x.kind === 'gem' && gemDef(x.gemId).kind === 'support',
  );
  if (!g) return null;
  const sup = gemDef(g.gemId);
  const main = ch.primary.gemUid !== null ? ch.primary.skill : null;
  const fits =
    sup.kind === 'support' &&
    !!main &&
    typesAllow(sup, new Set(main.types)) &&
    supportLive(sup, main).live;
  const close = () => {
    seeIntro('support');
    setSeen(true);
  };
  return (
    <div class="run-intro" role="dialog" aria-modal="true" aria-labelledby="support-intro-head">
      <div class="run-intro-card" data-paint="panel">
        <h2 id="support-intro-head" class="lf-h">
          A support gem
        </h2>
        <p>
          {sup.name} changes the skills in the same item as it. Put it in a socket beside a skill
          gem.
        </p>
        {fits && <p>Try it with {main!.name}.</p>}
        <div class="intro-foot">
          <button
            class="btn primary"
            onClick={() => {
              close();
              onSocket(g.uid);
            }}
          >
            Socket it
          </button>
          <button class="btn" onClick={close}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
