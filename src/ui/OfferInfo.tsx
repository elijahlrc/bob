import { BOSSES, type BossId } from '../data/bosses';
import { densityDef, type DensityId } from '../data/density';
import { GLOSSARY } from '../data/glossary';
import { affixText, mapAffixDef, rewardText } from '../data/mapAffixes';
import { mapTypeDef } from '../data/mapTypes';
import { FACTION_COLOR, FACTION_GLYPH, FACTION_RULES } from '../data/monsterInfo';
import { PRESENT_SHARE } from '../run/themeInfo';
import type { OfferPreview } from '../run/preview';
import { tapInfo } from './info';
import { hasModifierIcon, onPlayer } from './leaf/mapIcons';

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');
const pct = (f: number) => `${Math.round(f * 100)}%`;

/** The damage types, in the order of the mix (the painted bar colours them, leaf/shapes.ts). */
const MIX_NAME = ['Physical', 'Lightning', 'Cold', 'Fire', 'Chaos'];

/*
 * A map's card as icons (docs/MAP-ICONS.md, layout A): the same rows in the same order on every card, so three cards
 * read across one row at a time: what kind of map (three settings), the spoils, the bonus, the foes, then (after the
 * armies and the damage bar, `OfferInfo`) the modifiers with their numbers. Every icon's words are its tip, on a hover
 * or a tap, and a tap on one goes no further (`tapInfo`), so the card behind it is not picked.
 */

/** A framed icon (a map's kind or a modifier), 44 px; an empty setting has no words. */
function Icon({ id, tip, empty }: { id: string; tip?: string; empty?: boolean }) {
  return (
    <span
      class={'offer-icon' + (empty ? ' empty' : '')}
      data-paint="mapicon"
      data-icon={id}
      {...(empty ? { 'data-frame': 'empty' } : {})}
      role={tip ? 'img' : undefined}
      aria-label={tip}
      {...tapInfo(tip)}
    />
  );
}

/** A small picture with its number beside it (a spoil or a foe); dimmed when the map has none. */
function Cell({ glyph, n, tip }: { glyph: string; n: string | null; tip: string }) {
  return (
    <span class={'offer-cell' + (n === null ? ' none' : '')} {...tapInfo(tip)}>
      <span class="offer-glyph" data-paint="mapglyph" data-glyph={glyph} />
      <span>{n === null ? '—' : n || ' '}</span>
    </span>
  );
}

/**
 * The three settings of what kind of map it is: its type, its monsters' spread, who waits at its end (the Knucklebone Man or
 * the Facet Sister); dark when not.
 */
export function OfferKinds({
  o,
  density,
  knuckle,
  sister,
}: {
  o: OfferPreview;
  density: DensityId;
  knuckle: boolean;
  sister?: boolean;
}) {
  const t = mapTypeDef(o.type);
  const d = densityDef(density);
  return (
    <div class="offer-row offer-kinds">
      {o.type !== 'plain' ? (
        <Icon id={o.type} tip={`${t.name}: ${t.text}`} />
      ) : (
        <Icon id="type" empty />
      )}
      {density !== 'standard' ? (
        <Icon id={density} tip={`${d.name}: ${d.text}`} />
      ) : (
        <Icon id="density" empty />
      )}
      {knuckle ? (
        <Icon id="knucklebone" tip={GLOSSARY.knucklebone} />
      ) : sister ? (
        <Icon id="sister" tip={GLOSSARY.sister} />
      ) : (
        <Icon id="visitor" empty />
      )}
    </div>
  );
}

/** The picture for a bonus, by its words: a chest, a rare pack, a percentage, or what a map type pays. */
function bonusGlyph(t: string): string {
  if (/chest/.test(t)) return 'chest';
  if (/rare pack/.test(t)) return 'rare';
  if (/rarity/.test(t)) return 'rarity';
  if (/experience/.test(t)) return 'experience';
  if (/quantity|currency/.test(t)) return 'quantity';
  return 'prize';
}

/** What the map pays (the three percentages, then its bonus) and who is on it (monsters, magic, rare, bosses). */
export function OfferSpoils({ o }: { o: OfferPreview }) {
  const r = o.rewards;
  if (!r) return null;
  const m = r.monsters;
  const gain = (glyph: string, f: number, what: string, tip: string) => {
    const n = f > 0.0049 ? `+${pct(f)}` : null;
    return <Cell glyph={glyph} n={n} tip={`${what} ${n ?? '—'}: ${tip}`} />;
  };
  const count = (glyph: string, n: number, tip: string) => (
    <Cell glyph={glyph} n={n > 0 ? String(n) : null} tip={tip} />
  );
  return (
    <>
      <div class="offer-row offer-spoils">
        {gain(
          'quantity',
          r.quantity,
          'Item quantity',
          'items dropped, over a plain map of this level (your own gear not counted).',
        )}
        {gain(
          'rarity',
          r.rarity,
          'Item rarity',
          'chance of magic, rare and unique items, over a plain map of this level (your own gear not counted).',
        )}
        {gain(
          'experience',
          r.experience,
          'Experience',
          'experience from kills, over a plain map of this level.',
        )}
      </div>
      <div class="offer-row offer-bonus">
        {r.bonus.map((t) => (
          <Cell
            key={t}
            glyph={bonusGlyph(t)}
            n={t.match(/^\+\d+%?/)?.[0] ?? ''}
            tip={`Bonus: ${t}.`}
          />
        ))}
      </div>
      <div class="offer-row offer-foes">
        {count('monster', m.total, `${m.total} monsters on this map.`)}
        {count('magic', m.magic, `${m.magic} magic monsters.`)}
        {count('rare', m.rare, `${m.rare} rare monsters.`)}
        {count('boss', m.boss, `${m.boss} bosses or champions.`)}
      </div>
    </>
  );
}

/** A modifier's number, short, from its words: "+30%", "−26%", "+2"; none for a flag. */
function affixNumber(text: string): string {
  const m = text.match(/[+-]?\d+%?/);
  if (!m) return '';
  const n = m[0];
  if (/less|slower/.test(text)) return '−' + n.replace(/^[+-]/, '');
  if (/^\d/.test(n)) return '+' + n;
  return n.replace(/^-/, '−');
}

/**
 * The map's modifiers as icons with their numbers, the monsters' first, then the player's; one with no picture yet keeps
 * its sentence.
 */
export function OfferPerils({ o }: { o: OfferPreview }) {
  if (!o.affixes.length) return null;
  const list = [...o.affixes].sort((a, b) => +onPlayer(a) - +onPlayer(b));
  return (
    <div class="offer-row offer-perils">
      {list.map((id) => {
        const a = mapAffixDef(id);
        const text = affixText(a, o.areaLevel);
        const reward = rewardText(a, o.areaLevel);
        const tip = `${a.name}: ${text}${reward ? ` (${reward})` : ''}.`;
        if (!hasModifierIcon(id))
          return (
            <div key={id} class="affix">
              {text} {reward && <span class="muted">({reward})</span>}
            </div>
          );
        return (
          <span key={id} class="offer-peril">
            <Icon id={id} tip={tip} />
            <span class="offer-num">{affixNumber(text) || ' '}</span>
          </span>
        );
      })}
    </div>
  );
}

/** The part of an offer card that says who is on the map (docs/ENEMIES.md 5.1). */
export function OfferInfo({
  o,
  boss,
  more,
}: {
  o: OfferPreview;
  /** The boss that ends the map, on a boss map (docs/BOSSES.md): it takes the champion's place. */
  boss?: BossId;
  /** Show the lines that are left out of a narrow card until it is expanded. */
  more: boolean;
}) {
  const info = o.info;
  if (!info) return null;
  return (
    <div class="offer-info">
      <div class="chips armies">
        {info.factions.map((f) => {
          // A faction's rule, where it applies, is in its tip rather than a line on the card.
          const rule = f.share >= PRESENT_SHARE ? FACTION_RULES[f.id] : undefined;
          return (
            <span
              key={f.id}
              class="chip faction"
              style={{ color: hex(FACTION_COLOR[f.id]) }}
              {...tapInfo(`${f.name}: ${pct(f.share)} of the monsters.${rule ? ' ' + rule : ''}`)}
            >
              {FACTION_GLYPH[f.id]} {f.name} {pct(f.share)}
            </span>
          );
        })}
      </div>
      <div
        class="mixbar"
        data-paint="mix"
        data-mix={info.mix.map((x) => (x >= 0.02 ? x.toFixed(3) : '0')).join(',')}
        {...tapInfo(
          'Damage the monsters deal, by type: ' +
            info.mix
              .map((x, i) => (x >= 0.02 ? `${MIX_NAME[i].toLowerCase()} ${pct(x)}` : ''))
              .filter(Boolean)
              .join(', '),
        )}
      />
      {more && boss && (
        <div class="gate">
          <strong>{BOSSES[boss].name[0].toUpperCase() + BOSSES[boss].name.slice(1)}</strong> waits
          at the end. {BOSSES[boss].brief.join(' ')}
        </div>
      )}
    </div>
  );
}
