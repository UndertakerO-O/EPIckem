import { API_BASE_URL } from "../../../shared/config/api";
import { getAuthIdentityHeaders } from "../../auth/services/auth.api";

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { message?: string | string[] }
      | null;
    const message = Array.isArray(body?.message)
      ? body.message.join(" ")
      : body?.message;
    throw new Error(message ?? `Request failed (${response.status}): ${path}`);
  }

  return response.json() as Promise<T>;
}

export type GameOption = {
  id: string;
  name: string;
  description?: string | null;
};

type CreatedTournament = {
  id: string;
  name: string;
  stages?: { id: string }[];
};
type CreatedStage = { id: string };
type LocalUser = { id: string; email: string; displayName: string };

function randomPassword(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export type TournamentDraft = {
  gameId: string;
  createdById: string;
  name: string;
  description: string;
  startsAt: string;
  registrationType: "SOLO";
};

export type StageDraft = {
  name: string;
  format: "SINGLE_ELIMINATION" | "ROUND_ROBIN";
  bestOf: number;
  poolCount?: number;
};

export async function listGames(): Promise<GameOption[]> {
  return requestJson<GameOption[]>("/games");
}

export async function createGame(input: {
  name: string;
  description?: string;
}): Promise<GameOption> {
  return requestJson<GameOption>("/games", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function getOrCreateLocalOrganizer(user: {
  email: string;
  name?: string;
}): Promise<string> {
  const cacheKey = `epickem:local-organizer:${user.email.toLowerCase()}`;
  const cachedId = window.localStorage.getItem(cacheKey);
  if (cachedId) return cachedId;

  const localUser = await requestJson<LocalUser>("/users", {
    method: "POST",
    body: JSON.stringify({
      email: user.email,
      displayName: user.name?.trim() || user.email.split("@")[0],
      password: randomPassword(),
    }),
  });

  window.localStorage.setItem(cacheKey, localUser.id);
  return localUser.id;
}

export async function createTournament(
  input: TournamentDraft,
): Promise<CreatedTournament> {
  return requestJson<CreatedTournament>("/tournaments", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export type PlayerProfileOption = { id: string; nickname: string };

export async function searchPlayers(
  search: string,
): Promise<PlayerProfileOption[]> {
  return requestJson<PlayerProfileOption[]>(
    `/players?search=${encodeURIComponent(search)}`,
  );
}

export async function createPlayerProfile(
  nickname: string,
): Promise<PlayerProfileOption> {
  const authHeaders = await getAuthIdentityHeaders();
  return requestJson<PlayerProfileOption>("/players", {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ nickname }),
  });
}

export async function addPlayerToTournament(
  tournamentId: string,
  playerProfileId: string,
): Promise<void> {
  await requestJson(`/tournaments/${tournamentId}/registrations`, {
    method: "POST",
    body: JSON.stringify({ playerProfileId }),
  });
}

export async function createStage(
  tournamentId: string,
  input: StageDraft,
): Promise<CreatedStage> {
  return requestJson<CreatedStage>(`/tournaments/${tournamentId}/stages`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}
