# Turbo Shell

Open /play with WebGL 2 enabled. Run `npm test -- src/turbo-shell` for the simulation, wardrobe and scoreboard tests.

The picker features six Mini and Crown riders plus Rocket, Bowler and Wizard. Rocket uses a custom 3D model and a portrait from the supplied video. The red rocket skate is available on Coral City and Classic Lagoon. Saved characters and scores still resolve all 40 original NFT looks. To refresh the checked-in runtime assets, place the original nft-collections folder at the repository root and run `node scripts/prepare-riders.mjs`. Normal builds use the checked-in files.

Each course is 2,000 metres long. The race pauses at each of the twelve finishes before continuing into Endless at 24,000 metres. Personal records from previous courses keep their original stage numbers.

Open /play?preview=12 and select Practice Cloud Peaks. The camera tracks the runner from the side as the trail scrolls left. The rider runs right automatically along one path. Press Up or swipe up at the gold edges to clear 8.4 m ravines, and jump over logs and guardians. There are no automatic launch pads here. Endless continues in the mountains. New full runs use replay version 18.

Open /play?preview=11 and select Practice Azure Reef. Steer the submarine between reef pillars, rise over coral and dive under arches.

Open /play?preview=10 and choose Practice Apex Park to race as Dash. Blaze (roadster), Volt (formula) and Baja (buggy) share the same speed and handling. Pick a car in the preview, at the Skyline finish or after practice. The choice is saved separately from your rider. Steer between walls and jump over tire stacks.

Open /play?preview=9 and select Practice Skyline to fly as Sky Wizard without a plane. The wizard appears automatically on course 9. The selected rider and wardrobe stay saved.

Open /play?preview=8 and choose Practice Noel Village to snowboard through the Christmas village in a festive outfit. Your usual wardrobe returns when you leave the course.

Moving enemies patrol one lane and charge as you approach. Jump over them, change lanes, or use Turbo to break through for the normal smash bonus. In Sky Islands you can also dive under the bats. Enemies stay away from the opening lessons, landings after gaps and the last 100 metres before each finish.

## Scores

The browser retains ten personal bests and one replay for the highest eligible score in the current simulation version. Older scores without a compatible replay stay local. Practice and autopilot rides cannot be submitted. Erasing personal runs also removes the stored replay.

To join the shared leaderboard, select Share on X after a ride or Share best on X under Leaderboard → My best. Publish the prefilled post publicly, then paste its link and enter a nickname. A matching post from an earlier session works too. Opening or closing X never submits a score. The game needs HTTPS or localhost for Web Crypto.

POST /api/turbo-shell/scores accepts a nickname (player), character, replay and numeric X post ID (postId as a string). The server replays the run and checks the public post via publish.x.com/oembed for its score line and run code before ranking it. An inaccessible or mismatched post returns 422. An X service failure returns 502. This verifies a matching public post at submission time, without authenticating the X account or proving a human played. The top twenty entries per simulation version retain only the nickname, character, distance, score and internal replay fingerprint for deduplication.

A single persistent Node server uses tmp/scores by default. Set TURBO_SHELL_DATA_DIR to a writable mounted directory for persistence across releases. For Vercel or multiple instances set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN on the server. The Redis endpoint needs GET and EVAL access. Keep these values private. The API returns 503 on Vercel without shared storage. Personal records still work.

POST requests are limited per server process. Use a trusted proxy that sets x-real-ip and apply a shared edge limit for multi-instance deployments. Bump SIM_VERSION when changing scoring, movement or course generation.

## Riding lessons and personal goals

Choosing a course changes the preview. Full runs always start at Palm Bay. Replay riding lessons in the menu to practise changing lanes, jumping, sliding, Turbo, climbing and diving. Practice is available on levels 6 through 12. Collect energy to fill the shell. Jump over logs and snowdrifts, slide under branches and change lanes around rocks and barriers. Arrows mark ramps and snowdrifts. In flight, climb above orange gates and dive under blue ones.

At the end of a full run, the game counts coins toward a 2,500-coin goal and saves the highest number of courses cleared in one run. These goals award no points. They start at zero on existing saves and remain on this device if you erase personal scores. Practice, demos and abandoned runs do not add progress.

See the [quality report](../../docs/quality/README.md) for the course matrix, test scripts and limitations.
