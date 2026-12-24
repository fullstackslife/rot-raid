import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SOUND_FILES, Sound, type SoundName } from '../src/game/audio';

const EXPECTED_SOUNDS: Record<SoundName, string> = {
  grab: 'sounds/raid/grab.mp3',
  steal: 'sounds/raid/steal.mp3',
  trap: 'sounds/raid/trap.mp3',
  hurt: 'sounds/raid/hurt.mp3',
  escape: 'sounds/raid/escape.mp3',
  win: 'sounds/raid/win.mp3',
  lose: 'sounds/raid/lose.mp3',
  click: 'sounds/ui/click.mp3',
  confirm: 'sounds/ui/confirm.mp3',
};

describe('vendored sound kit', () => {
  it('uses exactly the nine chosen sound-kit files', () => {
    expect(SOUND_FILES).toEqual(EXPECTED_SOUNDS);
    expect(Object.keys(SOUND_FILES)).toHaveLength(9);
  });

  it('has every sound as a plain non-empty MP3 in public/', () => {
    const publicDir = join(process.cwd(), 'public');
    for (const path of Object.values(SOUND_FILES)) {
      const file = join(publicDir, path);
      expect(existsSync(file), `${path} is missing`).toBe(true);
      expect(statSync(file).size, `${path} is empty`).toBeGreaterThan(1000);
      const head = readFileSync(file).subarray(0, 3).toString('latin1');
      expect(head, `${path} is not an MP3`).toBe('ID3');
    }
  });
});

describe('sound player without a browser audio device', () => {
  it('stays silent and never throws when playback is unavailable', () => {
    const sound = new Sound(false);
    expect(() => {
      sound.preload();
      sound.unlock();
      sound.ui();
      sound.start();
      sound.loot();
      sound.hurt();
      sound.whirlvine();
      sound.geyserWarn();
      sound.geyserBurst();
      sound.gateWarn();
      sound.gateClose();
      sound.tick();
      sound.escape();
      sound.lose();
      sound.setMuted(true);
      sound.ui();
      sound.setMuted(false);
    }).not.toThrow();
    expect(sound.muted).toBe(false);
  });
});
