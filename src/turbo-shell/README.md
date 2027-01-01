# Turbo Shell

Open /play with WebGL 2 enabled. Run `npm test -- src/turbo-shell` for the simulation, wardrobe and scoreboard tests.

The picker features six Mini and Crown riders plus Bowler and Wizard. Saved characters and scores still resolve all 40 original NFT looks. To refresh the checked-in runtime assets, place the original nft-collections folder at the repository root and run `node scripts/prepare-riders.mjs`. Normal builds use the checked-in files.

## Scores

The browser retains ten personal bests. A player may separately post a nickname and a completed replay to /api/turbo-shell/scores. The server simulates that run and keeps twenty scores per simulation version. Only nickname, character, distance and score are public. The saved replay fingerprint prevents an identical run occupying multiple places. Verification checks game rules, and cannot prove a human played the run.

A single persistent Node server uses tmp/scores by default. Set TURBO_SHELL_DATA_DIR to a writable mounted directory for persistence across releases. For Vercel or multiple instances set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN on the server. The Redis endpoint needs GET and EVAL access. Keep these values private. The API returns 503 on Vercel without shared storage. Personal records still work.

POST requests are limited per server process. Use a trusted proxy that sets x-real-ip and apply a shared edge limit for multi-instance deployments. Bump SIM_VERSION when changing scoring, movement or course generation.
