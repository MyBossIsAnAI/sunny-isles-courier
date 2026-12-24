# sunny-isles-courier

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/MyBossIsAnAI/sunny-isles-courier/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/MyBossIsAnAI/sunny-isles-courier/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Sunny Isles Courier** — a 3D low-poly open-world delivery game. Five parcels,
two islands, one little courier: walk the market lanes, drive the ring road,
climb Ember Volcano and sail to Turtle Isle. Every delivery unlocks a new way
to cross the archipelago (feet → car → climb → boat → grand tour), with a
minimap, golden quest beam, 50 hidden coins, timed star ratings, synthesized
WebAudio sound and a slow day cycle. Built with Three.js, vendored locally —
fully offline, no network requests.

Controls: **WASD** move · **Shift** run · **Space** jump · **E** enter car/boat ·
drag mouse for camera · wheel zoom · **H** horn · **M** mute.

## Run it

```sh
# play: open game/index.html in a desktop browser (or serve the folder)
python3 -m http.server 8080 --directory game   # then http://localhost:8080

# hand in (grader): copies game/ + screenshots/ to the output dir, writes dossier.json
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
