import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { hasMonsterDesign } from '../../src/rendering/monsters';
import { signatureOf } from '../../src/scenes/battle/signatureMoves';

const AOMORI_ATK = [
  'bunakko',
  'buna-taiju',
  'doguukun',
  'dogu-jin',
  'himemassu',
  'himemasu-lord',
  'hachiro-ryu',
  'itakodori',
  'kaza-mimizuku',
  'kokeppi',
  'oirase-kokejin',
  'magurodo',
  'kuro-magurodo',
  'nebutan',
  'nebuta-musha',
  'nebuta-taisho',
  'midboss-nebuta-taisho',
  'ringoron',
  'ringo-knight',
  'sakurapon',
  'hanaikada',
  'oka-musha',
  'senbein',
  'nabe-shogun',
  'tsugaru-nurin',
  'nuri-kagayaki',
  'umi-nyan',
  'umineko-taicho',
  'boss-tsugaru-no-nushi',
  'lastboss-tsugaru-tamenobu',
].map((s) => `aomori-${s}`);

describe('signatureMoves', () => {
  it('かまえの 絵が ある 青森の 30 体は みんな 自分だけの こうげきを もつ', () => {
    for (const id of AOMORI_ATK) {
      expect(hasMonsterDesign(`${id}.atk`), id).toBe(true);
      expect(existsSync(`content/monsters/${id}.json`), id).toBe(true);
      expect(signatureOf(id), id).toBeDefined();
    }
  });

  it('ほかの モンスターは いままでどおり（動きが ない）', () => {
    expect(signatureOf('iwate-kagurabi')).toBeUndefined();
    expect(signatureOf(undefined)).toBeUndefined();
  });
});
