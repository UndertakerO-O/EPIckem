import { computed, onMounted, ref } from "vue";
import { createDemoMatchMap, demoTournaments } from "../data/demo-tournaments";
import {
  getStageData,
  getTournament,
  listTournaments,
} from "../services/tournaments.api";
import type { Match, MatchSide, Pool, Tournament } from "../types";
import { API_BASE_URL } from "../../../shared/config/api";

export function useTournaments() {
  const tournaments = ref<Tournament[]>([]);
  const selectedId = ref("");
  const matchesByStage = ref<Record<string, Match[]>>({});
  const standingsByStage = ref<Record<string, Pool[]>>({});
  const loading = ref(true);
  const apiUnavailable = ref(false);
  const selectedTab = ref<"matches" | "participants">("matches");

  const selectedTournament = computed(
    () => tournaments.value.find(({ id }) => id === selectedId.value) ?? null,
  );
  const selectedStages = computed(() => selectedTournament.value?.stages ?? []);
  const selectedMatches = computed(() =>
    selectedStages.value.flatMap(
      (stage) => matchesByStage.value[stage.id] ?? [],
    ),
  );
  const selectedPools = computed(() =>
    selectedStages.value.flatMap(
      (stage) => standingsByStage.value[stage.id] ?? [],
    ),
  );
  const participants = computed(
    () => selectedTournament.value?.registrations ?? [],
  );
  const completedMatches = computed(
    () =>
      selectedMatches.value.filter(({ status }) => status === "COMPLETED")
        .length,
  );

  function showDemoData(): void {
    tournaments.value = demoTournaments;
    matchesByStage.value = createDemoMatchMap();
    selectedId.value = demoTournaments[0]?.id ?? "";
    apiUnavailable.value = true;
  }

  function participantName(side?: MatchSide): string {
    return (
      side?.registration?.user?.displayName ??
      side?.registration?.team?.name ??
      side?.registration?.playerProfile?.nickname ??
      "To be determined"
    );
  }

  function statusLabel(status: string): string {
    const labels: Record<string, string> = {
      LIVE: "Live",
      READY: "Ready",
      PENDING: "Upcoming",
      COMPLETED: "Completed",
      DRAFT: "Draft",
      REGISTRATION_OPEN: "Registration open",
    };
    return labels[status] ?? status.replaceAll("_", " ").toLowerCase();
  }

  async function loadTournamentStages(tournament: Tournament): Promise<void> {
    const stageData = await Promise.all(
      (tournament.stages ?? []).map(({ id }) => getStageData(id)),
    );

    for (const stage of stageData) {
      matchesByStage.value[stage.stageId] = stage.matches;
      standingsByStage.value[stage.stageId] = stage.standings;
    }
  }

  async function selectTournament(tournament: Tournament): Promise<void> {
    selectedId.value = tournament.id;
    selectedTab.value = "matches";
    if (apiUnavailable.value || !API_BASE_URL) return;

    try {
      const fullTournament = await getTournament(tournament.id);
      const index = tournaments.value.findIndex(
        ({ id }) => id === tournament.id,
      );
      if (index >= 0) tournaments.value[index] = fullTournament;
      await loadTournamentStages(fullTournament);
    } catch {
      showDemoData();
    }
  }

  onMounted(async () => {
    if (!API_BASE_URL) {
      showDemoData();
      loading.value = false;
      return;
    }

    try {
      tournaments.value = await listTournaments();
      if (tournaments.value.length > 0) {
        await selectTournament(tournaments.value[0]);
      } else {
        showDemoData();
      }
    } catch {
      showDemoData();
    } finally {
      loading.value = false;
    }
  });

  return {
    apiUnavailable,
    completedMatches,
    loading,
    matchesByStage,
    participants,
    selectedId,
    selectedMatches,
    selectedPools,
    selectedStages,
    selectedTab,
    selectedTournament,
    selectTournament,
    statusLabel,
    tournaments,
    participantName,
  };
}
