---
name: setup-local-dev
description: Initialise this repository for local development, from a fresh clone or worktree to a running, seeded app.
disable-model-invocation: true
---

# Set up local development

Take this checkout to a running app on http://localhost:4000. Work through the steps in order. Each starts by checking whether it is already satisfied, so the skill is safe to run again on a half-set-up checkout.

## Two rules

**Hand off** anything destructive: a command that deletes or overwrites data or files, or stops something this run didn't start. That includes `prisma migrate reset`, `docker compose down -v`, `docker volume rm`, `docker rm`, `rm`, `git checkout -- <path>`, `git clean` and `kill`. To hand off:

1. Show the exact command in a code block, with what it will destroy.
2. Ask the user to run it themselves in a separate terminal.
3. Wait for them to confirm, then check the result before moving on.

**Ask** when you need information or a choice only the user has. Put the question to them and wait for the answer.

The env file is the user's. It holds secrets, so leave reading, creating and editing it to them: give them the command or the variable name, and verify by the behaviour of the tools below.

## 1. Tools

- Compare `node -v` with `.nvmrc`. On a mismatch, ask the user to switch (for example `nvm install`) in the shell that will run the app.
- `docker info` succeeds. If not, ask the user to start Docker Desktop.

Done when Node matches and Docker answers.

## 2. Env file

Run `docker compose --project-name=resilience-web config --quiet`. It prints no values. "env file not found" means there is no `.env`; "variable is not set" names a missing variable.

If the file is missing, ask where the values should come from, then give the user the matching command. `-n` keeps an existing file intact.

- Another checkout on this machine (find candidates with `git worktree list`): `cp -n <other-checkout>/.env .env`
- Starting from scratch: `cp -n .env.example .env`, then fill in the secrets, which come from a maintainer (see `README.md`).

Either way, ask the user to confirm that:

- `RW_TEST_USER_EMAIL` is saved with an address they receive mail at. The seed makes it the admin account. Ask which address, to check it in step 6.
- `NEXT_PUBLIC_BASE_URL` is set as in `.env.example`. Without it every page fails with `TypeError: Invalid URL` in `app/layout.tsx`.

Done when the compose check is silent, the user has confirmed both and you know the address.

## 3. Dependencies

Run `npm install`. It needs the env file, because its `postinstall` generates the Prisma client from `DATABASE_URL`.

If `git status` then shows `package-lock.json` changed, tell the user; it usually means the wrong Node or npm version.

Done when the install exits cleanly and `npm run tsc` passes.

## 4. Services

The containers have fixed names (`database`, `mailpit`) and a fixed project name, so **every checkout and worktree shares one database**. Look first with `docker ps -a`.

If both are running, reuse them. Otherwise check the ports **before** starting them. This prints the database port and nothing else from the config:

```sh
docker compose --project-name=resilience-web config --format json | jq -r '.services.database.ports[].published'
```

Run `lsof -nP -iTCP:<port> -sTCP:LISTEN` for that port, 8025 and 1025.

- All free: `npm run db:up`.
- A local Postgres holds the database port: Docker can still start, leaving the app talking to the wrong server. Recommend a free port instead: the user changes `DATABASE_PORT`, and the port in `DATABASE_URL` if written there. Stopping their Postgres is the alternative, and a hand off.
- Anything else holds a port: report what, and ask how to proceed.

Done when both containers are running, nothing else listens on their ports and http://localhost:8025 responds.

## 5. Schema

Run `npx prisma migrate status`.

- Up to date: continue.
- Pending migrations on an empty database: `npx prisma migrate deploy`.
- Pending migrations on a database with data: ask first, since other checkouts share it, then `npx prisma migrate deploy`.
- Failed migrations, or applied migrations this branch doesn't have: ask whether to reset. A reset is a hand off, and is followed by the seed in step 6.

Use `migrate deploy` here; `migrate dev` can offer to reset the database.

Done when `migrate status` reports the schema up to date.

## 6. Seed data

Ask whether the database is new or already holds data the user wants.

- New and empty: `npx prisma db seed`.
- Has data to keep: skip. The seed only inserts, and fails on rows that already exist.
- Has data to replace with the seed: hand off, naming that all local data in every checkout is lost:

  ```sh
  npx prisma migrate reset
  npx prisma db seed
  ```

  Both are needed: Prisma 7's reset applies migrations without seeding.

A seed succeeds even when it misses `RW_TEST_USER_EMAIL`, falling back to a maintainer's address, so check the admin it created. Take the database name from the `Datasource` line of `npx prisma migrate status`; it can differ from the container's `POSTGRES_DB`.

```sh
docker exec database sh -c 'psql -U "$POSTGRES_USER" -d "$1" -tAc "select email from users where role = '\''admin'\''"' sh <database-name>
```

If it isn't the address from step 2, ask the user to correct and save the variable, then hand off the reset and seed above. Check again afterwards.

Done when the admin matches that address, or the user has chosen to keep their data.

## 7. Verify

Start `npm run dev` in the background, unless port 4000 is already serving this checkout. If something else holds the port, ask.

Request `http://localhost:4000` and `http://cambridge.localhost:4000`. Webs are served from subdomains, and `proxy.ts` expects port 4000. The Cambridge page exists only with seed data.

Stop the server if you started it, unless the user wants it left running.

Done when both return 200 (only the first, if the seed was skipped).

## 8. Optional extras

Ask which the user wants:

- Browser tests: `npx playwright install chromium`, then `npm run test:e2e`.
- Integration tests: `npm run test:integration`. They use a separate `resilience_web_test` database.
- Background jobs: `npm run trigger`, which needs a Trigger.dev login.

## Report

List each step as done, already satisfied, or skipped with the reason. Include the app and Mailpit addresses, that sign-in codes arrive in Mailpit, and any command still waiting on the user.
