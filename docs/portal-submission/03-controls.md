# Controls

The in-game CONTROLS page (title card and pause card) shows the same list. It shows only the keyboard list on desktop and only the touch list on touch devices.

## Desktop (keyboard and mouse)

| Input | Action |
| --- | --- |
| W A S D or arrow keys | Move Nib |
| P or Esc | Pause or resume |
| M, or the speaker button | Mute or unmute sound |
| Enter or Space | Start a raid, retry, or resume when paused |
| R | Retry or replay from the win or lose card |
| Esc on the LEVELS screen | Go back |
| Mouse click | Press any button (RAID, LEVELS, CONTROLS, BACK, RESUME, NEXT LEVEL, TRY AGAIN, RAID AGAIN, pause, mute) |
| Walk into a crate | Push it. Push a crate onto a Gloop Geyser vent to plug it, or into a Chomp Gate gap to jam it open. |

Notes:

- WASD uses physical key positions (`event.code`), so it works on AZERTY and other layouts.
- Arrow keys and Space are prevented from scrolling the page when the game is in a portal iframe.
- Esc closes fullscreen in some browsers, so P is the main pause key.

## Touch (phones and tablets, landscape)

| Input | Action |
| --- | --- |
| Drag the on-screen stick (bottom left) | Move Nib. The stick appears only while a raid is running. |
| Pause button (top right) | Pause or resume |
| Speaker button (top right) | Mute or unmute sound |
| RAID / RESUME / TRY AGAIN / RAID AGAIN buttons | Start, resume or retry |
| LEVELS / NEXT LEVEL / BACK buttons | Open level select, play the next level, go back |
| CONTROLS / BACK buttons | Open or close the controls page |

Notes:

- The game is 16:9 landscape. A portrait phone shows a full-screen "Turn your phone sideways" prompt.
- Touch controls show only when the primary pointer is coarse (phones and tablets). A touch laptop keeps keyboard controls.
- Buttons sit inside the 16:9 stage, so they stay on screen on notched phones. Safe-area insets are not padded yet; check on a real notched phone.

## Pause and focus behaviour

- The pause card freezes the timer and traps. Opening CONTROLS from pause keeps the run paused. BACK or Esc returns to the pause card.
- Switching tabs or hiding the page pauses a running raid.
- Mute and pause buttons are in the top-right corner. On Poki, check the SDK pill position and move the pill or the buttons if they overlap (see [06-ad-integration.md](06-ad-integration.md)).
