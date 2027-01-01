import type { Night, Shortage } from '@raid/shared';
import { BackupList } from './BackupList.tsx';
import type { Send } from './Tools.tsx';

/** Every raid's missing tanks and healers, and who could fill them. */
export function WhoCouldSwitch(props: {
  night: Night;
  shortages: Record<string, Shortage[]>;
  busy: boolean;
  send: Send;
  onClose: () => void;
}) {
  const { night, shortages, busy, send, onClose } = props;
  return (
    <section className="panel stack" aria-label="Who could switch">
      <div className="top">
        <h2>Who could switch</h2>
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
      {night.raids.every((raid) => !shortages[raid.id]?.length) && (
        <p>No raid is short of a tank or healer, or has a healer to spare.</p>
      )}
      {night.raids.map((raid) => (
        <BackupList
          key={raid.id}
          nightId={night.id}
          raid={raid}
          shortages={shortages[raid.id] ?? []}
          busy={busy}
          send={send}
        />
      ))}
    </section>
  );
}
