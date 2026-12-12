import type { Match, MatchSide, Tournament } from "../types";

export const demoTournaments: Tournament[] = [
  {
    id: "demo-single",
    name: "EPIckem Demo Cup — Single Elimination",
    description: "A quick look at the knockout tournament format.",
    startsAt: "2026-12-01T10:00:00.000Z",
    status: "LIVE",
    game: { name: "Rocket League" },
    _count: { registrations: 4, stages: 1 },
    stages: [
      {
        id: "demo-single-stage",
        name: "Single elimination",
        format: "SINGLE_ELIMINATION",
        position: 1,
      },
    ],
    registrations: ["Alex Morgan", "Sam Lee", "Jordan Kim", "Taylor Reed"].map(
      (displayName, index) => ({
        id: `single-player-${index}`,
        user: { displayName },
      }),
    ),
  },
  {
    id: "demo-groups",
    name: "EPIckem Demo Cup — Round Robin",
    description: "Four players meet in a round robin group.",
    startsAt: "2026-12-02T10:00:00.000Z",
    status: "LIVE",
    game: { name: "Rocket League" },
    _count: { registrations: 4, stages: 1 },
    stages: [
      {
        id: "demo-groups-stage",
        name: "Group stage",
        format: "ROUND_ROBIN",
        position: 1,
      },
    ],
    registrations: ["Casey Park", "Riley Chen", "Jamie Fox", "Avery Quinn"].map(
      (displayName, index) => ({
        id: `groups-player-${index}`,
        user: { displayName },
      }),
    ),
  },
];

function demoSide(tournament: Tournament, index: number, score = 0): MatchSide {
  const participant = tournament.registrations?.[index];
  return {
    slot: (index % 2) + 1,
    score,
    registration: participant
      ? { user: participant.user, team: participant.team }
      : null,
  };
}

export function getDemoMatches(tournament: Tournament): Match[] {
  if (tournament.id === "demo-single") {
    return [
      {
        id: "s1",
        round: 1,
        position: 1,
        status: "COMPLETED",
        sides: [demoSide(tournament, 0, 3), demoSide(tournament, 3, 1)],
      },
      {
        id: "s2",
        round: 1,
        position: 2,
        status: "READY",
        sides: [demoSide(tournament, 1), demoSide(tournament, 2)],
      },
      {
        id: "s3",
        round: 2,
        position: 1,
        status: "PENDING",
        sides: [demoSide(tournament, 0), { slot: 2, score: 0 }],
      },
    ];
  }

  return [
    {
      id: "g1",
      round: 1,
      position: 1,
      status: "COMPLETED",
      sides: [demoSide(tournament, 0, 2), demoSide(tournament, 3, 0)],
    },
    {
      id: "g2",
      round: 1,
      position: 2,
      status: "READY",
      sides: [demoSide(tournament, 1), demoSide(tournament, 2)],
    },
    {
      id: "g3",
      round: 2,
      position: 1,
      status: "PENDING",
      sides: [demoSide(tournament, 0), demoSide(tournament, 2)],
    },
    {
      id: "g4",
      round: 2,
      position: 2,
      status: "PENDING",
      sides: [demoSide(tournament, 3), demoSide(tournament, 1)],
    },
  ];
}

export function createDemoMatchMap(): Record<string, Match[]> {
  return Object.fromEntries(
    demoTournaments.flatMap((tournament) => {
      const stageId = tournament.stages?.[0]?.id;
      return stageId ? [[stageId, getDemoMatches(tournament)]] : [];
    }),
  );
}
