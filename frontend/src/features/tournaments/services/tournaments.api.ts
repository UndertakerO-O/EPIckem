import { API_BASE_URL } from "../../../shared/config/api";
import { getAuthToken } from "../../auth/services/auth.api";
import type { Match, Pool, Tournament } from "../types";

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`);
  if (!response.ok) throw new Error(`Request failed: ${path}`);
  return response.json() as Promise<T>;
}

export function listTournaments(): Promise<Tournament[]> {
  return getJson<Tournament[]>("/tournaments");
}

export function getTournament(tournamentId: string): Promise<Tournament> {
  return getJson<Tournament>(`/tournaments/${tournamentId}`);
}

export async function recordMatchResult(
  matchId: string,
  scores: { slot: number; score: number }[],
): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/matches/${matchId}/result`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ scores }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { message?: string }
      | null;
    throw new Error(body?.message ?? "Could not save this match result.");
  }
}

export type MyRegistration = {
  id: string;
  status: string;
  createdAt: string;
  playerProfile: { nickname: string };
};

export async function getMyRegistration(
  tournamentId: string,
): Promise<MyRegistration | null> {
  const token = await getAuthToken();
  const response = await fetch(
    `${API_BASE_URL}/tournaments/${tournamentId}/registrations/me`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { message?: string }
      | null;
    throw new Error(body?.message ?? "Could not check your registration.");
  }
  return (await response.json()) as MyRegistration | null;
}

export async function registerForTournament(
  tournamentId: string,
  nickname: string,
): Promise<MyRegistration> {
  const token = await getAuthToken();
  const response = await fetch(
    `${API_BASE_URL}/tournaments/${tournamentId}/registrations/me`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ nickname }),
    },
  );
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { message?: string }
      | null;
    throw new Error(body?.message ?? "Could not register for this tournament.");
  }
  return (await response.json()) as MyRegistration;
}

export async function getStageData(stageId: string): Promise<{
  stageId: string;
  matches: Match[];
  standings: Pool[];
}> {
  const [matchesResponse, standingsResponse] = await Promise.all([
    fetch(`${API_BASE_URL}/stages/${stageId}/matches`),
    fetch(`${API_BASE_URL}/stages/${stageId}/standings`),
  ]);

  if (!matchesResponse.ok)
    throw new Error(`Could not load matches for stage ${stageId}`);

  return {
    stageId,
    matches: (await matchesResponse.json()) as Match[],
    standings: standingsResponse.ok
      ? ((await standingsResponse.json()) as Pool[])
      : [],
  };
}
