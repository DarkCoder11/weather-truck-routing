const FALLBACK_MESSAGE = "Something went wrong while planning the trip. Please try again.";
const OFFLINE_MESSAGE = "Could not reach the server. Check your connection.";

/** Calls the API and returns its JSON. Every failure becomes an Error with a message for the driver. */
export async function requestJson<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, init).catch((error: unknown) => {
    // Fetch throws a TypeError when the server cannot be reached. Aborts pass through.
    throw error instanceof TypeError ? new Error(OFFLINE_MESSAGE) : error;
  });

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(errorMessage(body));
  }

  return body as T;
}

/** Errors are `{detail}` from the server or `{field: [messages]}` from validation. */
function errorMessage(body: unknown): string {
  if (!body || typeof body !== "object") {
    return FALLBACK_MESSAGE;
  }

  const first: unknown = Object.values(body).flat()[0];

  return typeof first === "string" ? first : FALLBACK_MESSAGE;
}
