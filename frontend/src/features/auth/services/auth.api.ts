import { authClient } from "../auth-client";

function getAuthClient() {
  if (!authClient) {
    throw new Error("Authentication is not configured for this site yet.");
  }
  return authClient;
}

export async function getCurrentUser() {
  const { data, error } = await getAuthClient().getSession();
  if (error) throw new Error(error.message);
  return data?.user ?? null;
}

export async function getAuthIdentityHeaders(): Promise<Record<string, string>> {
  const user = await getCurrentUser();
  if (!user?.id) throw new Error("Sign in again to continue with this action.");

  return {
    "X-Neon-Auth-User-Id": user.id,
    ...(user.email && { "X-Neon-Auth-User-Email": user.email }),
    ...(user.name && { "X-Neon-Auth-User-Name": user.name }),
  };
}

export async function signInWithEmail(email: string, password: string) {
  const { data, error } = await getAuthClient().signIn.email({
    email,
    password,
  });
  if (error) throw new Error(error.message);
  return data?.user ?? null;
}

export async function signUpWithEmail(
  name: string,
  email: string,
  password: string,
) {
  const { data, error } = await getAuthClient().signUp.email({
    name,
    email,
    password,
  });
  if (error) throw new Error(error.message);
  return data?.user ?? null;
}

export async function verifyEmail(email: string, otp: string): Promise<void> {
  const { data, error } = await getAuthClient().$fetch(
    "/email-otp/verify-email",
    {
      method: "POST",
      body: { email, otp },
    },
  );
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Email verification failed. Please try again.");
}

export async function signOut(): Promise<void> {
  const { error } = await getAuthClient().signOut();
  if (error) throw new Error(error.message);
}
