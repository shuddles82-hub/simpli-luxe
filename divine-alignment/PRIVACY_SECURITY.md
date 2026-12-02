# Privacy and security

## Assumptions

- Phase 1 runs on the owner's own computer, bound to 127.0.0.1 (not reachable from other devices on the network).
- The code is in a public repository. All personal data is outside git.
- One user: the owner.

## What is in place

| Area | How |
|---|---|
| Authentication | Passphrase of at least 12 characters, hashed with scrypt (N=32768) and a random salt |
| Sessions | 32 random bytes in an HttpOnly, SameSite=Lax cookie. Only a SHA-256 hash is stored. 14-day expiry. Changing the passphrase signs out every session |
| Brute force | Repeated wrong passphrases are slowed down (from the fifth attempt, increasing waits up to 15 minutes) |
| Access control | Every page checks the session on the server. Every write is a server action that checks the owner first. The backup download returns 401 without a session |
| CSRF | Next.js server actions check the request origin |
| Input validation | zod schemas for every form, ids matched to a strict pattern, redirect targets limited to same-site paths, length limits on all text |
| SQL | Parameterized statements only. Restore checks every column name against the real table before inserting |
| Database file | Created with owner-only permissions (0600) in a 0700 folder |
| Headers | No framing, no sniffing, no referrer, `noindex` |
| Fonts and assets | Bundled locally. No third-party requests, analytics or telemetry. Set `NEXT_TELEMETRY_DISABLED=1` to turn off Next.js build telemetry too |
| Backups | Contain planning data only, never sign-in details. Automatic safety copy before restore or delete |
| Deletion | Settings, Data, Delete everything (typed confirmation) |
| Privacy defaults | Every goal, task and milestone is private unless marked shared |

## Rules for this app

- Do not store bank passwords, account credentials, full account numbers, or any classified, controlled unclassified, or acquisition-sensitive government information.
- Health records are private by default and weight tracking is never required.
- Keep `seed/personal.json`, `data/` and backup files out of git, screenshots, logs and shared folders.

## Before hosting (needs the owner's approval)

Hosting is not set up and must not be done without approval. A hosted version would need: HTTPS with `DA_SECURE_COOKIES=1`, a managed database with encryption at rest and row-level access rules, a persistent rate limiter, security review, and backups off the server. A likely path: Supabase (Postgres with row-level security, auth with invitations) behind a private Vercel project with password protection. This is a paid or account-level decision for the owner.

## Shared access (later)

Partner access will be invitation-only with explicitly scoped permissions. A shared user will see only records whose `visibility` is `shared`. Private journal entries, finances, health, career and business records will never be visible by default. Permission tests are part of Phase 6 and Phase 7.

## Known limitations

- The login slow-down is in memory and resets when the app restarts.
- The database is not encrypted at rest by the app. Rely on full-disk encryption (FileVault on Mac) and keep the data folder private.
