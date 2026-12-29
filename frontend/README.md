# Frontend

React 18, Vite, TypeScript, Tailwind and shadcn/ui. Responsive website and
installable PWA for phones, tablets and desktop. The native app remains independent.

## PWA

On the first visit to the landing page a wide install guide opens (`components/install/`). A mockup plays
the steps for iPhone (Safari), Android (Chrome), Windows (Chrome or Edge) or macOS (Safari, or Chrome or
Edge), opened on the visitor's own platform; **Installa ora** uses the browser prompt when there is one.
Closing it counts as seen (`localStorage` key `becca.installGuide`). It can be opened again from the account
menu (**Installa l'app**), the **Installa l'app** link on the landing hero, the **BECCA sulla tua Home**
card in Profilo, and a small bubble (landing and lobby only, bottom corner) that appears once the guide
was seen and can be hidden for good (`becca.installBubble`). Automated browsers (`navigator.webdriver`)
never get the first-visit popup, so e2e tests are not blocked. Manual steps: Safari's **Condividi >
Aggiungi alla schermata Home** on iPhone/iPad. Installation requires HTTPS or localhost. Plain HTTP on
a LAN address supports responsive testing but not service workers.

`make dev` serves responsive layouts with hot reload. To test installation and
offline behavior, build and preview the production bundle:

```sh
docker compose exec -T frontend npm run build
docker compose run --rm --no-deps -p 4173:4173 frontend npm run preview -- --host 0.0.0.0 --port 4173
```

Open http://localhost:4173. Preview reuses the Vite API/socket proxy; keep the
backend running with `make dev`. Use a deployed HTTPS build to install on phones.

The service worker caches only build assets and a dedicated offline page.
It never caches API responses, sockets, credentials or game state. Games still
require a connection; going offline does not pause or abandon them.

Sign-in: the web form registers with email, username and password, and logs in with email and
password (`POST /api/users/login`, `POST /api/users/register`). Emails are stored lowercase and are
unique. The native app keeps its own username endpoints (`/api/users/native/*`) until its screens move
to email.

Google sign-in: the dialog shows Google'"'"'s button when `VITE_GOOGLE_CLIENT_ID` is set. The
button returns a signed ID token, `POST /api/users/google` verifies it against the backend's
`GOOGLE_CLIENT_ID` and sets the usual `authToken` cookie. A Google account is matched by its Google id
only. If a password account already has the same verified email, the dialog asks the user
to link the two by entering that account's password (`POST /api/users/google/link`) or to create a
separate account; an email alone never links, because those emails are not verified. New accounts get
a username from the Google name and can rename it in Profilo. Google
Cloud Console setup is in [RUNBOOK.md](../RUNBOOK.md).

Inside the installed app (standalone display mode) Google's button cannot see the accounts of the real
browser, because an installed web app has its own cookies. There the dialog shows **Continua con Google**
(our own button) and hands the sign-in to the browser: `POST /api/users/google/handoff` returns a short
code and a secret, the dialog shows the code and a link to `/app-login?code=...`, the person confirms it
there with Google (`POST /api/users/google` with `handoffCode`, or `/google/link` for the password step),
and the app, which polls `POST /api/users/google/handoff/claim`, receives the session cookie. The
confirming browser keeps no session. Codes live 5 minutes in backend memory (single instance), the secret
stays in the app, and both screens show the code so a link sent by someone else is noticed. A web app
cannot force the system browser to open, so the dialog also offers **Copia link** for pasting into Safari.

Turn notifications: in **Profilo**, **Attiva notifiche** subscribes the browser
(`NotificationsToggle`). The backend pushes "È il tuo turno" in multiplayer
games when the player has no open table, and the service worker shows it only if
no BECCA window is visible. Needs `VAPID_*` on the backend (see
[RUNBOOK.md](../RUNBOOK.md)); on iPhone the app must be installed first. For
local testing, run `docker compose exec backend npx web-push generate-vapid-keys` and put
`VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` in the root `.env` (gitignored; use dev-only keys, never the
production ones), then `make dev`. The toggle needs a registered service worker, so test it on the
production preview (port 4173, see above), not on the dev server.

Updates activate only through **Ricarica**, never automatically during a game.
Build chunks are precached so other tabs can finish using the previous build
after an update. Old caches are removed on activation when no tabs remain open.
Phones are played sideways, like the native app. The manifest asks for landscape
(honoured by Android; iOS ignores it), and a phone held upright shows a
"Ruota il telefono" screen. In landscape (`styles/phone.css`) the home and the
table fill the screen without scrolling, the table is a full-screen stage, and
vibration marks a picked card, a played card and your turn (Android only).
Gestures copy the native app: drag a hand card up onto the table to play it (a short drag springs back),
tap a card to select and tap again to play (touch only), long-press to peek at it, and swipe from the
left edge to go back on Gioca and the practice page (not in a room or at the table). Screens stack like a
native navigator: Gioca and the room push from the right, the profile and ranking rise from the bottom, the
table fades up (`lib/navigation.ts`, `App.tsx`). Every touch on a control ticks and squishes.
The table, HUD and pages copy the native look (`styles/phone.css`, landscape touch phones only): the
stadium felt with the native texture (`public/images/table-felt.png`), round team-ringed avatars with name
plates, a fanned hand, the tilted NOI/LORO shields, the trump card with its ribbon, a fixed one-screen
result, a two-column profile and login sheet, a table-shaped "Ultima presa" and compact dialogs. Desktop and tablet keep the arcade layout.
A table row on Gioca is clickable all over (the row forwards the press to its action), the briscola in the
HUD is the suit symbol only, and the connection notice is a small icon on the felt that never covers a button.
Profile and ranking read through React Query, so returning to them shows cached numbers with no skeleton, and a
screen you go back to does not replay its entrance (`hooks/useScreenBack.ts`).
Layouts below 768 px wide still work for narrow desktop windows.

## Run

Run `make dev` from the root, then open http://localhost:8081. The `frontend`
container runs `npm run dev` with hot reload.

The browser always calls `/api` and `/socket.io/` on its own origin, so the
`authToken` cookie goes with every request. In development Vite proxies both
to `BACKEND_URL` (default `http://localhost:8000`; the container uses
`http://backend:8000`). In production Vercel forwards them to Render. No `.env`
file is needed.

## Scripts

Run them in the container, for example `docker compose exec frontend npm run lint`.

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server on port 8081 |
| `npm run build` | Production build into `dist/` |
| `npm run build:dev` | Build in development mode |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | Type check |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests (`src/**` and `server/**`) |

## End-to-end tests

Playwright plays real games in 4 browser contexts (`e2e/`). There is no npm
script: run `npx playwright test`. By default it starts its own backend
(`npm run dev:e2e` on `becca_test`) and frontend. Set `E2E_EXTERNAL_SERVERS=true`
to test servers you already run, and `E2E_BASE_URL` for another address.
The practice spec needs a bot service. CI runs `e2e/full-game.spec.ts` on
pushes to `main`, with `GAME_WIN_POINTS=5`.

## Structure

- `src/pages/`: one component per route: `/` landing, `/lobby` rooms, `/room/:roomCode` waiting
  room, `/game/:gameRoomCode` table, `/practice`, `/profile`, `/leaderboard`.
- `src/hooks/`: REST reads (React Query), socket subscriptions and reconnects.
- `src/game/`, `src/rooms/`: pure selectors.
- `src/components/`: views. `components/ui/` is generated by shadcn/ui.
- `src/sockets/socketClient.ts`: one Socket.IO client, reconnects forever.
- `src/lib/api.ts`: typed REST helpers.
- `api/socket-proxy.ts` and `server/socketProxy.ts`: the Vercel Function that
  bridges WebSocket upgrades to Render.
- `public/images/cards/`: card images named `<value>_<suit>.png`, with the
  suit spelled `denari` (the database uses `denara`). `PlayingCard` maps it.

The landing page at `/` shows at once, even while the backend wakes; the header
shows a skeleton until the session check answers. Protected pages wait behind
`CardLoader` (cards dealt from a deck, static when motion is reduced) and show
`Skeleton` rows for lists. After 6 s the loader says the server is waking. Server
and network errors are retried for about 40 s; 4xx answers are not.

The landing page at `/` stays accessible after sign-in and never loads room
data. "Fammi giocare" opens the protected lobby at `/lobby`, asking visitors
to sign in first. Invitation codes survive sign-in. The BECCA logo opens the landing page; the
header has no separate play button. Both landing calls to action use the same "Fammi giocare" button. Route changes slide like
slides in a presentation: deeper pages push left, going back pushes right; with
reduced motion they only fade. The header portals to `<body>`, so it stays
fixed while the page content slides. "Come si gioca" opens
Wikipedia's Marafone rules in a new tab instead of an in-app modal. Leaving a game
or pausing practice returns to the lobby, not the landing page.

The waiting room keeps the purple/lime arcade identity. Invites, players and
bot settings have separate sections. Enabling bots selects Medio; the visible
difficulty choices allow Medio, Forte or Esperto. Changing bot settings resets
everyone's ready state; friends can still take empty seats before the game starts.

The table clock follows the server's full turn duration, including after reload.
"Ultima presa" shows larger cards and player names in play order, left to right.

## Deploy

Vercel builds this folder on every push to `main`. `vercel.json` sends
`/api/*` and Socket.IO polling to `https://beccaccino-server.onrender.com`, and
WebSocket upgrades to `api/socket-proxy.ts`. That function forwards only the
`authToken` cookie and is cut after 300 s; the client reconnects.

Each build writes `dist/version.json` with a random id. Open tabs poll it and
show "Aggiornamento disponibile" with a "Ricarica" button when it changes.
