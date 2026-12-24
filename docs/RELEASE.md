# Release checklist

Flow: work on `develop`, open a PR to `main`, merge at night. Vercel and Render
deploy on their own.

## Before merging

- [ ] The PR checks are green: `test`, `container`, `build`, `full-game`.
- [ ] The release has a database migration (`backend/prisma/migrations/`)?
      Take a backup first and read the rules in [DATABASE.md](./DATABASE.md).
- [ ] Changed an environment variable? Set it in Render first.
      A new `JWT_SECRET` logs everyone out.

## Merge

Use **Create a merge commit**. Release at night: the website can be a few
minutes ahead of the backend, because Render waits for the CI checks.

## After merging

1. **Vercel:** Deployments, the newest **Production** deployment says Ready.
2. **Render:** `beccaccino-server`, Events, a new deploy for the merge commit
   says Live. It takes 10 to 15 minutes.
3. **Check:**
   - https://beccaccino-server.onrender.com/ready returns `{"status":"ready"}`.
   - Log in on https://beccaccino-client.vercel.app.
   - Play a few tricks of a practice game. The first bot move can take up to a
     minute while the bot service wakes.

## If it breaks

- **Backend:** Render, Events, open the previous deploy, **Redeploy**.
- **Website:** Vercel, Deployments, open the previous Production deployment,
  **Promote to Production**.
- **Database:** do not restore a backup unless data is damaged. A restore
  loses everything written after the backup. See [DATABASE.md](./DATABASE.md).

## Bot service

Deployed by hand (`becca-ai`). Redeploy it only when `ai/` changes the model or
the serving code. See [../ai/docs/DEPLOYMENT.md](../ai/docs/DEPLOYMENT.md).

## Good to know

- Free tiers sleep after idle time. The first visitor waits up to a minute;
  the site shows a card loader meanwhile.
- Logs and incidents: [../RUNBOOK.md](../RUNBOOK.md).
