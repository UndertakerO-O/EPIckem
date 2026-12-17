<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import {
  getCurrentUser,
  signInWithEmail,
  signOut,
  signUpWithEmail,
  verifyEmail,
} from "../services/auth.api";

type AuthMode = "login" | "register" | "verify";

const params = new URLSearchParams(window.location.search);
const mode = ref<AuthMode>(
  params.get("auth") === "register" ? "register" : "login",
);
const name = ref("");
const email = ref("");
const password = ref("");
const confirmPassword = ref("");
const verificationCode = ref("");
const isSubmitting = ref(false);
const errorMessage = ref("");
const successMessage = ref("");
const currentUser = ref<{ email: string; name?: string } | null>(null);
const homePath = window.location.pathname;

const isRegister = computed(() => mode.value === "register");
const pageTitle = computed(() =>
  isRegister.value ? "Create your account" : "Welcome back",
);
const submitLabel = computed(() => {
  if (isSubmitting.value)
    return isRegister.value ? "Creating account…" : "Signing in…";
  return isRegister.value ? "Create account" : "Sign in";
});

function changeMode(nextMode: AuthMode): void {
  mode.value = nextMode;
  errorMessage.value = "";
  successMessage.value = "";
  const nextUrl = new URL(window.location.href);
  nextUrl.searchParams.set("auth", nextMode);
  window.history.replaceState({}, "", nextUrl);
}

onMounted(async () => {
  try {
    currentUser.value = await getCurrentUser();
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? error.message
        : "Could not restore your session. Please try again.";
  }
});

async function submitForm(): Promise<void> {
  errorMessage.value = "";
  successMessage.value = "";

  if (isRegister.value && password.value !== confirmPassword.value) {
    errorMessage.value = "The passwords do not match.";
    return;
  }

  isSubmitting.value = true;
  try {
    if (isRegister.value) {
      const user = await signUpWithEmail(
        name.value.trim(),
        email.value.trim(),
        password.value,
      );
      if (!user?.emailVerified) {
        changeMode("verify");
        successMessage.value = "Check your inbox for the verification code.";
      } else {
        currentUser.value = await getCurrentUser();
        if (!currentUser.value) {
          changeMode("login");
          successMessage.value = "Account created. Sign in to continue.";
        }
      }
    } else {
      await signInWithEmail(email.value.trim(), password.value);
      currentUser.value = await getCurrentUser();
      if (!currentUser.value) {
        throw new Error("Sign-in succeeded, but no active session was found.");
      }
    }
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? error.message
        : "Something went wrong. Please try again.";
  } finally {
    isSubmitting.value = false;
  }
}

async function submitVerification(): Promise<void> {
  errorMessage.value = "";
  successMessage.value = "";
  isSubmitting.value = true;
  try {
    await verifyEmail(email.value.trim(), verificationCode.value.trim());
    currentUser.value = await getCurrentUser();
    if (currentUser.value) {
      successMessage.value = "Your email is verified.";
    } else {
      changeMode("login");
      successMessage.value = "Email verified. Sign in to continue.";
    }
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? error.message
        : "Email verification failed. Please try again.";
  } finally {
    isSubmitting.value = false;
  }
}

async function submitSignOut(): Promise<void> {
  errorMessage.value = "";
  isSubmitting.value = true;
  try {
    await signOut();
    currentUser.value = null;
    password.value = "";
    changeMode("login");
  } catch (error) {
    errorMessage.value =
      error instanceof Error
        ? error.message
        : "Could not sign out. Please try again.";
  } finally {
    isSubmitting.value = false;
  }
}
</script>

<template>
  <main class="auth-page">
    <section class="auth-story" aria-label="About EPIckem">
      <a class="auth-brand" :href="homePath" aria-label="EPIckem home">
        <span class="brand-mark">E</span><span>EPI<span>ckem</span></span>
      </a>

      <div class="story-copy">
        <p class="eyebrow">
          <span class="live-dot"></span> COMMUNITY TOURNAMENTS, ALL IN ONE PLACE
        </p>
        <h1>Every round<br /><span>brings us closer.</span></h1>
        <p class="story-description">
          Follow the action, support your players, and be part of the
          competition.
        </p>
      </div>

      <p class="story-footer">
        TOURNAMENTS, WITH A LITTLE MORE <span>✳</span>
      </p>
    </section>

    <section class="auth-panel" aria-labelledby="auth-title">
      <a class="back-link" :href="homePath">← Back to tournaments</a>

      <div v-if="currentUser" class="auth-card success-card" aria-live="polite">
        <div class="success-icon">✓</div>
        <p class="eyebrow">YOU'RE SIGNED IN</p>
        <h2 id="auth-title">
          Welcome{{currentUser.name ? `, ${currentUser.name}` : ""}}
        </h2>
        <p class="form-intro">Signed in as {{ currentUser.email }}.</p>
        <p v-if="errorMessage" class="form-message error-message" role="alert">
          {{ errorMessage }}
        </p>
        <p
          v-if="successMessage"
          class="form-message success-message"
          role="status"
        >
          {{ successMessage }}
        </p>
        <a class="submit-button continue-button" :href="homePath"
          >Explore tournaments <span>↗</span></a
        >
        <button
          class="mode-prompt sign-out-button"
          type="button"
          :disabled="isSubmitting"
          @click="submitSignOut"
        >
          {{ isSubmitting ? "Signing out…" : "Sign out" }}
        </button>
      </div>

      <div v-else class="auth-card">
        <div class="mode-switch" aria-label="Choose an account action">
          <button
            type="button"
            :class="{ active: !isRegister }"
            @click="changeMode('login')"
          >
            Sign in
          </button>
          <button
            type="button"
            :class="{ active: isRegister }"
            @click="changeMode('register')"
          >
            Create account
          </button>
        </div>

        <p class="eyebrow form-eyebrow">
          {{
            mode === "verify"
              ? "EMAIL VERIFICATION"
              : "YOUR NEXT MATCH STARTS HERE"
          }}
        </p>
        <h2 id="auth-title">
          {{ mode === "verify" ? "Check your inbox" : pageTitle }}
        </h2>
        <p class="form-intro">
          {{
            mode === "verify"
              ? `Enter the verification code sent to ${email}.`
              : isRegister
                ? "Create an account to join the EPIckem community."
                : "Sign in to continue to your tournaments."
          }}
        </p>

        <form
          v-if="mode === 'verify'"
          class="auth-form"
          @submit.prevent="submitVerification"
        >
          <label for="verification-code">Verification code</label>
          <input
            id="verification-code"
            v-model="verificationCode"
            name="verification-code"
            type="text"
            inputmode="numeric"
            autocomplete="one-time-code"
            required
          />
          <p
            v-if="errorMessage"
            class="form-message error-message"
            role="alert"
          >
            {{ errorMessage }}
          </p>
          <p
            v-if="successMessage"
            class="form-message success-message"
            role="status"
          >
            {{ successMessage }}
          </p>
          <button class="submit-button" type="submit" :disabled="isSubmitting">
            {{ isSubmitting ? "Verifying…" : "Verify email" }}
          </button>
        </form>

        <form v-else class="auth-form" @submit.prevent="submitForm">
          <label v-if="isRegister" for="display-name">Player nickname</label>
          <input
            v-if="isRegister"
            id="display-name"
            v-model="name"
            name="name"
            type="text"
            autocomplete="name"
            placeholder="Choose a unique player nickname"
            required
          />

          <label for="email">Email address</label>
          <input
            id="email"
            v-model="email"
            name="email"
            type="email"
            autocomplete="email"
            placeholder="you@example.com"
            required
          />

          <div class="password-label-row">
            <label for="password">Password</label>
            <span v-if="!isRegister" class="password-hint"
              >At least 8 characters</span
            >
          </div>
          <input
            id="password"
            v-model="password"
            name="password"
            type="password"
            :autocomplete="isRegister ? 'new-password' : 'current-password'"
            placeholder="••••••••"
            minlength="8"
            required
          />

          <template v-if="isRegister">
            <label for="confirm-password">Confirm password</label>
            <input
              id="confirm-password"
              v-model="confirmPassword"
              name="confirm-password"
              type="password"
              autocomplete="new-password"
              placeholder="••••••••"
              minlength="8"
              required
            />
          </template>

          <p
            v-if="errorMessage"
            class="form-message error-message"
            role="alert"
          >
            {{ errorMessage }}
          </p>
          <p
            v-if="successMessage"
            class="form-message success-message"
            role="status"
          >
            {{ successMessage }}
          </p>

          <button class="submit-button" type="submit" :disabled="isSubmitting">
            {{ submitLabel }} <span v-if="!isSubmitting">↗</span>
          </button>
        </form>

        <p class="mode-prompt">
          {{ isRegister ? "Already have an account?" : "New to EPIckem?" }}
          <button
            type="button"
            @click="changeMode(isRegister ? 'login' : 'register')"
          >
            {{ isRegister ? "Sign in" : "Create an account" }}
          </button>
        </p>
        <p class="fictional-points">
          Predictions use fictional points only. No bets or purchases.
        </p>
      </div>
    </section>
  </main>
</template>

<style scoped>
:global(*) {
  box-sizing: border-box;
}
:global(body) {
  margin: 0;
}

.auth-page {
  min-height: 100vh;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(430px, 0.78fr);
  background: #f4f3ed;
  color: #20211c;
  font-family: "DM Sans", Arial, sans-serif;
}

.auth-story {
  min-height: 100vh;
  padding: 38px 8.5%;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  color: #f5f3eb;
  background:
    radial-gradient(ellipse at 70% 48%, #24271f 0, transparent 40%), #121313;
}

.auth-brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  width: fit-content;
  color: inherit;
  text-decoration: none;
  font-size: 19px;
  font-weight: 700;
}
.auth-brand > span:last-child > span {
  color: #d8ff57;
}
.brand-mark {
  width: 27px;
  height: 27px;
  display: grid;
  place-items: center;
  color: #171912;
  background: #d8ff57;
  font-weight: 800;
}
.story-copy {
  max-width: 580px;
  margin: auto 0;
  padding: 60px 0;
}
.eyebrow {
  margin: 0;
  color: #96988e;
  font: 9px/1.5 monospace;
  letter-spacing: 1.2px;
}
.story-copy .eyebrow {
  display: flex;
  align-items: center;
  gap: 9px;
  color: #b1b2a7;
}
.live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #d8ff57;
  box-shadow: 0 0 12px #d8ff5790;
}
.story-copy h1 {
  margin: 28px 0 20px;
  font-size: clamp(48px, 6vw, 82px);
  line-height: 0.98;
  letter-spacing: -5px;
}
.story-copy h1 span {
  color: #d8ff57;
}
.story-description {
  max-width: 350px;
  color: #aaaba1;
  font-size: 14px;
  line-height: 1.8;
}
.story-footer {
  margin: 0;
  color: #85877d;
  font: 9px monospace;
  letter-spacing: 0.9px;
}
.story-footer span {
  margin-left: 6px;
  color: #d8ff57;
}

.auth-panel {
  display: flex;
  flex-direction: column;
  padding: 36px clamp(28px, 7vw, 100px);
}
.back-link {
  align-self: flex-start;
  color: #74766d;
  text-decoration: none;
  font-size: 12px;
}
.back-link:hover {
  color: #4f6316;
}
.auth-card {
  width: min(100%, 410px);
  margin: auto;
  padding: 34px 0;
}
.mode-switch {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding: 4px;
  margin-bottom: 42px;
  background: #e7e6df;
}
.mode-switch button {
  min-height: 39px;
  border: 0;
  background: transparent;
  color: #76786f;
  font:
    600 11px "DM Sans",
    Arial,
    sans-serif;
  cursor: pointer;
}
.mode-switch button.active {
  color: #20211c;
  background: #fff;
  box-shadow: 0 1px 5px #20211c12;
}
.form-eyebrow {
  color: #899044;
}
.auth-card h2 {
  margin: 10px 0 8px;
  font-size: 31px;
  letter-spacing: -1.2px;
}
.form-intro {
  margin: 0 0 26px;
  color: #777970;
  font-size: 12px;
  line-height: 1.7;
}
.auth-form {
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.auth-form label {
  margin-top: 7px;
  color: #42443c;
  font-size: 11px;
  font-weight: 600;
}
.auth-form input {
  width: 100%;
  height: 46px;
  padding: 0 13px;
  border: 1px solid #d9d8d0;
  border-radius: 2px;
  outline: none;
  color: #20211c;
  background: #fff;
  font:
    12px "DM Sans",
    Arial,
    sans-serif;
}
.auth-form input:focus {
  border-color: #93aa3c;
  box-shadow: 0 0 0 3px #d8ff5735;
}
.auth-form input::placeholder {
  color: #a4a59d;
}
.password-label-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 7px;
}
.password-label-row label {
  margin: 0;
}
.password-hint {
  color: #96988e;
  font-size: 10px;
}
.submit-button {
  min-height: 47px;
  margin-top: 11px;
  padding: 0 16px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border: 0;
  border-radius: 2px;
  color: #171912;
  background: #d8ff57;
  font:
    700 12px "DM Sans",
    Arial,
    sans-serif;
  cursor: pointer;
}
.submit-button:hover:not(:disabled) {
  background: #c9ef43;
}
.submit-button:disabled {
  cursor: wait;
  opacity: 0.7;
}
.submit-button span {
  font-size: 17px;
}
.mode-prompt {
  margin: 23px 0 0;
  text-align: center;
  color: #7d7f75;
  font-size: 11px;
}
.mode-prompt button {
  padding: 0;
  border: 0;
  color: #566a1d;
  background: transparent;
  font:
    700 11px "DM Sans",
    Arial,
    sans-serif;
  cursor: pointer;
}
.fictional-points {
  margin: 30px 0 0;
  text-align: center;
  color: #999a91;
  font-size: 10px;
}
.form-message {
  margin: 4px 0;
  padding: 10px 12px;
  font-size: 11px;
  line-height: 1.5;
}
.error-message {
  color: #8d3434;
  background: #f7e8e5;
}
.success-message {
  color: #52671c;
  background: #edf2db;
}
.success-card {
  text-align: center;
}
.success-icon {
  width: 46px;
  height: 46px;
  display: grid;
  place-items: center;
  margin: 0 auto 22px;
  border-radius: 50%;
  color: #33410f;
  background: #d8ff57;
  font-size: 22px;
}
.success-card h2 {
  margin-bottom: 10px;
}
.continue-button {
  margin-top: 24px;
  text-decoration: none;
}

@media (max-width: 820px) {
  .auth-page {
    grid-template-columns: 1fr;
  }
  .auth-story {
    min-height: 270px;
    padding: 24px 7%;
  }
  .story-copy {
    padding: 38px 0 18px;
  }
  .story-copy h1 {
    margin: 16px 0 10px;
    font-size: clamp(38px, 9vw, 56px);
    letter-spacing: -2.7px;
  }
  .story-description {
    margin: 0;
    font-size: 12px;
  }
  .story-footer {
    display: none;
  }
  .auth-panel {
    min-height: calc(100vh - 270px);
    padding: 24px 7%;
  }
  .auth-card {
    margin: auto;
  }
}

@media (max-width: 420px) {
  .auth-story {
    min-height: 235px;
  }
  .auth-panel {
    min-height: calc(100vh - 235px);
  }
  .auth-card {
    padding: 25px 0;
  }
  .mode-switch {
    margin-bottom: 30px;
  }
}
</style>
