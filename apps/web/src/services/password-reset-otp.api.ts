import { createHttpError, createNetworkError, createInvalidResponseError } from "./api-error";

const opaque = /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/;
async function post(path: string, body: object): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetch(`/api/v1/auth/password-resets${path}`, {
      method: "POST", headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(body), credentials: "omit", cache: "no-store", redirect: "error",
      mode: "same-origin", referrerPolicy: "strict-origin",
    });
  } catch { throw createNetworkError(); }
  if (!response.ok) throw await createHttpError(response);
  if (response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") throw createInvalidResponseError();
  let value: unknown;
  try { value = await response.json(); } catch { throw createInvalidResponseError(); }
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw createInvalidResponseError();
  return value as Record<string, unknown>;
}
export async function requestResetCode(email: string): Promise<string> {
  const result = await post("", { email });
  if (typeof result.challenge !== "string" || !opaque.test(result.challenge)) throw createInvalidResponseError();
  return result.challenge;
}
export async function verifyResetCode(email: string, challenge: string, code: string): Promise<string> {
  const result = await post("/verify", { email, challenge, code });
  if (typeof result.token !== "string" || !opaque.test(result.token)) throw createInvalidResponseError();
  return result.token;
}

