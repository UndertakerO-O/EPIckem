# Registrations module

Follow-up 2 scope: add confirmed solo users or teams to an internal tournament
before stage generation.

Planned files:

- `registrations.module.ts`
- `registrations.controller.ts`
- `registrations.service.ts`
- `dto/create-registration.dto.ts`

Route: `POST /tournaments/:tournamentId/registrations`. The body contains
exactly one of `userId`, `teamId`, or `playerProfileId` and an optional positive
`seed`. The participant type must match the tournament, and registration is
confirmed immediately. Reject registration after the tournament closes or a
stage exists.

Authenticated players register themselves through
`POST /tournaments/:tournamentId/registrations/me`. This route requires a Neon
Managed Auth JWT in `Authorization: Bearer <token>` and ignores client supplied
user IDs. The server verifies the JWT using `NEON_AUTH_JWKS_URL` and
`NEON_AUTH_ISSUER`, then reuses or creates a `PlayerProfile` keyed by the Neon
subject and a unique, case-insensitive nickname. This is a competition profile,
not a local password account. Check a player's status with
`GET /tournaments/:tournamentId/registrations/me`.

The frontend obtains the token from the authenticated Neon session. Configure
the JWKS URL and issuer in `backend/.env` for local development and in the
Render service environment for deployment. Migrate the database after pulling
the player profile migration.
