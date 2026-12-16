# Player profiles

`PlayerProfile` stores a unique tournament nickname and, for signed-in players,
the Neon Auth subject. It contains no local password or login credentials.
Registrations reuse this profile across tournaments.

- `GET /players?search=<nickname>` searches up to ten profiles by nickname.
- `POST /players` creates an unlinked nickname profile for organizer-managed
  tournament entries. It requires a valid Neon Auth session.

The nickname key is normalized and unique without regard to letter case. When a
signed-in player later registers with the same nickname, the backend links the
existing unclaimed profile to that Neon Auth subject.
