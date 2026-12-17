<script setup lang="ts">
import { defineAsyncComponent } from "vue";

const isAuthPage = new URLSearchParams(window.location.search).has("auth");
const AuthPage = defineAsyncComponent(
  () => import("../features/auth/pages/AuthPage.vue"),
);
const TournamentsPage = defineAsyncComponent(
  () => import("../features/tournaments/pages/TournamentsPage.vue"),
);
const AdminPage = defineAsyncComponent(
  () => import("../features/admin/pages/AdminPage.vue"),
);
const isAdminPage = new URLSearchParams(window.location.search).has("admin");
</script>

<template>
  <AuthPage v-if="isAuthPage" />
  <AdminPage v-else-if="isAdminPage" />
  <TournamentsPage v-else />
</template>
