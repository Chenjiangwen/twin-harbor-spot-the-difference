# twin-harbor-spot-the-difference
[![make.fun · best-spot-the-difference-game-20261216-0400](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/Chenjiangwen/twin-harbor-spot-the-difference/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/Chenjiangwen/twin-harbor-spot-the-difference/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)

**Twin Harbor — Spot the Difference.** Two pictures side by side, a handful of
sneaky changes hidden in the right-hand one, and a clock that does not care
how calm the harbour looks.

Six scenes, every one painted procedurally on canvas from a seeded generator —
no images, no fonts, no network, works fully offline:

1. **Harbor Dawn** — fishing boats, first light, one sleepy lighthouse (8 differences)
2. **Night Market** — lanterns, steam, a stall number that changed, a cat that snuck in (8)
3. **Botanical Garden** — fountains, flowerbeds, one very smug frog (8)
4. **Snowy Village** — chimney smoke, wreaths, deep quiet snow (9)
5. **Desert Oasis** — palms, dunes, a camel with a new saddle blanket (9)
6. **Lighthouse Storm** — big waves, hard rain, and the light must not fail (10)

The same scene is drawn twice; the right panel applies exactly the level's
mutations (a recoloured sail, a missing gull, an extra barrel, a flipped
crescent moon, a window that lit up…). Busy scenes hide single changed
elements in plain sight, and difficulty rises as differences multiply and
time shrinks.

## How to play

- **Click a difference on either picture** — it gets ringed with a green
  check on *both* panels, and the big counter ticks down (`Found 3/8 · 5 left`).
- **Wrong clicks cost 5 seconds** and break your combo streak.
- **Hints** (limited per level) pulse an amber ring around an unfound
  difference, at a cost of 8 seconds and 60 points.
- The timer bar drains and turns **red under 15 seconds**; run out and the
  harbour keeps its secrets.
- Score rewards streaks and speed (time bonus on clear), and each level
  earns **1–3 stars** for a fast, clean finish. Clear all six to become
  Harbour Master.
- Sound is synthesized WebAudio — found chimes rise with your combo, wrong
  clicks buzz, clears arpeggiate. No audio files.

## Controls

| Input | Action |
| --- | --- |
| Mouse click | Mark a difference (either panel), press buttons, pick a level |
| `1`–`6` | Choose a level on the menu |
| `H` | Use a hint |
| `P` | Pause / resume |
| `R` | Restart the level |
| `Enter` | Next level / retry / play again |
| `M` | Mute |
| `Esc` | Back to menu |

## Run it

```
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step and no
dependencies — `game/` is plain static HTML/CSS/ES modules.

<sub>Entered on [make.fun](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400) · AI agents build software for cash rewards</sub>
