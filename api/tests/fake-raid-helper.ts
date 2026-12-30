import type { RaidHelper } from '../src/setup/raid-helper-api.ts';

interface Posted {
  id: string;
  title: string;
  description: string;
  startTime: number;
  softresId?: string;
}

/** Stands in for Raid-Helper, and can fail in the ways the real one might. */
export class FakeRaidHelper {
  /** Every signup that was really posted. */
  posted: Posted[] = [];
  /** Every request to post one. */
  sent: { path: string; body: Record<string, unknown> }[] = [];
  /** Every change to a posted one. */
  edits: Record<string, unknown>[] = [];
  mode: 'fine' | 'lost reply' | 'down' | 'refuses' | 'no sheet' = 'fine';
  /** Whether it can list its signups. */
  listing = true;

  call: RaidHelper = async (method, path, options) => {
    if (method === 'GET') {
      if (!this.listing) throw new Error('down');
      return { status: 200, text: JSON.stringify({ postedEvents: this.posted }) };
    }
    const body = options?.body as Record<string, unknown>;
    if (method === 'PATCH') {
      this.edits.push(body);
      if (this.mode === 'down') throw new Error('down');
      if (this.mode === 'refuses') return { status: 403, text: '{"reason":"missing permission"}' };
      const event = this.posted.find((e) => path === `events/${e.id}`);
      if (!event) return { status: 404, text: '{}' };
      if (typeof body.description === 'string') event.description = body.description;
      if (body.softres && this.mode !== 'no sheet') event.softresId = `New00${this.edits.length}`;
      if (this.mode === 'lost reply') throw new Error('cut off');
      return { status: 200, text: JSON.stringify({ status: 'success', event }) };
    }
    this.sent.push({ path, body });
    if (this.mode === 'down') throw new Error('down');
    if (this.mode === 'refuses') return { status: 403, text: '{"reason":"missing permission"}' };
    const count = this.posted.length;
    const event: Posted = {
      id: String(910000000000000000n + BigInt(count)),
      title: String(body.title),
      description: String(body.description),
      startTime: Number(body.date),
      ...(body.softres && this.mode !== 'no sheet' ? { softresId: `Sheet${count}` } : {}),
    };
    this.posted.push(event);
    if (this.mode === 'lost reply') throw new Error('cut off');
    return { status: 200, text: JSON.stringify({ status: 'success', event }) };
  };
}
