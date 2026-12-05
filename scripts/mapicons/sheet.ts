/**
 * The map icon mock-up (docs/MAP-ICONS.md): real offers of one seed (`data.json`, from `data.ts`) as the camp shows them
 * today and in two icon layouts, then every icon drawn so far at its true size and close up. The game's own stylesheets
 * and painter dress it, so the cards are the game's niches. Bundled by `build.mjs` into one page for an Artifact.
 */
import '@fontsource/grenze/400.css';
import '@fontsource/grenze/600.css';
import '@fontsource/jacquard-24/400.css';
import '../../src/ui/styles.css';
import '../../src/ui/fonts.css';
import '../../src/ui/wayside.css';
import '../../src/ui/leaf/leaf.css';
import '../../src/ui/leaf/camp.css';
import '../../src/ui/leaf/camp-extra.css';
import './sheet.css';
import { startPainter } from '../../src/ui/leaf/painter';
import { P } from '../../src/ui/leaf/ramps';
import DATA from './data.json';
import { GLYPHS, KINDS, MONSTER, PLAYER, glyphPainting, iconOf, iconPainting } from './icons';

type Offer = {
  kind: string;
  stop?: string;
  areaLevel: number;
  id?: string;
  theme?: string;
  offset?: number;
  type?: string;
  typeName?: string;
  typeText?: string;
  density?: string;
  densityName?: string;
  densityText?: string;
  knuckle?: boolean;
  affixes?: { id: string; name: string; text: string; reward: string }[];
  rewards?: {
    quantity: number;
    rarity: number;
    experience: number;
    monsters: { total: number; magic: number; rare: number; boss: number };
    bonus: string[];
  };
  factions?: {
    id: string;
    name: string;
    share: number;
    color: number;
    glyph: string;
    rule: string | null;
  }[];
  mix?: number[];
  pressure?: number;
};
const SETS = DATA.camps as unknown as Record<string, Offer[]>;
const AFFIX_WORDS = DATA.words as Record<string, string>;

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
const pct = (f: number) => `${Math.round(f * 100)}%`;
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0');

// Paintings as data URLs, made once per id and size.
const made = new Map<string, string>();
function icon(id: string, px = 44): string {
  const key = `i:${id}:${px}`;
  if (!made.has(key)) {
    const { frame, draw } = iconOf(id);
    made.set(key, iconPainting(id, px / P, frame, draw).toDataURL());
  }
  return made.get(key)!;
}
function glyph(id: string, px = 28): string {
  const key = `g:${id}:${px}`;
  if (!made.has(key)) made.set(key, glyphPainting(id, px / P).toDataURL());
  return made.get(key)!;
}
const img = (src: string, px: number, tip: string, cls = '') =>
  `<img class="px ${cls}" src="${src}" width="${px}" height="${px}" alt="${esc(tip)}" data-tip="${esc(tip)}">`;

/** A modifier's number, short: "+30%", "−26%", "+2"; none for a flag. */
function short(text: string): string {
  const m = text.match(/[+-]?\d+%?/);
  if (!m) return '';
  const n = m[0];
  if (/less|slower/.test(text)) return '−' + n.replace(/^[+-]/, '');
  if (/more|increased|gain|regenerate|penetrate|chance/.test(text) && !/^[+-]/.test(n))
    return '+' + n;
  return n.replace(/^-/, '−');
}

// ---- Today's card, as Camp.tsx draws it ----

function today(o: Offer): string {
  const r = o.rewards!;
  const m = r.monsters;
  const gain = (label: string, f: number) =>
    f > 0.0049
      ? `<span class="pay">${label} <span class="gain">+${Math.round(f * 100)}%</span></span>`
      : `<span class="pay none">${label} —</span>`;
  const count = (n: number, one: string, many: string) =>
    `<span class="pay${n > 0 ? '' : ' none'}">${n > 0 ? `<b>${n}</b>` : '—'} ${n === 1 ? one : many}</span>`;
  const sep = '<i class="pay-sep" data-paint="sep"></i>';
  return `<div class="theme-wrap"><button class="btn theme" data-paint="panel" data-arch data-pearls data-foot>
    <div class="theme-name">${esc(o.theme!)}</div>
    <div class="muted">Level ${o.areaLevel}${o.offset ? ` (${o.offset > 0 ? '+' : '−'}${Math.abs(o.offset)})` : ''}</div>
    ${o.type !== 'plain' ? `<div class="affix kind"><strong>${esc(o.typeName!)}</strong></div>` : ''}
    ${o.knuckle ? '<div class="affix">The Knucklebone Man waits at its end</div>' : ''}
    ${o.density !== 'standard' ? `<div class="affix kind"><strong>${esc(o.densityName!)}</strong></div>` : ''}
    <div class="offer-pays">
      <div class="pays-row">${gain('Quantity', r.quantity)}${sep}${gain('Rarity', r.rarity)}</div>
      <div class="pays-row">${gain('Experience', r.experience)}${sep}${
        r.bonus.length
          ? `<span class="pay">Bonus <span class="gain">${esc(r.bonus.join(', '))}</span></span>`
          : '<span class="pay none">Bonus —</span>'
      }</div>
      <div class="pays-row">${count(m.total, 'monster', 'monsters')}${sep}${count(m.boss, 'boss', 'bosses')}</div>
      <div class="pays-row">${count(m.magic, 'magic', 'magic')}${sep}${count(m.rare, 'rare', 'rare')}</div>
    </div>
    ${armies(o)}
    ${o.affixes!.map((a) => `<div class="affix">${esc(a.text)} <span class="muted">(${esc(a.reward)})</span></div>`).join('')}
  </button></div>`;
}

/** The armies line and the damage bar: kept as they are in both layouts. */
function armies(o: Offer): string {
  return `<div class="offer-info">
    <div class="chips armies">${o
      .factions!.map(
        (f) =>
          `<span class="chip faction" style="color:${hex(f.color)}" data-tip="${esc(
            `${f.name}: ${pct(f.share)} of the monsters.${f.rule && f.share >= 0.25 ? ' ' + f.rule : ''}`,
          )}">${f.glyph} ${esc(f.name)} ${pct(f.share)}</span>`,
      )
      .join('')}</div>
    <div class="mixbar" data-paint="mix" data-mix="${o.mix!.map((x) => (x >= 0.02 ? x.toFixed(3) : '0')).join(',')}" data-tip="${esc(
      'Damage the monsters deal, by type: ' +
        ['physical', 'lightning', 'cold', 'fire', 'chaos']
          .map((n, i) => (o.mix![i] >= 0.02 ? `${n} ${pct(o.mix![i])}` : ''))
          .filter(Boolean)
          .join(', '),
    )}"></div>
  </div>`;
}

// ---- The parts both layouts share ----

const KNUCKLE_TIP =
  'The Knucklebone Man waits at its end: re-roll your gear, paid with what the map drops.';

/** The three settings for what kind of map it is: its type, its monsters' spread, the Knucklebone Man; empty when not. */
function kinds(o: Offer, keepEmpty: boolean): string {
  const cells = [
    o.type !== 'plain' ? img(icon(o.type!), 44, `${o.typeName}: ${o.typeText}`) : null,
    o.density !== 'standard'
      ? img(icon(o.density!), 44, `${o.densityName}: ${o.densityText}`)
      : null,
    o.knuckle ? img(icon('knucklebone'), 44, KNUCKLE_TIP) : null,
  ];
  const tips = [
    'No map type: a plain map.',
    'The usual spread of monsters.',
    'No visitor at its end.',
  ];
  return cells
    .map((c, i) => c ?? (keepEmpty ? img(icon('empty'), 44, tips[i], 'empty') : ''))
    .join('');
}

function spoilCells(o: Offer): string {
  const r = o.rewards!;
  const cell = (id: string, f: number, what: string) =>
    `<span class="mi-cell${f > 0.0049 ? '' : ' none'}">${img(glyph(id), 28, `${what}: ${f > 0.0049 ? '+' + pct(f) : 'as a plain map'} over a plain map of this level (your own gear not counted).`)}<span>${f > 0.0049 ? '+' + pct(f) : '—'}</span></span>`;
  return (
    cell('quantity', r.quantity, 'Item quantity') +
    cell('rarity', r.rarity, 'Item rarity') +
    cell('experience', r.experience, 'Experience')
  );
}
function bonusCells(o: Offer): string {
  const b = o.rewards!.bonus;
  if (!b.length) return '<span class="mi-cell none">no bonus</span>';
  return b
    .map((t) => {
      const id = /chest/.test(t)
        ? 'chest'
        : /rare pack/.test(t)
          ? 'rare'
          : /rarity/.test(t)
            ? 'rarity'
            : 'prize';
      const n = t.match(/^\+\d+/)?.[0] ?? '';
      return `<span class="mi-cell">${img(glyph(id), 28, `Bonus: ${t}.`)}${n ? `<span>${n}</span>` : ''}</span>`;
    })
    .join('');
}
function foeCells(o: Offer): string {
  const m = o.rewards!.monsters;
  const cell = (id: string, n: number, tip: string) =>
    `<span class="mi-cell${n > 0 ? '' : ' none'}">${img(glyph(id), 28, tip)}<span>${n > 0 ? n : '—'}</span></span>`;
  return (
    cell('monster', m.total, `${m.total} monsters on this map.`) +
    cell('magic', m.magic, `${m.magic} magic monsters.`) +
    cell('rare', m.rare, `${m.rare} rare monsters.`) +
    cell('boss', m.boss, `${m.boss} bosses or champions.`)
  );
}
/** The modifiers: those on the monsters first, then those on the player; each with its number. */
function perils(o: Offer): string {
  const list = [...o.affixes!].sort((a, b) => +!!PLAYER[a.id] - +!!PLAYER[b.id]);
  if (!list.length) return '<span class="mi-cell none">no modifiers</span>';
  return list
    .map((a) => {
      const n = short(a.text);
      return `<span class="mi-peril">${img(icon(a.id), 44, `${a.name}: ${a.text} (${a.reward}).`)}<span class="mi-num">${n || '&nbsp;'}</span></span>`;
    })
    .join('');
}

const head = (o: Offer) => `<div class="theme-name">${esc(o.theme!)}</div>
  <div class="muted">Level ${o.areaLevel}${o.offset ? ` (${o.offset > 0 ? '+' : '−'}${Math.abs(o.offset)})` : ''}</div>`;

// ---- Layout A: fixed rows ----

function layoutA(o: Offer): string {
  return `<div class="theme-wrap"><button class="btn theme mi-card" data-paint="panel" data-arch data-pearls data-foot>
    ${head(o)}
    <div class="mi-row mi-kinds">${kinds(o, true)}</div>
    <div class="mi-row mi-spoils">${spoilCells(o)}</div>
    <div class="mi-row mi-bonus">${bonusCells(o)}</div>
    <div class="mi-row mi-foes">${foeCells(o)}</div>
    <div class="mi-row">${armies(o)}</div>
    <div class="mi-row mi-perils">${perils(o)}</div>
  </button></div>`;
}

// ---- Layout B: perils against spoils, with a first read of each ----

/** Five pips for how hard: the bot's threat model (1 = a plain map of an average mix). A first guess, to be judged. */
const dangerPips = (p: number) => (p < 0.7 ? 1 : p < 0.95 ? 2 : p < 1.3 ? 3 : p < 1.75 ? 4 : 5);
/** Five pips for how much it pays: the three percentages together, a bonus counting as a little more. */
function spoilPips(o: Offer): number {
  const r = o.rewards!;
  const v = (1 + r.quantity) * (1 + r.rarity) * (1 + r.experience) * (1 + 0.15 * r.bonus.length);
  return v < 1.08 ? 1 : v < 1.3 ? 2 : v < 1.55 ? 3 : v < 1.85 ? 4 : 5;
}
const pips = (n: number, cls: string, tip: string) =>
  `<span class="mi-pips ${cls}" data-tip="${esc(tip)}">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;

function layoutB(o: Offer): string {
  const d = dangerPips(o.pressure!);
  const s = spoilPips(o);
  return `<div class="theme-wrap"><button class="btn theme mi-card mi-b" data-paint="panel" data-arch data-pearls data-foot>
    ${head(o)}
    <div class="mi-gauges">
      <span class="mi-gauge"><span class="mi-gl">Danger</span>${pips(d, 'danger', `How hard, on the bot's reckoning: ${o.pressure!.toFixed(2)} times a plain map.`)}</span>
      <span class="mi-gauge"><span class="mi-gl">Spoils</span>${pips(s, 'spoils', 'How much it pays, all told, over a plain map of this level.')}</span>
    </div>
    <div class="mi-cols">
      <div class="mi-col">
        <div class="mi-ch">Perils</div>
        <div class="mi-kinds mi-small">${kinds(o, false)}</div>
        <div class="mi-perils mi-stack">${perils(o)}</div>
      </div>
      <div class="mi-col">
        <div class="mi-ch">Spoils</div>
        <div class="mi-list">${spoilCells(o)}${o.rewards!.bonus.length ? bonusCells(o) : ''}</div>
        <div class="mi-list">${foeCells(o)}</div>
      </div>
    </div>
    <div class="mi-row">${armies(o)}</div>
  </button></div>`;
}

// ---- The page ----

const maps = (n: string) => SETS[n].filter((o) => o.kind === 'map');
function set(n: string, f: (o: Offer) => string, extra = ''): string {
  const cards = SETS[n].map((o) =>
    o.kind === 'map'
      ? f(o)
      : `<div class="theme-wrap"><button class="btn theme respite" data-paint="panel" data-field="green" data-arch data-pearls data-foot>
          <div class="theme-name">Respite</div><div class="muted">Level ${o.areaLevel}</div>
          <div class="affix">A few crafts for Bone Dust, then rest and refill everything.</div></button></div>`,
  );
  return `<div class="camp-next ${extra}"><div class="theme-choice">${cards.join('')}</div></div>`;
}

const note = (html: string) =>
  `<div class="mi-note" data-paint="panel" data-field="lapis">${html}</div>`;

function sheetSection(): string {
  const group = (title: string, ids: string[], words: Record<string, string>, framed = true) =>
    `<div class="mi-group"><h3>${title}</h3><div class="mi-icons">${ids
      .map(
        (id) => `<figure class="mi-fig">
          <div class="mi-pics">${framed ? img(icon(id), 132, words[id] ?? id, 'big') + img(icon(id), 44, words[id] ?? id) : img(glyph(id, 84), 84, words[id] ?? id, 'big') + img(glyph(id), 28, words[id] ?? id)}</div>
          <figcaption>${esc(words[id] ?? id)}</figcaption></figure>`,
      )
      .join('')}</div></div>`;
  const words: Record<string, string> = {
    crescendo: 'Crescendo: the monsters grow stronger the longer it lasts',
    quarry: 'Quarry: three champions',
    throng: 'Throng: a huge crowd of weaker monsters',
    holdout: 'Holdout: hold the beacon through eight waves',
    crawl: 'Crawl: three short maps in a row',
    sparse: 'Sparse',
    packed: 'Packed',
    clustered: 'Clustered',
    scattered: 'Scattered',
    knucklebone: 'The Knucklebone Man waits at its end',
    quantity: 'Item quantity',
    rarity: 'Item rarity',
    experience: 'Experience',
    chest: 'A chest',
    prize: "What the map's type pays (a unique on offer, a rare from each champion…)",
    monster: 'Monsters',
    magic: 'Magic monsters',
    rare: 'Rare monsters (and a rare pack as a bonus)',
    boss: 'Bosses and champions',
    ...AFFIX_WORDS,
  };
  return `
    ${group('What kind of map: its type, its spread, a visitor', Object.keys(KINDS), words)}
    ${group('Modifiers on the monsters', Object.keys(MONSTER), words)}
    ${group('Modifiers on the player', Object.keys(PLAYER), words)}
    ${group('Spoils and foes', Object.keys(GLYPHS), words, false)}`;
}

document.getElementById('page')!.innerHTML = `
  <section class="screen mi-band">
    ${note(`<h1>The next map, at a glance</h1>
      <p>A first mock-up for the TODO item "Show the next map's details as icons". The offers are real: one seed's camps on
      maps 45, 47, 14 and 8, and another's on map 74, with everything today's card says. The cards, the wall and every icon are painted by the game's
      own painter. <b>Hover or tap any icon</b> for its words.</p>
      <p class="muted">Two layouts to compare with today's card. Neither is decided; the questions are at the end. Best seen
      on a wide screen, where the three offers stand side by side; below 900 px they stack, as in the game.</p>`)}
  </section>
  <section class="screen mi-band">
    ${note(`<h2>Map 45: today</h2><p class="muted">As the camp shows it now: every modifier a sentence, the rewards a table of words.</p>`)}
    ${set('45', today)}
  </section>
  <section class="screen mi-band">
    ${note(`<h2>Layout A: fixed rows</h2>
      <p>Every card has the same rows in the same order, so the eye can run across the three cards one row at a time:</p>
      <ol>
        <li><b>What kind of map</b>: three settings, always there: its type, its spread of monsters, the Knucklebone Man. An empty one is a dark socket.</li>
        <li><b>Spoils</b>: item quantity, item rarity, experience; then the bonus.</li>
        <li><b>Foes</b>: monsters, magic, rare, bosses.</li>
        <li><b>Who</b>: the armies and the damage bar, as today.</li>
        <li><b>Perils</b>: the modifiers as icons with their number, monsters' first (round), then the player's (a shield).</li>
      </ol>
      <p class="muted">Each modifier's own reward goes into the spoils totals and its tip.</p>`)}
    ${set('45', layoutA)}
  </section>
  <section class="screen mi-band">
    ${note(`<h2>Layout B: perils against spoils</h2>
      <p>The same icons in two columns, what it costs on the left and what it pays on the right, under a first read of each:
      five pips of <b>danger</b> and five of <b>spoils</b>.</p>
      <p class="muted">The danger pips here come from the bot's threat model (how the bot picks its maps) and do not know your
      character; the spoils pips multiply the percentages. Both are placeholders, drawn flat, only there to show the idea: the
      Crescendo reads as the easiest here because the bot's model rates the Swarm low, not because the pips are right.</p>`)}
    ${set('45', layoutB)}
  </section>
  <section class="screen mi-band">
    ${note(`<h2>Layout A on other camps</h2><p class="muted">Map 47 (a Quarry, the Knucklebone Man, three modifiers each), map 14 and map 8 (early, few modifiers, and a Respite).</p>`)}
    ${set('47', layoutA)}
    ${set('14', layoutA)}
    ${set('8', layoutA)}
  </section>
  <section class="screen mi-band">
    ${note(`<h2>Map 74: late, up to four modifiers</h2><p class="muted">From map 60 a map carries three or four modifiers. Today's card, then layout A.</p>`)}
    ${set('74', today)}
    ${set('74', layoutA)}
  </section>
  <section class="screen mi-band">
    ${note(`<h2>On a phone</h2><p class="muted">One card per row, as today, at a phone's width. Today's card on the left, layout A on the right.</p>`)}
    <div class="mi-phones">
      <div class="mi-phone">${today(maps('47')[0])}</div>
      <div class="mi-phone">${layoutA(maps('47')[0])}</div>
    </div>
  </section>
  <section class="screen mi-band">
    ${note(`<h2>The icons</h2>
      <p>Drawn in code, like the relics. The grammar:</p>
      <ul>
        <li>What kind of map it is: a round medallion on porphyry.</li>
        <li>A modifier on the <b>monsters</b>: a round medallion on the dark ground, with a ring of red inside the gold.</li>
        <li>A modifier on the <b>player</b>: a shield on the same dark ground. A red chevron means "less".</li>
        <li>An element always wears its colour: fire red, cold teal, lightning straw, chaos green. A ring round it means the monsters resist it; a sword beside it means they deal it.</li>
        <li>Spoils and foes: small pictures with no frame, beside their numbers.</li>
      </ul>
      <p class="muted">All drawn: the five map types, the four spreads, the Knucklebone Man, all 33 modifiers, and the spoils and foes. Each at three times its size, then its true size.</p>`)}
    <div class="mi-note mi-sheet" data-paint="panel" data-field="lapis">${sheetSection()}</div>
  </section>
  <section class="screen mi-band">
    ${note(`<h2>Questions</h2>
      <ol>
        <li><b>Numbers:</b> does a modifier keep its number beside its icon ("+30%"), or does the number go into the tip?</li>
        <li><b>A read of danger and spoils:</b> layout B's pips, or none? A real one would need to know the character, which the bot's model does only roughly.</li>
        <li><b>Phones:</b> the whole card is the button that starts the map, so a tap that misses an icon starts it. Should a tap pick the card first (with a Go button), or should icons open their words only on a long press?</li>
        <li><b>The rest of the card:</b> do the armies line and the damage bar stay as they are, or become icons too?</li>
      </ol>`)}
  </section>`;

// Tips: on hover with a mouse, on a tap with a finger.
const tip = document.createElement('div');
tip.className = 'mi-tip';
tip.hidden = true;
document.body.append(tip);
const showTip = (el: HTMLElement) => {
  tip.textContent = el.dataset.tip!;
  tip.hidden = false;
  const r = el.getBoundingClientRect();
  const w = tip.offsetWidth;
  const x = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  const above = r.top - tip.offsetHeight - 8;
  tip.style.left = `${x + window.scrollX}px`;
  tip.style.top = `${(above > 8 ? above : r.bottom + 8) + window.scrollY}px`;
};
document.addEventListener('mouseover', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]');
  if (el) showTip(el);
  else tip.hidden = true;
});
document.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]');
  if (el) showTip(el);
  else tip.hidden = true;
});

document.documentElement.classList.add('leaf');
startPainter();
