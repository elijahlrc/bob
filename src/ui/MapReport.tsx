import { STAT_TEXT } from '../data/statText';
import { GLOSSARY } from '../data/glossary';
import { DAMAGE_TYPES } from '../mods/types';
import type { ComponentChildren } from 'preact';
import type { Aim, Aims, FlaskGainRow, GainRow, LedgerRow, MapReport } from '../sim/ledger';
import { TypeBar } from './TypeBar';

const f0 = (v: number) => Math.round(v).toLocaleString();
const pct = (v: number) => `${v >= 10 ? Math.round(v) : v.toFixed(1)}%`;
const sum = (d: number[]) => d[0] + d[1] + d[2] + d[3] + d[4];
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A big number short enough for a medallion: 9,876, 12.3k, 456k, 1.23M. */
const short = (v: number) => {
  const n = Math.round(v);
  if (n < 10_000) return n.toLocaleString();
  if (n < 1_000_000) return `${n < 100_000 ? (n / 1000).toFixed(1) : Math.round(n / 1000)}k`;
  return `${(n / 1_000_000).toFixed(n < 10_000_000 ? 2 : 1)}M`;
};

/**
 * The ramp of each damage type (physical, lightning, cold, fire, chaos) in the painted bar and the legend's stones, as
 * the offer cards' damage bar paints them (leaf/shapes.ts).
 */
const TYPE_STONE = ['pearl', 'violet', 'teal', 'vermilion', 'green'];

/** The damage of a whole side by type: one bar and a legend of the types that appear. */
function TypeSplit({ rows }: { rows: LedgerRow[] }) {
  const dmg = [0, 0, 0, 0, 0];
  for (const r of rows) for (let i = 0; i < 5; i++) dmg[i] += r.dmg[i];
  const total = sum(dmg);
  if (total <= 0) return null;
  return (
    <div class="mr-split">
      <TypeBar dmg={dmg} />
      <div class="mr-legend">
        {dmg.map((d, i) =>
          d > 0 ? (
            <span key={i}>
              <i
                class="mr-stone"
                data-paint="sep"
                data-stone={TYPE_STONE[i]}
                data-pk={TYPE_STONE[i]}
              />
              {cap(DAMAGE_TYPES[i])} {pct((d / total) * 100)}
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}

const KIND_TAG: Record<string, string> = {
  minion: 'minion',
  ailment: 'ailment',
};

function Name({ r }: { r: LedgerRow }) {
  const tag = KIND_TAG[r.kind];
  return (
    <td class="mr-name">
      {r.name}
      {tag && <span class="muted"> ({tag})</span>}
    </td>
  );
}

/** What the character dealt, one row per skill, minion or ailment. */
function Dealt({ r }: { r: MapReport }) {
  const rows = r.dealt;
  const all = rows.reduce((s, x) => s + sum(x.dmg), 0);
  const top = rows.length ? sum(rows[0].dmg) : 0;
  if (all <= 0) return <p class="muted">No damage was dealt.</p>;
  return (
    <>
      <TypeSplit rows={rows} />
      <div class="mr-scroll">
        <table class="mr-table">
          <thead>
            <tr>
              <th>Source</th>
              <th class="mr-opt" />
              <th>Damage</th>
              <th>Share</th>
              <th class="mr-opt" title="Average damage a second over the whole map">
                Per second
              </th>
              <th class="mr-opt">Hits</th>
              <th>Crit</th>
              <th title="The biggest single hit">Biggest</th>
              <th class="mr-opt" title="Attacks that missed or were turned aside">
                Missed
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((x) => {
              const t = sum(x.dmg);
              const tries = x.hits + x.misses;
              return (
                <tr key={`${x.kind}${x.name}`}>
                  <Name r={x} />
                  <td class="mr-barcell mr-opt">
                    <TypeBar dmg={x.dmg} scale={top > 0 ? t / top : 0} />
                  </td>
                  <td class="num">{f0(t)}</td>
                  <td class="num">{pct((t / all) * 100)}</td>
                  <td class="num mr-opt">{r.time > 0 ? f0(t / r.time) : '–'}</td>
                  <td class="num mr-opt">{x.hits > 0 ? f0(x.hits) : '–'}</td>
                  <td class="num">{x.hits > 0 ? pct((x.crits / x.hits) * 100) : '–'}</td>
                  <td class="num">{x.max > 0 ? f0(x.max) : '–'}</td>
                  <td class="num mr-opt">{x.misses > 0 ? pct((x.misses / tries) * 100) : '–'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** A source of life by name; life won back on an event is named as its stat says it ("Life on Kill", "Life when you Block"). */
const gainName = (name: string): string =>
  name.startsWith('recover.')
    ? `Life ${(STAT_TEXT[name]?.base ?? '').replace(/^Replenish \{v\}%? (of maximum )?Life /, '')}`
    : name;

/** The life the character gained on the map, one row per source, and what replenish's limit held back (docs/REPLENISH.md). */
function Gained({ rows, held }: { rows: GainRow[]; held: number }) {
  const all = rows.reduce((s, x) => s + x.life, 0);
  if (all < 1 && held < 1) return <p class="muted">No life was gained.</p>;
  return (
    <>
      {all >= 1 && (
        <div class="mr-scroll">
          <table class="mr-table">
            <thead>
              <tr>
                <th>Source</th>
                <th>Life</th>
                <th>Share</th>
              </tr>
            </thead>
            <tbody>
              {rows
                .filter((x) => x.life >= 1)
                .map((x) => (
                  <tr key={x.name}>
                    <td class="mr-name">
                      {gainName(x.name)}
                      {x.replenish && (
                        <span class="muted" title={GLOSSARY.replenish}>
                          {' '}
                          (replenish)
                        </span>
                      )}
                    </td>
                    <td class="num">{f0(x.life)}</td>
                    <td class="num">{pct((x.life / all) * 100)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
      {held >= 1 && (
        <p class="muted mr-line" title={GLOSSARY.replenish}>
          Replenish's limit held back {f0(held)} more.
        </p>
      )}
    </>
  );
}

/** Flask charges gained on the map, by where they came from. */
function FlaskGains({ rows }: { rows: FlaskGainRow[] }) {
  const shown = rows.filter((x) => x.charges >= 0.05);
  if (shown.length === 0) return <p class="muted">No flask charges were gained.</p>;
  return (
    <div class="mr-scroll">
      <table class="mr-table">
        <thead>
          <tr>
            <th>Source</th>
            <th>Charges</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((x) => (
            <tr key={x.name}>
              <td class="mr-name">{x.name}</td>
              <td class="num">
                {x.charges < 10 ? String(Math.round(x.charges * 10) / 10) : f0(x.charges)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A count with its share of `of`, the share left out when the count is nothing. */
const rate = (n: number, of: number) =>
  n > 0 && of > 0 ? `${f0(n)} (${pct((n / of) * 100)})` : f0(n);

/** One kind of hit in the avoidance table: how many, and how many evaded and blocked, each with its rate. */
function AimRow({ name, a }: { name: string; a: Aim }) {
  const aimed = a.landed + a.evaded + a.blocked;
  if (aimed <= 0) return null;
  // Block is rolled on what got past evasion, so its rate is of those, as the sheet's Block is.
  const past = aimed - a.evaded;
  return (
    <tr>
      <td class="mr-name">{name}</td>
      <td class="num">{f0(aimed)}</td>
      <td class="num">{rate(a.evaded, aimed)}</td>
      <td class="num">{rate(a.blocked, past)}</td>
      <td class="num">{f0(a.landed)}</td>
    </tr>
  );
}

/**
 * The hits aimed at the character by kind: attacks (evasion, then attack block), spells (spell dodge, then spell block) and
 * the rest, which nothing avoids. `hits` is every hit that landed.
 */
function Avoided({ aims, hits, who }: { aims: Aims; hits: number; who: string }) {
  const other = Math.max(0, hits - aims.attack.landed - aims.spell.landed);
  return (
    <div class="mr-scroll">
      <table class="mr-table">
        <thead>
          <tr>
            <th>Aimed at {who}</th>
            <th>Hits</th>
            <th>Evaded</th>
            <th title="A share of the hits that got past evasion, as the sheet's Block">Blocked</th>
            <th>Landed</th>
          </tr>
        </thead>
        <tbody>
          <AimRow name="Attacks" a={aims.attack} />
          <AimRow name="Spells" a={aims.spell} />
          {other > 0 && (
            <tr>
              <td class="mr-name">Unavoidable</td>
              <td class="num">{f0(other)}</td>
              <td class="num">–</td>
              <td class="num">–</td>
              <td class="num">{f0(other)}</td>
            </tr>
          )}
        </tbody>
      </table>
      <p class="muted mr-line">Blocked is a share of the hits that got past evasion.</p>
    </div>
  );
}

/** What the character took, one row per monster kind or effect, and what it came out of. `who` is what it is called ("you"). */
function Taken({ r, who }: { r: MapReport; who: string }) {
  const rows = r.taken;
  const all = rows.reduce((s, x) => s + sum(x.dmg), 0);
  const top = rows.length ? sum(rows[0].dmg) : 0;
  const { es, mana, life } = r.pools;
  const hitsTaken = rows.reduce((s, x) => s + x.hits, 0);
  const avoided = r.evaded + r.blocked;
  const aimed = hitsTaken + avoided;
  if (all <= 0 && avoided <= 0) return <p class="muted">Nothing hurt {who}.</p>;
  return (
    <>
      <TypeSplit rows={rows} />
      {all > 0 && (
        <p class="muted mr-line">
          {es <= 0 && mana <= 0
            ? 'All of it came out of life.'
            : `It came out of ${[
                es > 0 && `energy shield ${pct((es / all) * 100)}`,
                mana > 0 && `mana ${pct((mana / all) * 100)}`,
                `life ${pct((life / all) * 100)}`,
              ]
                .filter(Boolean)
                .join(', ')}.`}
        </p>
      )}
      {aimed > 0 && r.aims && <Avoided aims={r.aims} hits={hitsTaken} who={who} />}
      {aimed > 0 && !r.aims && (
        <p class="muted mr-line">
          {f0(aimed)} attacks were aimed at {who}: {f0(hitsTaken)} landed, {f0(r.evaded)} missed{' '}
          {who} and {f0(r.blocked)} were blocked ({pct((avoided / aimed) * 100)} avoided).
        </p>
      )}
      {all > 0 && (
        <div class="mr-scroll">
          <table class="mr-table">
            <thead>
              <tr>
                <th>Source</th>
                <th class="mr-opt" />
                <th>Damage</th>
                <th>Share</th>
                <th class="mr-opt">Hits</th>
                <th title="The biggest single hit">Biggest</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => {
                const t = sum(x.dmg);
                return (
                  <tr key={`${x.kind}${x.name}`}>
                    <Name r={x} />
                    <td class="mr-barcell mr-opt">
                      <TypeBar dmg={x.dmg} scale={top > 0 ? t / top : 0} />
                    </td>
                    <td class="num">{f0(t)}</td>
                    <td class="num">{pct((t / all) * 100)}</td>
                    <td class="num mr-opt">{x.hits > 0 ? f0(x.hits) : '–'}</td>
                    <td class="num">{x.max > 0 ? f0(x.max) : '–'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/**
 * The map report: what each skill dealt, by damage type, and what hurt the character. `who` is what the character is called
 * (the report of a duel's rival says its name); the default is "you".
 */
export function MapReportView({
  r,
  title,
  who = 'you',
  under,
}: {
  r: MapReport;
  title?: string;
  who?: string;
  /** What goes under the title (the duel result: the side's relics). */
  under?: ComponentChildren;
}) {
  const dealt = r.dealt.reduce((s, x) => s + sum(x.dmg), 0);
  const taken = r.taken.reduce((s, x) => s + sum(x.dmg), 0);
  const healed = r.gained?.reduce((s, x) => s + x.life, 0) ?? 0;
  /** One of the few big numbers at the top: a medallion with its name and value. */
  const medal = (label: string, value: string, field = 'lapis,4') => (
    <div class="mr-medal" data-paint="medal" data-field={field} data-medal="big" data-pk={label}>
      <span class="mr-medal-label">{label}</span>
      <b>{value}</b>
    </div>
  );
  return (
    <div class="mreport">
      {title && (
        <h3 class="mr-title" data-paint="panel" data-thin>
          {title}
        </h3>
      )}
      {under}
      <div class="mr-medals">
        {medal('Time', `${r.time.toFixed(0)} s`, 'green,4')}
        {medal('Dealt', short(dealt))}
        {r.time > 0 && medal('Per second', short(dealt / r.time))}
        {medal('Took', short(taken), 'vermilion,4')}
        {r.gained && medal('Healed', short(healed), 'teal,4')}
      </div>
      <div class="mr-panel" data-paint="panel">
        <h4 class="lf-h">Damage {who} dealt</h4>
        <Dealt r={r} />
      </div>
      <div class="mr-panel" data-paint="panel">
        <h4 class="lf-h">Damage {who} took</h4>
        <Taken r={r} who={who} />
      </div>
      {r.gained && (
        <div class="mr-panel" data-paint="panel">
          <h4 class="lf-h">Life {who} gained</h4>
          <Gained rows={r.gained} held={r.replenish?.held ?? 0} />
        </div>
      )}
      {r.flaskGains && (
        <div class="mr-panel" data-paint="panel">
          <h4 class="lf-h">Flask charges {who} gained</h4>
          <FlaskGains rows={r.flaskGains} />
        </div>
      )}
    </div>
  );
}
