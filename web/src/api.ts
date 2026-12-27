const KEY = 'officer-key';

export const officerKey = () => localStorage.getItem(KEY);
export const saveOfficerKey = (key: string) => localStorage.setItem(KEY, key);
export const forgetOfficerKey = () => localStorage.removeItem(KEY);
export const officerLink = (key: string) => `${location.origin}/officer#key=${key}`;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(method: string, path: string, body?: unknown): Promise<T> {
  const key = officerKey();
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
