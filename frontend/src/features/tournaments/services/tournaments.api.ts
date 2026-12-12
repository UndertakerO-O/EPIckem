import { API_BASE_URL } from "../../../shared/config/api";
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
