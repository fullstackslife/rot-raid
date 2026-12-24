# Rot Raid

A 60-second top-down heist game. Play as Nib, grab Wobblet from Gristle's Grub Vault, dodge three traps and escape through the Chomp Gate. The title card also opens a 10-level tool-puzzle pack: push crates to plug geysers and jam gates, cross the Whirlvine while it rests, and unlock the levels in order.

- Play: <https://fullstackslife.github.io/rot-raid/>
- Built with TypeScript, Canvas 2D and Vite. No server, no accounts, no ads and no external requests at runtime.

## Controls

| Action | Desktop | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | On-screen stick |
| Pause / resume | P or Esc | Pause button (top right) |
| Mute / unmute | M or speaker button | Speaker button (top right) |
| Start or retry | Enter, Space or R | On-screen buttons |
| Level pack | LEVELS on the title card; NEXT LEVEL on a win | LEVELS / NEXT LEVEL buttons |

The best score, the level pack progress and best score per level, and the mute setting are saved in local storage on the device.

## Development

```sh
npm install
npm run dev       # local dev server on 127.0.0.1:5173
npm test          # unit tests
npm run build     # typecheck and production build into dist/
```

## Portal preparation

- The CONTROLS page opens from the title card and the pause card. It shows the name, a short description, the keyboard or touch controls for the current device, the goal and the privacy line.
- Offline cache: `public/sw.js` caches the page, build assets and all sounds after the first visit. `public/manifest.webmanifest` gives the game a name, description and landscape fullscreen display.
- `npm run build` also runs `scripts/check-dist.mjs`. It fails if `dist/` has dev hooks, source maps, external URLs, local addresses or missing files.
- Portal docs are in [docs/portal-submission/](docs/portal-submission/README.md). [PORTAL-READY.md](PORTAL-READY.md) lists what is ready and what needs a real portal account.

## Sounds

The game uses nine MP3 sounds taken from the shared sound kit: [fullstackslife/sound-kit](https://github.com/fullstackslife/sound-kit). Only the files below are copied into `public/sounds/` as plain files. There is no Git LFS. They are fetched and decoded when the page loads, so the first play does not stutter. If a file is missing or audio is blocked, that sound stays silent and the game still runs.

| Game use | File | Sound kit file | Source page |
| --- | --- | --- | --- |
| Grab Wobblet (layer 1) | `public/sounds/raid/grab.mp3` | `raid/grab.mp3` | [notification](https://elevenlabs.io/sound-effects/notification) |
| Grab Wobblet (layer 2) | `public/sounds/raid/steal.mp3` | `raid/steal.mp3` | [ding](https://elevenlabs.io/sound-effects/ding) |
| Trap fires (Gloop Geyser blast, Chomp Gate close) | `public/sounds/raid/trap.mp3` | `raid/trap.mp3` | [slam](https://elevenlabs.io/sound-effects/slam) |
| Nib takes damage | `public/sounds/raid/hurt.mp3` | `raid/hurt.mp3` | [punch](https://elevenlabs.io/sound-effects/punch) |
| Clean escape (swoosh) | `public/sounds/raid/escape.mp3` | `raid/escape.mp3` | [transition](https://elevenlabs.io/sound-effects/transition) |
| Clean escape (jingle) | `public/sounds/raid/win.mp3` | `raid/win.mp3` | [win](https://elevenlabs.io/sound-effects/win) |
| Busted or time out | `public/sounds/raid/lose.mp3` | `raid/lose.mp3` | [game-over](https://elevenlabs.io/sound-effects/game-over) |
| Button click, trap warnings, last-5-seconds tick, Whirlvine sweep | `public/sounds/ui/click.mp3` (grab.mp3 also plays for the Whirlvine sweep) | `ui/click.mp3` | [mouse-click](https://elevenlabs.io/sound-effects/mouse-click) |
| Start a raid | `public/sounds/ui/confirm.mp3` | `ui/confirm.mp3` | [correct](https://elevenlabs.io/sound-effects/correct) |

### Sound license

All nine files are ElevenLabs library sound effects. They are not original works made for this game, and Rot Raid does not apply a new open-source license to them. The sound kit's license note and the full source list are in [sound-kit/LICENSE.md](https://github.com/fullstackslife/sound-kit/blob/main/LICENSE.md) and [sound-kit/README.md](https://github.com/fullstackslife/sound-kit/blob/main/README.md).

In short: the ElevenLabs free plan needs attribution to elevenlabs.io for library sound effects, and paid plans can use them in commercial projects without attribution. Brian has a paid ElevenLabs Creator plan. That summary comes from the ElevenLabs library FAQ at <https://elevenlabs.io/sound-effects/library> and is not legal advice. Check the current ElevenLabs terms before you rely on it.
