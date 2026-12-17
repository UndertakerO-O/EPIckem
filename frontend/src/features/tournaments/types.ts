export type MatchSide = {
  slot: number;
  score: number;
  registration?: {
    user?: { displayName: string } | null;
    team?: { name: string } | null;
    playerProfile?: { nickname: string } | null;
  } | null;
};

export type Match = {
  id: string;
  round: number;
  position: number;
  status: string;
  scheduledAt?: string | null;
  sides: MatchSide[];
};

export type Standing = {
  registrationId: string;
  name: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  rank: number;
};

export type Pool = { poolId: string; name: string; standings: Standing[] };
export type Stage = {
  id: string;
  name: string;
  format: string;
  position: number;
};

export type Participant = {
  id: string;
  user?: { displayName: string } | null;
  team?: { name: string } | null;
  playerProfile?: { id: string; nickname: string } | null;
};

export type Tournament = {
  id: string;
  name: string;
  slug?: string;
  description?: string | null;
  startsAt: string;
  status: string;
  registrationType?: "SOLO" | "TEAM";
  capacity?: number | null;
  game?: { name: string };
  _count?: { registrations: number; stages: number };
  stages?: Stage[];
  registrations?: Participant[];
};
