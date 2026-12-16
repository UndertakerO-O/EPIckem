<script setup lang="ts">
import { onMounted, ref } from "vue";
import { getCurrentUser, signOut } from "../../features/auth/services/auth.api";

const currentUser = ref<Awaited<ReturnType<typeof getCurrentUser>>>(null);
const profileOpen = ref(false);
const sessionError = ref("");
const homePath = window.location.pathname;

onMounted(async () => {
  try {
    currentUser.value = await getCurrentUser();
  } catch (error) {
    sessionError.value =
      error instanceof Error ? error.message : "Unable to check your session.";
  }
});

async function logout(): Promise<void> {
  try {
    await signOut();
    currentUser.value = null;
    profileOpen.value = false;
    window.location.assign(homePath);
  } catch (error) {
    sessionError.value =
      error instanceof Error ? error.message : "Could not sign out.";
  }
}

function displayName(): string {
  return currentUser.value?.name || currentUser.value?.email || "Account";
}

function initials(): string {
  return displayName().slice(0, 1).toUpperCase();
}
</script>

<template>
  <header class="topbar">
    <a class="brand" :href="homePath" aria-label="EPIckem home">
      <span class="brand-mark">E</span><span>EPI<span>ckem</span></span>
    </a>
    <nav aria-label="Main navigation">
      <a :href="`${homePath}#tournaments`">Tournaments</a>
      <a :href="`${homePath}#about`">How it works</a>
      <a v-if="currentUser" class="admin-nav-link" :href="`${homePath}?admin`">Admin panel</a>
    </nav>
    <div v-if="currentUser" class="profile-menu">
      <button
        class="profile-trigger"
        type="button"
        :aria-expanded="profileOpen"
        aria-label="Open profile menu"
        @click="profileOpen = !profileOpen"
      >
        <span class="profile-avatar">{{ initials() }}</span>
        <span class="profile-trigger-name">{{ displayName() }}</span>
        <span class="profile-chevron">⌄</span>
      </button>
      <div v-if="profileOpen" class="profile-dropdown">
        <span class="profile-email">{{ currentUser.email }}</span>
        <a :href="`${homePath}?admin`">Admin panel <span>↗</span></a>
        <button type="button" @click="logout">Sign out</button>
      </div>
    </div>
    <a v-else class="top-cta" :href="`${homePath}?auth=login`">Sign in <span>↗</span></a>
    <span v-if="sessionError" class="session-error" role="status" :title="sessionError">
      Auth unavailable
    </span>
  </header>
</template>

<style scoped>
.topbar {
  position: relative;
}
.topbar nav a {
  text-decoration: none;
}
.admin-nav-link {
  color: var(--lime, #d9ff5b) !important;
}
.profile-menu {
  position: relative;
  margin-left: auto;
}
.profile-trigger {
  display: flex;
  align-items: center;
  gap: 9px;
  border: 1px solid #ffffff24;
  background: #20221f;
  color: #f5f2ea;
  padding: 6px 10px 6px 6px;
  border-radius: 4px;
  font: inherit;
  cursor: pointer;
}
.profile-avatar {
  display: grid;
  place-items: center;
  width: 27px;
  height: 27px;
  border-radius: 50%;
  background: var(--lime, #d9ff5b);
  color: #171912;
  font-size: 12px;
  font-weight: 700;
}
.profile-trigger-name {
  max-width: 130px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
}
.profile-chevron {
  color: var(--lime, #d9ff5b);
}
.profile-dropdown {
  position: absolute;
  z-index: 5;
  top: calc(100% + 8px);
  right: 0;
  display: flex;
  flex-direction: column;
  min-width: 190px;
  padding: 8px;
  border: 1px solid #ffffff20;
  background: #1b1d1a;
  box-shadow: 0 12px 30px #0005;
}
.profile-email {
  padding: 9px 10px;
  color: #a6a69e;
  font-size: 10px;
  overflow-wrap: anywhere;
}
.profile-dropdown a,
.profile-dropdown button {
  padding: 10px;
  border: 0;
  background: transparent;
  color: #f5f2ea;
  text-align: left;
  text-decoration: none;
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.profile-dropdown a:hover,
.profile-dropdown button:hover {
  background: #ffffff10;
}
.profile-dropdown a span {
  float: right;
  color: var(--lime, #d9ff5b);
}
.session-error {
  position: absolute;
  top: 100%;
  right: 7%;
  color: #e6a18b;
  font-size: 10px;
}
@media (max-width: 680px) {
  .profile-trigger-name,
  .profile-chevron {
    display: none;
  }
  .profile-trigger {
    padding: 5px;
  }
  .session-error {
    display: none;
  }
}
</style>
