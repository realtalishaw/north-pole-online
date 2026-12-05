# North Pole Online

Retro Christmas multiplayer elf adventure built for the Netlify Server hackathon.

## Play

Create an elf, customize their appearance, explore four hand-drawn pixel-art lands, decorate your cottage, earn coins in minigames, meet AI-driven NPCs, and follow the optional quest to rescue Santa from Jack Frost.

### Lands

- **North Pole Village** — cottages, Santa's Launchpad, Reindeer Stables, General Store, Christmas Square, Velvet Bell cocoa stand, Post Office, Toy Factory, and Mrs. Claus' Bakery.
- **Peppermint Woods** — Frozen Pond skating, log chopping, and Patty's candy-powered Old Mill.
- **Frost Pass** — sleigh customization and multiplayer-aware sled racing.
- **Ice Palace** — a timed trap maze where Jack Frost hunts you while you search for Santa.

## Technology

- Vanilla Canvas/DOM client with hand-coded pixel sprites, tile sets, animations, Web Audio music, and sound effects.
- Netlify Server entrypoint at `netlify/server/index.mjs`.
- WebSocket multiplayer presence, chat, and live race state at `/ws`.
- Netlify Blobs persistence for accounts, save data, ornaments, mail, and high scores.
- Netlify AI Gateway-compatible NPC chat endpoint with deterministic offline fallbacks.

## Local development

```bash
npm install
npm start
```

Open http://localhost:8888.

## Verification

```bash
npm run build
npm test
```

`npm run build` checks every required game asset/script for syntax and presence. `npm test` starts the server and smoke-tests signup, save, profile, world, and static serving.

## Netlify deployment

The repository includes `netlify.toml` and the required Netlify Server entry file. Deploy the repository to Netlify with the build command `npm run build` and publish directory `public`; no additional server adapter is required.

The production server automatically uses Netlify Blobs. Locally it falls back to `.data/north-pole-online.json` so development works without cloud credentials.
