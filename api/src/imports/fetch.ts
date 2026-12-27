import { UserError } from '../errors.ts';

export type Fetcher = (url: string) => Promise<string>;

const MAX_BYTES = 2_000_000;

/** Reads a page from a site this tool trusts. Callers build the address from a checked ID. */
export const fetchText: Fetcher = async (url) => {
  const site = new URL(url).hostname;
  let response: Response;
  try {
    response = await fetch(url, {
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
      headers: { 'user-agent': 'guild-raid-planner' },
    });
  } catch {
    throw new UserError(502, `${site} did not answer`);
  }
  if (response.status === 404) throw new UserError(404, `${site} has nothing at that link`);
  if (!response.ok) throw new UserError(502, `${site} answered with error ${response.status}`);
  const text = await response.text();
  if (text.length > MAX_BYTES) throw new UserError(502, `${site} sent too much data`);
  return text;
};
