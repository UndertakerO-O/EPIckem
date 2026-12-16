<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import SiteHeader from "../../../shared/components/SiteHeader.vue";
import { getCurrentUser } from "../../auth/services/auth.api";
import {
  addPlayerToTournament,
  createPlayerProfile,
  createGame,
  createStage,
  createTournament as createTournamentRequest,
  getOrCreateLocalOrganizer,
  listGames,
  searchPlayers,
  type GameOption,
  type PlayerProfileOption,
} from "../services/admin.api";
import {
  getStageData,
  getTournament,
  listTournaments,
  recordMatchResult,
} from "../../tournaments/services/tournaments.api";
import type { Match, Tournament } from "../../tournaments/types";
import "../styles/admin.css";

const user = ref<Awaited<ReturnType<typeof getCurrentUser>>>(null);
const authLoading = ref(true);
const loading = ref(false);
const savingMatchId = ref("");
const errorMessage = ref("");
const successMessage = ref("");
const tournaments = ref<Tournament[]>([]);
const games = ref<GameOption[]>([]);
const selectedTournament = ref<Tournament | null>(null);
const selectedStageId = ref("");
const matches = ref<Match[]>([]);
const scores = ref<Record<string, { first: number; second: number }>>({});
const homePath = window.location.pathname;
const activePanel = ref<"setup" | "scores">("setup");
const setupBusy = ref(false);
const gameName = ref("");
const gameDescription = ref("");
const tournamentDraft = ref({
  gameId: "",
  name: "",
  description: "",
  startsAt: new Date(Date.now() + 86400000).toISOString().slice(0, 16),
});
const participantSearch = ref("");
const playerResults = ref<PlayerProfileOption[]>([]);
const playerSearchDone = ref(false);
const stageDraft = ref({
  name: "Main stage",
  format: "SINGLE_ELIMINATION" as "SINGLE_ELIMINATION" | "ROUND_ROBIN",
  bestOf: 1,
  poolCount: 1,
});
const setupStep = ref<"tournament" | "participants" | "stage">("tournament");

const selectedStage = computed(
  () => selectedTournament.value?.stages?.find(({ id }) => id === selectedStageId.value) ?? null,
);
const rounds = computed(() => {
  const grouped = new Map<number, Match[]>();
  for (const match of matches.value) {
    const round = grouped.get(match.round) ?? [];
    round.push(match);
    grouped.set(match.round, round);
  }
  return [...grouped.entries()]
    .sort(([left], [right]) => left - right)
    .map(([round, roundMatches]) => ({
      round,
      matches: roundMatches.sort((left, right) => left.position - right.position),
    }));
});
const confirmedParticipantCount = computed(
  () => selectedTournament.value?.registrations?.length ?? 0,
);

function participantName(match: Match, slot: number): string {
  const side = match.sides.find((candidate) => candidate.slot === slot);
  return (
    side?.registration?.playerProfile?.nickname ??
    side?.registration?.user?.displayName ??
    side?.registration?.team?.name ??
    "Waiting for qualifier"
  );
}

function canSubmit(match: Match): boolean {
  return (
    match.sides.length === 2 &&
    match.sides.every((side) => side.registration) &&
    match.status !== "CANCELLED" &&
    match.status !== "FORFEITED" &&
    Number.isInteger(scores.value[match.id]?.first) &&
    Number.isInteger(scores.value[match.id]?.second) &&
    scores.value[match.id].first >= 0 &&
    scores.value[match.id].second >= 0 &&
    !(selectedStage.value?.format === "SINGLE_ELIMINATION" &&
      scores.value[match.id].first === scores.value[match.id].second)
  );
}

async function loadStage(stageId: string): Promise<void> {
  if (!stageId) {
    matches.value = [];
    return;
  }
  const data = await getStageData(stageId);
  matches.value = data.matches;
  scores.value = {
    ...scores.value,
    ...Object.fromEntries(
      data.matches.map((match) => {
        const first = match.sides.find((side) => side.slot === 1)?.score ?? 0;
        const second = match.sides.find((side) => side.slot === 2)?.score ?? 0;
        return [match.id, { first, second }];
      }),
    ),
  };
}

async function chooseTournament(tournamentId: string): Promise<void> {
  errorMessage.value = "";
  successMessage.value = "";
  selectedStageId.value = "";
  matches.value = [];
  if (!tournamentId) return;
  loading.value = true;
  try {
    const tournament = await getTournament(tournamentId);
    selectedTournament.value = tournament;
    const firstStage = [...(tournament.stages ?? [])].sort(
      (left, right) => left.position - right.position,
    )[0];
    if (firstStage) {
      selectedStageId.value = firstStage.id;
      await loadStage(firstStage.id);
    }
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Could not load this tournament.";
  } finally {
    loading.value = false;
  }
}

async function changeStage(stageId: string): Promise<void> {
  selectedStageId.value = stageId;
  errorMessage.value = "";
  successMessage.value = "";
  loading.value = true;
  try {
    await loadStage(stageId);
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Could not load this stage.";
  } finally {
    loading.value = false;
  }
}

async function submitScore(match: Match): Promise<void> {
  errorMessage.value = "";
  successMessage.value = "";
  if (!canSubmit(match)) {
    errorMessage.value = "Enter valid scores for both participants. Knockout matches cannot end in a draw.";
    return;
  }

  savingMatchId.value = match.id;
  try {
    await recordMatchResult(match.id, [
      { slot: 1, score: scores.value[match.id].first },
      { slot: 2, score: scores.value[match.id].second },
    ]);
    await loadStage(selectedStageId.value);
    successMessage.value = "Result saved. The bracket has been updated.";
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Could not save this result.";
  } finally {
    savingMatchId.value = "";
  }
}

async function loadAdminData(): Promise<void> {
  [tournaments.value, games.value] = await Promise.all([
    listTournaments(),
    listGames(),
  ]);
  if (!tournamentDraft.value.gameId && games.value[0]) {
    tournamentDraft.value.gameId = games.value[0].id;
  }
  if (!selectedTournament.value && tournaments.value[0]) {
    await chooseTournament(tournaments.value[0].id);
  }
}

async function submitGame(): Promise<void> {
  errorMessage.value = "";
  successMessage.value = "";
  setupBusy.value = true;
  try {
    const game = await createGame({
      name: gameName.value.trim(),
      description: gameDescription.value.trim() || undefined,
    });
    games.value = [...games.value, game].sort((a, b) => a.name.localeCompare(b.name));
    tournamentDraft.value.gameId = game.id;
    gameName.value = "";
    gameDescription.value = "";
    successMessage.value = `Game “${game.name}” created.`;
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Could not create the game.";
  } finally {
    setupBusy.value = false;
  }
}

async function submitTournament(): Promise<void> {
  errorMessage.value = "";
  successMessage.value = "";
  if (!user.value?.email) {
    errorMessage.value = "The signed-in account does not provide an email address.";
    return;
  }
  setupBusy.value = true;
  try {
    const createdById = await getOrCreateLocalOrganizer({
      email: user.value.email,
      name: user.value.name ?? undefined,
    });
    const created = await createTournamentRequest({
      ...tournamentDraft.value,
      createdById,
      startsAt: new Date(tournamentDraft.value.startsAt).toISOString(),
      registrationType: "SOLO",
    });
    await loadAdminData();
    await chooseTournament(created.id);
    setupStep.value = "participants";
    activePanel.value = "setup";
    successMessage.value = "Tournament created. Add solo participants to continue.";
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Could not create the tournament.";
  } finally {
    setupBusy.value = false;
  }
}

async function submitPlayerSearch(): Promise<void> {
  const search = participantSearch.value.trim();
  if (search.length < 2) {
    errorMessage.value = "Enter at least two characters to search for a player.";
    playerResults.value = [];
    return;
  }
  errorMessage.value = "";
  successMessage.value = "";
  playerSearchDone.value = false;
  try {
    playerResults.value = await searchPlayers(search);
    playerSearchDone.value = true;
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Could not search players.";
  }
}

async function addPlayer(player: PlayerProfileOption): Promise<void> {
  if (!selectedTournament.value) return;
  errorMessage.value = "";
  successMessage.value = "";
  setupBusy.value = true;
  try {
    await addPlayerToTournament(selectedTournament.value.id, player.id);
    await chooseTournament(selectedTournament.value.id);
    playerResults.value = playerResults.value.filter(({ id }) => id !== player.id);
    successMessage.value = `${player.nickname} added to the tournament.`;
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Could not add this player.";
  } finally {
    setupBusy.value = false;
  }
}

async function createAndAddPlayer(): Promise<void> {
  if (!selectedTournament.value) return;
  errorMessage.value = "";
  successMessage.value = "";
  setupBusy.value = true;
  try {
    const player = await createPlayerProfile(participantSearch.value.trim());
    await addPlayerToTournament(selectedTournament.value.id, player.id);
    await chooseTournament(selectedTournament.value.id);
    playerResults.value = [];
    successMessage.value = `${player.nickname} profile created and added to the tournament.`;
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Could not create this player.";
  } finally {
    setupBusy.value = false;
  }
}

async function submitStage(): Promise<void> {
  if (!selectedTournament.value) return;
  errorMessage.value = "";
  successMessage.value = "";
  setupBusy.value = true;
  try {
    const createdStage = await createStage(selectedTournament.value.id, {
      name: stageDraft.value.name.trim(),
      format: stageDraft.value.format,
      bestOf: stageDraft.value.bestOf,
      ...(stageDraft.value.format === "ROUND_ROBIN"
        ? { poolCount: stageDraft.value.poolCount }
        : {}),
    });
    await loadAdminData();
    await chooseTournament(selectedTournament.value.id);
    selectedStageId.value = createdStage.id;
    await changeStage(createdStage.id);
    setupStep.value = "stage";
    activePanel.value = "scores";
    successMessage.value = "Stage generated. You can now enter match results.";
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Could not generate the stage.";
  } finally {
    setupBusy.value = false;
  }
}

onMounted(async () => {
  try {
    user.value = await getCurrentUser();
    if (!user.value) return;
    loading.value = true;
    await loadAdminData();
  } catch (error) {
    errorMessage.value = error instanceof Error ? error.message : "Could not load the admin panel.";
  } finally {
    authLoading.value = false;
    loading.value = false;
  }
});
</script>

<template>
  <div class="admin-shell">
    <SiteHeader />
    <main class="admin-main">
      <a class="admin-back" :href="`${homePath}#tournaments`">← Back to tournaments</a>
      <section v-if="authLoading" class="admin-state">Checking your session…</section>
      <section v-else-if="!user" class="admin-state admin-signin">
        <span class="admin-eyebrow">ADMINISTRATION</span>
        <h1>Sign in to manage tournaments</h1>
        <p>Use your EPIckem account to open the tournament controls.</p>
        <a class="admin-primary" :href="`${homePath}?auth=login`">Sign in <span>↗</span></a>
      </section>
      <template v-else>
        <div class="admin-heading">
          <div>
            <span class="admin-eyebrow">TOURNAMENT CONTROL</span>
            <h1>Admin panel</h1>
            <p>Manage match results and follow each bracket as it progresses.</p>
          </div>
          <span class="admin-user"><i>{{ user.name?.slice(0, 1).toUpperCase() ?? "A" }}</i>{{ user.name ?? user.email }}</span>
        </div>

        <div class="admin-notice" role="note">
          <b>Development note</b>
          <span>All signed-in users can currently access these controls because the backend has no admin-role guard yet. Participant entries are local tournament profiles, separate from Neon Auth accounts.</span>
        </div>

        <nav class="admin-tabs" aria-label="Admin tools">
          <button :class="{ active: activePanel === 'setup' }" type="button" @click="activePanel = 'setup'">Create tournament</button>
          <button :class="{ active: activePanel === 'scores' }" type="button" @click="activePanel = 'scores'">Manage brackets and scores</button>
        </nav>

        <p v-if="errorMessage" class="admin-message error" role="alert">{{ errorMessage }}</p>
        <p v-if="successMessage" class="admin-message success" role="status">{{ successMessage }}</p>

        <section v-if="activePanel === 'setup'" class="setup-panel">
          <div class="setup-steps" aria-label="Tournament setup steps">
            <button type="button" :class="{ current: setupStep === 'tournament' }" @click="setupStep = 'tournament'"><i>1</i> Tournament</button>
            <button type="button" :disabled="!selectedTournament" :class="{ current: setupStep === 'participants' }" @click="setupStep = 'participants'"><i>2</i> Participants</button>
            <button type="button" :disabled="!selectedTournament || confirmedParticipantCount < 2" :class="{ current: setupStep === 'stage' }" @click="setupStep = 'stage'"><i>3</i> Bracket / pools</button>
          </div>

          <section v-if="setupStep === 'tournament'" class="setup-card">
            <div class="setup-card-heading"><span class="admin-eyebrow">STEP 1</span><h2>Create a game and tournament</h2><p>Choose an existing game or add a new one, then set the tournament details.</p></div>
            <form v-if="games.length" class="setup-form" @submit.prevent="submitTournament">
              <label for="setup-game">Game</label>
              <select id="setup-game" v-model="tournamentDraft.gameId" required>
                <option value="" disabled>Select a game</option>
                <option v-for="game in games" :key="game.id" :value="game.id">{{ game.name }}</option>
              </select>
              <label for="setup-name">Tournament name</label>
              <input id="setup-name" v-model="tournamentDraft.name" required maxlength="100" placeholder="e.g. EPIckem Spring Cup" />
              <label for="setup-description">Description</label>
              <textarea id="setup-description" v-model="tournamentDraft.description" rows="3" placeholder="A short introduction for participants" />
              <label for="setup-starts">Start date and time</label>
              <input id="setup-starts" v-model="tournamentDraft.startsAt" type="datetime-local" required />
              <button class="admin-primary" type="submit" :disabled="setupBusy">{{ setupBusy ? 'Creating…' : 'Create tournament' }} <span>↗</span></button>
            </form>
            <p v-else class="setup-hint">Create a game below before creating a tournament.</p>

            <form class="inline-create-form" @submit.prevent="submitGame">
              <h3>{{ games.length ? 'Add another game' : 'Create your first game' }}</h3>
              <label for="new-game-name">Game name</label>
              <input id="new-game-name" v-model="gameName" required maxlength="80" placeholder="e.g. Rocket League" />
              <label for="new-game-description">Description <span>(optional)</span></label>
              <input id="new-game-description" v-model="gameDescription" placeholder="Game description" />
              <button type="submit" :disabled="setupBusy">{{ setupBusy ? 'Saving…' : 'Save game' }}</button>
            </form>
          </section>

          <section v-else-if="setupStep === 'participants'" class="setup-card">
            <div class="setup-card-heading"><span class="admin-eyebrow">STEP 2</span><h2>Add participants</h2><p>Search registered player nicknames and add an existing player profile to this tournament.</p></div>
            <label for="participant-tournament">Tournament</label>
            <select id="participant-tournament" :value="selectedTournament?.id ?? ''" @change="chooseTournament(($event.target as HTMLSelectElement).value)">
              <option v-for="tournament in tournaments" :key="tournament.id" :value="tournament.id">{{ tournament.name }}</option>
            </select>
            <div class="participant-count"><strong>{{ confirmedParticipantCount }}</strong><span>participants currently registered</span></div>
            <form class="player-search-form" @submit.prevent="submitPlayerSearch">
              <label for="participant-search">Player nickname</label>
              <div class="player-search-control">
                <input id="participant-search" v-model="participantSearch" required minlength="2" placeholder="Search by nickname" />
                <button class="admin-primary" type="submit">Search</button>
              </div>
            </form>
            <div v-if="playerResults.length" class="player-search-results" aria-live="polite">
              <div v-for="player in playerResults" :key="player.id" class="player-search-result">
                <span class="player-result-avatar">{{ player.nickname.slice(0, 1).toUpperCase() }}</span>
                <strong>{{ player.nickname }}</strong>
                <button type="button" :disabled="setupBusy" @click="addPlayer(player)">{{ setupBusy ? 'Adding…' : 'Add player' }}</button>
              </div>
            </div>
            <div v-else-if="playerSearchDone" class="player-search-empty">
              <p class="setup-hint">No player matched “{{ participantSearch.trim() }}”. You can create a nickname profile and add it to this tournament.</p>
              <button type="button" class="admin-primary" :disabled="setupBusy" @click="createAndAddPlayer">{{ setupBusy ? 'Creating…' : 'Create nickname and add player' }}</button>
            </div>
            <button class="text-action" type="button" :disabled="confirmedParticipantCount < 2" @click="setupStep = 'stage'">Continue to bracket setup →</button>
          </section>

          <section v-else class="setup-card">
            <div class="setup-card-heading"><span class="admin-eyebrow">STEP 3</span><h2>Generate a bracket or pools</h2><p>{{ selectedTournament?.name }} · {{ confirmedParticipantCount }} participants</p></div>
            <label for="stage-tournament">Tournament</label>
            <select id="stage-tournament" :value="selectedTournament?.id ?? ''" @change="chooseTournament(($event.target as HTMLSelectElement).value)">
              <option v-for="tournament in tournaments" :key="tournament.id" :value="tournament.id">{{ tournament.name }}</option>
            </select>
            <form class="setup-form stage-form" @submit.prevent="submitStage">
              <label for="stage-name">Stage name</label>
              <input id="stage-name" v-model="stageDraft.name" required maxlength="80" />
              <label for="stage-format">Format</label>
              <select id="stage-format" v-model="stageDraft.format">
                <option value="SINGLE_ELIMINATION">Single elimination</option>
                <option value="ROUND_ROBIN">Round robin pools</option>
              </select>
              <label for="stage-best-of">Match format</label>
              <select id="stage-best-of" v-model.number="stageDraft.bestOf">
                <option :value="1">Best of 1</option><option :value="3">Best of 3</option><option :value="5">Best of 5</option>
              </select>
              <template v-if="stageDraft.format === 'ROUND_ROBIN'">
                <label for="stage-pools">Number of pools</label>
                <input id="stage-pools" v-model.number="stageDraft.poolCount" type="number" min="1" :max="Math.floor(confirmedParticipantCount / 2)" required />
              </template>
              <p v-if="selectedTournament?.stages?.length" class="setup-hint">This tournament already has {{ selectedTournament.stages.length }} stage(s). Generating another stage uses all registered participants; automatic qualification between stages is not implemented yet.</p>
              <button class="admin-primary" type="submit" :disabled="setupBusy || !selectedTournament || confirmedParticipantCount < 2">{{ setupBusy ? 'Generating…' : 'Generate stage' }} <span>↗</span></button>
            </form>
          </section>
        </section>

        <section v-else class="admin-workspace">
          <aside class="admin-sidebar">
            <label for="tournament-select">Tournament</label>
            <select
              id="tournament-select"
              :value="selectedTournament?.id ?? ''"
              :disabled="loading"
              @change="chooseTournament(($event.target as HTMLSelectElement).value)"
            >
              <option value="" disabled>Select a tournament</option>
              <option v-for="tournament in tournaments" :key="tournament.id" :value="tournament.id">
                {{ tournament.name }}
              </option>
            </select>

            <label for="stage-select">Stage</label>
            <select
              id="stage-select"
              :value="selectedStageId"
              :disabled="!selectedTournament?.stages?.length || loading"
              @change="changeStage(($event.target as HTMLSelectElement).value)"
            >
              <option v-for="stage in selectedTournament?.stages ?? []" :key="stage.id" :value="stage.id">
                {{ stage.position }}. {{ stage.name }}
              </option>
            </select>
            <div v-if="selectedTournament" class="sidebar-summary">
              <span>TOURNAMENT STATUS</span><strong>{{ selectedTournament.status.replaceAll("_", " ") }}</strong>
              <span>PARTICIPANTS</span><strong>{{ selectedTournament._count?.registrations ?? selectedTournament.registrations?.length ?? 0 }}</strong>
              <span>FORMAT</span><strong>{{ selectedStage?.format.replaceAll("_", " ") ?? "—" }}</strong>
            </div>
          </aside>

          <section class="admin-bracket">
            <div v-if="loading" class="admin-state">Loading tournament…</div>
            <div v-else-if="!selectedTournament" class="admin-state">
              <h2>No tournaments available</h2>
              <p>Create a tournament and its stages to manage a bracket here.</p>
            </div>
            <div v-else-if="!selectedStage" class="admin-state">
              <h2>No stages configured</h2>
              <p>This tournament does not have any stages yet.</p>
            </div>
            <div v-else-if="!rounds.length" class="admin-state">
              <h2>No matches in this stage</h2>
              <p>Matches will appear here once they have been generated.</p>
            </div>
            <div v-else class="round-columns">
              <section v-for="round in rounds" :key="round.round" class="round-column">
                <h2>Round {{ round.round }}</h2>
                <article v-for="match in round.matches" :key="match.id" class="admin-match">
                  <header><span>Match {{ match.position }}</span><small :class="match.status.toLowerCase()">{{ match.status.replaceAll("_", " ") }}</small></header>
                  <div class="match-contestant">
                    <span>{{ participantName(match, 1) }}</span>
                    <input
                      v-model.number="scores[match.id].first"
                      :aria-label="`${participantName(match, 1)} score`"
                      type="number" min="0" step="1"
                      :disabled="!match.sides.find((side) => side.slot === 1)?.registration || match.status === 'CANCELLED' || match.status === 'FORFEITED'"
                    />
                  </div>
                  <div class="match-contestant">
                    <span>{{ participantName(match, 2) }}</span>
                    <input
                      v-model.number="scores[match.id].second"
                      :aria-label="`${participantName(match, 2)} score`"
                      type="number" min="0" step="1"
                      :disabled="!match.sides.find((side) => side.slot === 2)?.registration || match.status === 'CANCELLED' || match.status === 'FORFEITED'"
                    />
                  </div>
                  <footer>
                    <span v-if="match.status === 'COMPLETED'">Saved result · editable</span>
                    <span v-else-if="!match.sides.every((side) => side.registration)">Waiting for both players</span>
                    <span v-else>Enter the final score</span>
                    <button type="button" :disabled="!canSubmit(match) || savingMatchId === match.id" @click="submitScore(match)">
                      {{ savingMatchId === match.id ? "Saving…" : match.status === "COMPLETED" ? "Update score" : "Save score" }}
                    </button>
                  </footer>
                </article>
              </section>
            </div>
          </section>
        </section>
      </template>
    </main>
    <footer class="admin-footer"><span>EPIckem · Tournament management</span><a :href="`${homePath}#tournaments`">Public site ↗</a></footer>
  </div>
</template>
