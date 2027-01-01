// A browser can hold both: an officer who tries a reviewer link stays an officer.
const KEY = 'officer-key';
const REVIEWER = 'reviewer-key';

export const officerKey = () => localStorage.getItem(KEY);
export const saveOfficerKey = (key: string) => localStorage.setItem(KEY, key);
export const forgetOfficerKey = () => localStorage.removeItem(KEY);
export const officerLink = (key: string) => `${location.origin}/officer#key=${key}`;

/** Null for an officer, whose pages have everything a reviewer's have. */
export const reviewerKey = () => (officerKey() ? null : localStorage.getItem(REVIEWER));
export const saveReviewerKey = (key: string) => localStorage.setItem(REVIEWER, key);
export const forgetReviewerKey = () => localStorage.removeItem(REVIEWER);
export const reviewerLink = (key: string) => `${location.origin}/review#key=${key}`;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  const key = officerKey() ?? reviewerKey();
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(key ? { 'x-officer-key': key } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'No connection. Check your internet and try again.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new ApiError(response.status, data?.error ?? 'Something went wrong. Please try again.');
  }
  return data as T;
}

export const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'Something went wrong. Please try again.';
