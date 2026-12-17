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
Managed Auth session and sends its user ID in `X-Neon-Auth-User-Id`. The backend
currently trusts this header without validating a JWT; the ID can be spoofed, so
this temporary development mode must not be used in production. It reuses or
creates a `PlayerProfile` keyed by the supplied Neon subject and a unique,
case-insensitive nickname. This is a competition profile, not a local password
account. Check a player's status with
`GET /tournaments/:tournamentId/registrations/me`.

The frontend obtains the user ID from the authenticated Neon session. Migrate
the database after pulling the player profile migration.
