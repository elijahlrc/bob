import { useEffect, useState } from 'preact/hooks';
import type { MapResult } from '../sim/runMap';
import { reprieveDef } from '../data/reprieves';

/** The map results whose escape has been told, so that coming back to camp from a tab does not tell it again. */
const told = new WeakSet<MapResult>();

/** The Retreat that pulled the character out of a map, if one did. */
export const escapedBy = (res: MapResult | null): string | null =>
  res?.reprieves?.find((id) => reprieveDef(id).family === 'retreat') ?? null;

/** A popup in camp after a Retreat reprieve pulled the character out of a map: what happened, once. */
export function EscapeNotice({ res }: { res: MapResult | null }) {
  const id = escapedBy(res);
  const [open, setOpen] = useState(() => !!id && !!res && !told.has(res));
  const close = () => {
    if (res) told.add(res);
    setOpen(false);
  };
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  if (!open || !id) return null;
  const def = reprieveDef(id);
  return (
    <div class="modal confirm" onClick={close}>
      <div
        class="modal-card confirm-card escape-card lf-panel"
        role="alertdialog"
        aria-label={`${def.name} used`}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 class="lf-h">Your {def.name} pulled you out</h3>
        <div class="item-actions">
          <button class="btn primary" onClick={close}>
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
