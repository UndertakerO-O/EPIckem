import { AUTH_API_BASE_URL } from "../../../shared/config/api";

type AuthResponse = {
  error?: { message?: string };
  message?: string | string[];
};

async function postAuthRequest(
  path: string,
  payload: Record<string, string>,
): Promise<void> {
  if (!AUTH_API_BASE_URL) {
    throw new Error("Authentication is not configured for this site yet.");
  }

  let response: Response;
  try {
    response = await fetch(`${AUTH_API_BASE_URL}/${path}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      "Could not reach the authentication service. Please try again.",
    );
  }

  const result = (await response.json().catch(() => ({}))) as AuthResponse;
  if (!response.ok) {
    const message =
      result.error?.message ??
      (Array.isArray(result.message)
        ? result.message.join(" ")
        : result.message) ??
      "The request could not be completed. Check your details and try again.";
    throw new Error(message);
  }
}

export function signInWithEmail(
  email: string,
  password: string,
): Promise<void> {
  return postAuthRequest("sign-in/email", { email, password });
}

export function signUpWithEmail(
  name: string,
  email: string,
  password: string,
): Promise<void> {
  return postAuthRequest("sign-up/email", { name, email, password });
}
