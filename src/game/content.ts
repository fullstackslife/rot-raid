/** In-game name, short description and control text. One source for the UI and tests. */

export const GAME_NAME = 'Rot Raid';

export const GAME_SHORT_DESCRIPTION =
  "A 60-second heist: grab Wobblet from Gristle's Grub Vault, dodge three traps and escape.";

export const GAME_GOAL =
  'Touch Wobblet to steal it. Dodge the Whirlvine, Gloop Geyser and Chomp Gate. Run to the EXIT pad while the gate is open.';

export const GAME_PRIVACY_LINE =
  'No accounts, no tracking. Your best score stays on this device.';

export interface ControlRow {
  key: string;
  action: string;
}

export const KEYBOARD_CONTROLS: readonly ControlRow[] = [
  { key: 'WASD', action: 'or arrow keys: move Nib' },
  { key: 'P / Esc', action: 'pause or resume' },
  { key: 'M', action: 'mute or unmute sound' },
  { key: 'Enter / R', action: 'start a raid or retry' },
];

export const TOUCH_CONTROLS: readonly ControlRow[] = [
  { key: 'Stick', action: 'drag the left stick to move Nib' },
  { key: 'Pause', action: 'tap the top-right pause button' },
  { key: 'Mute', action: 'tap the top-right speaker button' },
  { key: 'Buttons', action: 'tap RAID or RESUME to play' },
];
