<script setup lang="ts">
import { defineAsyncComponent } from "vue";

const isAuthPage = new URLSearchParams(window.location.search).has("auth");
const AuthPage = defineAsyncComponent(
  () => import("../features/auth/pages/AuthPage.vue"),
);
const TournamentsPage = defineAsyncComponent(
  () => import("../features/tournaments/pages/TournamentsPage.vue"),
);
</script>

<template>
  <AuthPage v-if="isAuthPage" />
  <TournamentsPage v-else />
</template>
