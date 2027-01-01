import type { NightView, Signup } from '@raid/shared';
import { byName } from '../format.ts';

/** Who raided in each raid of a finished night, which officers see in the form that corrects it. */
export function WhoRaided(props: {
  view: NightView;
  people: Map<string, Signup>;
  onClose: () => void;
}) {
  const { view, people, onClose } = props;
  return (
    <section className="panel stack" aria-label="Who raided">
      <div className="top">
        <h2>Who raided</h2>
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="muted">The rosters show who was planned. This is who came.</p>
      {view.night.raids.map((raid) => {
        const came = byName(
          (view.night.raided?.[raid.id] ?? []).flatMap((id) => people.get(id) ?? []),
        );
        return (
          <div key={raid.id}>
            <h3>
              {raid.name} <span className="muted">{came.length}</span>
            </h3>
            <p>{came.map((p) => p.name).join(', ') || 'Nobody is marked.'}</p>
          </div>
        );
      })}
    </section>
  );
}
