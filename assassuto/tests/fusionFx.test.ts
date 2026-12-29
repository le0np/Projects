import { describe, expect, it } from 'vitest';
import { fusionFx, fusionLook, fusionName, imbueConfig } from '../src/config/skills';

describe('fusion looks (#156)', () => {
  it('every named fusion has its own look, in either order', () => {
    for (const key of Object.keys(imbueConfig.fusions)) {
      const [a, b] = key.split('+');
      expect(fusionLook(a, b)).toBe(fusionFx[key]);
      expect(fusionLook(b, a)).toBe(fusionFx[key]);
      expect(fusionName(a, b)).toBeTruthy();
    }
    expect(Object.keys(fusionFx).sort()).toEqual(Object.keys(imbueConfig.fusions).sort());
  });

  it('a single element has no fusion look', () => {
    expect(fusionLook('fire', null)).toBeNull();
  });

  it('looks differ between fusions', () => {
    const sig = Object.values(fusionFx).map((f) => `${f.colors.join()}|${f.motes.style}|${f.impact.style}`);
    expect(new Set(sig).size).toBe(sig.length);
  });
});
