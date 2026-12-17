<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import "../styles/tournaments.css";
import SiteHeader from "../../../shared/components/SiteHeader.vue";
import { getCurrentUser } from "../../auth/services/auth.api";
import { useTournaments } from "../composables/useTournaments";
import {
  getMyRegistration,
  registerForTournament,
} from "../services/tournaments.api";

const {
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
} = useTournaments();

const currentUser = ref<Awaited<ReturnType<typeof getCurrentUser>>>(null);
const myRegistration = ref<{
  id: string;
  status: string;
  playerProfile: { nickname: string };
} | null>(null);
const registrationNickname = ref("");
const registrationBusy = ref(false);
const registrationMessage = ref("");
const registrationError = ref("");
const homePath = window.location.pathname;
const registrationOpen = computed(() => {
  const tournament = selectedTournament.value;
  if (!tournament || apiUnavailable.value) return false;
  const closedStatuses = ["REGISTRATION_CLOSED", "LIVE", "COMPLETED", "ARCHIVED"];
  const beforeStart = new Date(tournament.startsAt).getTime() > Date.now();
  const hasStage = (tournament.stages?.length ?? 0) > 0;
  const capacity = tournament.capacity;
  const registeredCount =
    tournament._count?.registrations ?? tournament.registrations?.length ?? 0;
  return (
    beforeStart &&
    !closedStatuses.includes(tournament.status) &&
    !hasStage &&
    (capacity == null || registeredCount < capacity)
  );
});

async function refreshMyRegistration(): Promise<void> {
  registrationError.value = "";
  registrationMessage.value = "";
  myRegistration.value = null;
  if (!currentUser.value || !selectedTournament.value || apiUnavailable.value) return;
  try {
    myRegistration.value = await getMyRegistration(selectedTournament.value.id);
    if (myRegistration.value?.playerProfile.nickname) {
      registrationNickname.value = myRegistration.value.playerProfile.nickname;
    }
  } catch (error) {
    registrationError.value =
      error instanceof Error ? error.message : "Could not check your registration.";
  }
}

async function registerForSelectedTournament(): Promise<void> {
  if (!selectedTournament.value) return;
  registrationBusy.value = true;
  registrationError.value = "";
  registrationMessage.value = "";
  try {
    myRegistration.value = await registerForTournament(
      selectedTournament.value.id,
      registrationNickname.value.trim(),
    );
    registrationMessage.value = "You are registered for this tournament.";
    await selectTournament(selectedTournament.value);
  } catch (error) {
    registrationError.value =
      error instanceof Error ? error.message : "Could not register for this tournament.";
  } finally {
    registrationBusy.value = false;
  }
}

watch(selectedId, () => void refreshMyRegistration());

onMounted(async () => {
  try {
    currentUser.value = await getCurrentUser();
    registrationNickname.value = currentUser.value?.name?.trim() ?? "";
  } catch {
    currentUser.value = null;
  }
  await refreshMyRegistration();
});
</script>

<template>
  <div class="app-shell">
    <SiteHeader />

    <main id="top">
      <section class="hero">
        <div class="hero-copy">
          <div class="eyebrow">
            <span class="live-dot"></span> COMMUNITY TOURNAMENTS, ALL IN ONE
            PLACE
          </div>
          <h1>Play the bracket.<br /><span>Feel every round.</span></h1>
          <p>
            Follow the action, track every match, and see who rises to the top.
          </p>
          <a class="primary-button" href="#tournaments"
            >Explore tournaments <span>↓</span></a
          >
          <div class="hero-note">
            <span class="note-icon">✳</span> Built for players. Made for the
            crowd.
          </div>
        </div>
        <div class="hero-art" aria-label="Tournament bracket illustration">
          <div class="art-orbit orbit-one"></div>
          <div class="art-orbit orbit-two"></div>
          <div class="art-label label-top">ROUND 01 <span>● LIVE</span></div>
          <div class="bracket-card card-a">
            <i class="team-dot purple"></i><span>Comets</span><b>3</b>
          </div>
          <div class="bracket-card card-b">
            <i class="team-dot orange"></i><span>Orbit FC</span><b>1</b>
          </div>
          <div class="bracket-card card-c">
            <i class="team-dot mint"></i><span>Night Shift</span><b>—</b>
          </div>
          <div class="bracket-card card-d">
            <i class="team-dot blue"></i><span>Side Quest</span><b>—</b>
          </div>
          <div class="bracket-line line-one"></div>
          <div class="bracket-line line-two"></div>
          <div class="bracket-line line-three"></div>
          <div class="final-card">
            <span>FINAL</span>
            <div>✦</div>
            <small>UP NEXT</small>
          </div>
          <div class="art-label label-bottom">
            ONE MORE WIN <span>TO THE FINAL</span>
          </div>
          <div class="spark spark-one">✳</div>
          <div class="spark spark-two">✦</div>
        </div>
        <div class="hero-stats">
          <div>
            <strong>{{ tournaments.length.toString().padStart(2, "0") }}</strong
            ><span>FEATURED EVENTS</span>
          </div>
          <i></i>
          <div>
            <strong>{{
              tournaments
                .reduce(
                  (sum, item) =>
                    sum +
                    (item._count?.registrations ??
                      item.registrations?.length ??
                      0),
                  0,
                )
                .toString()
                .padStart(2, "0")
            }}</strong
            ><span>PLAYERS IN ACTION</span>
          </div>
          <i></i>
          <div><strong>01</strong><span>PLACE TO FOLLOW IT ALL</span></div>
        </div>
      </section>

      <section id="tournaments" class="tournament-section">
        <div class="section-heading">
          <div>
            <div class="eyebrow dark-eyebrow">THE COMPETITION</div>
            <h2>Pick your next <span>watch party.</span></h2>
          </div>
          <span class="event-count"
            >{{ tournaments.length }} EVENTS <b>↘</b></span
          >
        </div>
        <div v-if="apiUnavailable" class="demo-banner">
          <span>✦</span> DEMO PREVIEW
          <small
            >Showing sample tournaments. Connect the API to load live
            events.</small
          >
        </div>
        <div v-if="loading" class="loading-state">Loading tournaments…</div>
        <div v-else class="content-grid">
          <aside class="event-list" aria-label="Tournament list">
            <button
              v-for="(tournament, index) in tournaments"
              :key="tournament.id"
              class="event-card"
              :class="{ selected: selectedId === tournament.id }"
              @click="selectTournament(tournament)"
            >
              <span class="event-number">0{{ index + 1 }}</span>
              <div class="event-info">
                <span class="event-game"
                  >{{ tournament.game?.name ?? "Community event" }} <i>·</i>
                  {{
                    tournament.stages?.[0]?.format === "ROUND_ROBIN"
                      ? "GROUPS"
                      : "KNOCKOUT"
                  }}</span
                ><strong>{{ tournament.name }}</strong
                ><small
                  >{{
                    tournament._count?.registrations ??
                    tournament.registrations?.length ??
                    0
                  }}
                  players <i>·</i>
                  {{
                    new Date(tournament.startsAt).toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "short",
                    })
                  }}</small
                >
              </div>
              <span class="event-arrow">↗</span>
            </button>
            <div class="aside-tip">
              <span>✳</span>
              <p>
                <strong>Every match matters.</strong><br />Keep up with the
                schedule, scores and standings as the tournament unfolds.
              </p>
            </div>
          </aside>

          <section
            v-if="selectedTournament"
            class="tournament-detail"
            aria-live="polite"
          >
            <div class="detail-top">
              <div>
                <div class="detail-kicker">
                  <span class="live-dot"></span>
                  {{ statusLabel(selectedTournament.status).toUpperCase() }}
                  <i>·</i> {{ selectedTournament.game?.name ?? "TOURNAMENT" }}
                </div>
                <h3>{{ selectedTournament.name }}</h3>
                <p>
                  {{
                    selectedTournament.description ??
                    "Follow the tournament, match by match."
                  }}
                </p>
              </div>
              <div class="detail-icon">✦</div>
            </div>
            <div class="detail-meta">
              <div>
                <span>FORMAT</span
                ><strong>{{
                  selectedStages
                    .map((stage) => stage.format.replaceAll("_", " "))
                    .join(" + ") || "TOURNAMENT"
                }}</strong>
              </div>
              <div>
                <span>PLAYERS</span
                ><strong>{{
                  selectedTournament._count?.registrations ??
                  participants.length
                }}</strong>
              </div>
              <div>
                <span>COMPLETED</span
                ><strong
                  >{{ completedMatches }} / {{ selectedMatches.length }}</strong
                >
              </div>
            </div>
            <div class="registration-panel" aria-live="polite">
              <template v-if="currentUser">
                <div v-if="myRegistration" class="registration-state registered">
                  <span class="registration-check">✓</span>
                  <div><strong>You’re registered as {{ myRegistration.playerProfile.nickname }}</strong><small>Status: {{ myRegistration.status.toLowerCase() }}</small></div>
                </div>
                <div v-else-if="selectedTournament.registrationType === 'TEAM'" class="registration-state">
                  <div><strong>Team registration</strong><small>Team sign-ups are not available in the website yet.</small></div>
                </div>
                <div v-else-if="registrationOpen" class="registration-action">
                  <div><strong>Join this tournament</strong><small>Use your player nickname. It must be unique and will be reused in future tournaments.</small>
                    <input v-model="registrationNickname" aria-label="Player nickname" maxlength="40" placeholder="Your player nickname" />
                  </div>
                  <button type="button" :disabled="registrationBusy || !registrationNickname.trim()" @click="registerForSelectedTournament">
                    {{ registrationBusy ? "Registering…" : "Register" }} <span>↗</span>
                  </button>
                </div>
                <div v-else class="registration-state">
                  <div><strong>Registration is closed</strong><small>The tournament has started, reached capacity, or its stages are ready.</small></div>
                </div>
              </template>
              <div v-else class="registration-action">
                <div><strong>Want to play?</strong><small>Sign in or create an account to register for this tournament.</small></div>
                <a :href="`${homePath}?auth=login`">Sign in to register <span>↗</span></a>
              </div>
              <p v-if="registrationError" class="registration-feedback error" role="alert">{{ registrationError }}</p>
              <p v-else-if="registrationMessage" class="registration-feedback success" role="status">{{ registrationMessage }}</p>
            </div>
            <div class="detail-tabs">
              <button
                :class="{ current: selectedTab === 'matches' }"
                @click="selectedTab = 'matches'"
              >
                Matches <span>{{ selectedMatches.length }}</span></button
              ><button
                :class="{ current: selectedTab === 'participants' }"
                @click="selectedTab = 'participants'"
              >
                Players <span>{{ participants.length }}</span>
              </button>
            </div>
            <div v-if="selectedTab === 'matches'" class="match-content">
              <div
                v-if="selectedMatches.length"
                v-for="stage in selectedStages"
                :key="stage.id"
                class="stage-block"
              >
                <div class="stage-title">
                  <span>{{ stage.name }}</span
                  ><small>{{ stage.format.replaceAll("_", " ") }}</small>
                </div>
                <div
                  v-for="match in matchesByStage[stage.id]"
                  :key="match.id"
                  class="match-row"
                >
                  <span class="round-label"
                    >R{{ match.round }} ·
                    {{ String(match.position).padStart(2, "0") }}</span
                  >
                  <div class="match-teams">
                    <span
                      :class="{
                        winner: match.sides[0]?.score > match.sides[1]?.score,
                      }"
                      >{{ participantName(match.sides[0]) }}</span
                    ><span
                      :class="{
                        winner: match.sides[1]?.score > match.sides[0]?.score,
                      }"
                      >{{ participantName(match.sides[1]) }}</span
                    >
                  </div>
                  <div class="match-score">
                    <b>{{
                      match.sides[0]?.registration ? match.sides[0].score : "–"
                    }}</b
                    ><b>{{
                      match.sides[1]?.registration ? match.sides[1].score : "–"
                    }}</b>
                  </div>
                  <span
                    class="match-status"
                    :class="match.status.toLowerCase()"
                    >{{ statusLabel(match.status) }}</span
                  >
                </div>
              </div>
              <div v-else class="empty-state">
                <span>✳</span><strong>Matches are getting ready.</strong
                ><small>Check back soon for the tournament schedule.</small>
              </div>
            </div>
            <div
              v-else-if="selectedTab === 'participants'"
              class="players-grid"
            >
              <div
                v-for="(player, index) in participants"
                :key="player.id"
                class="player-row"
              >
                <span>{{ String(index + 1).padStart(2, "0") }}</span
                ><strong>{{
                  player.playerProfile?.nickname ??
                  player.user?.displayName ??
                  player.team?.name ??
                  "Participant"
                }}</strong
                ><i>CONFIRMED</i>
              </div>
              <div v-if="!participants.length" class="empty-state">
                Participants will appear here.
              </div>
            </div>
            <div v-if="selectedPools.length" class="standings">
              <div
                v-for="pool in selectedPools"
                :key="pool.poolId"
                class="stage-block"
              >
                <div class="stage-title">
                  <span>{{ pool.name }} standings</span><small>TABLE</small>
                </div>
                <div class="standing-head">
                  <span>PLAYER</span><span>W</span><span>D</span><span>L</span
                  ><span>PTS</span>
                </div>
                <div
                  v-for="standing in pool.standings"
                  :key="standing.registrationId"
                  class="standing-row"
                >
                  <b>{{ String(standing.rank).padStart(2, "0") }}</b
                  ><strong>{{ standing.name }}</strong
                  ><span>{{ standing.wins }}</span
                  ><span>{{ standing.draws }}</span
                  ><span>{{ standing.losses }}</span
                  ><em>{{ standing.points }}</em>
                </div>
              </div>
            </div>
          </section>
        </div>
      </section>

      <section id="about" class="bottom-callout">
        <div class="callout-symbol">E</div>
        <div>
          <div class="eyebrow">READY WHEN YOU ARE</div>
          <h2>Good games are better <span>together.</span></h2>
        </div>
        <a href="#tournaments">Find an event <span>↗</span></a>
      </section>
    </main>
    <footer>
      <a class="brand footer-brand" href="#top"
        ><span class="brand-mark">E</span><span>EPI<span>ckem</span></span></a
      ><span>TOURNAMENTS, WITH A LITTLE MORE <b>✳</b></span
      ><span>© EPIckem 2026</span>
    </footer>
  </div>
</template>
