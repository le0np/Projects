import { describe, expect, it } from 'vitest';
import { ringArrow } from '../src/ui/ringArrow';

describe('Sky Trial ring arrow', () => {
  it.each([[1280, 720], [1920, 1080]])('uses the correct screen edge at %i × %i', (width, height) => {
    const arrow = (x: number, y: number, w = 1) => ringArrow({ x, y, w }, width, height);
    expect(arrow(0, 0)).toBeNull();
    expect(arrow(1, -1)).toBeNull();
    expect(arrow(-2, 0)?.x).toBeCloseTo(40);
    expect(arrow(2, 0)?.x).toBeCloseTo(width - 40);
    expect(arrow(-0.2, 0, -1)?.x).toBeCloseTo(40);
    expect(arrow(0.2, 0, -1)?.x).toBeCloseTo(width - 40);
    expect(arrow(0, 0, -1)).toMatchObject({ x: width - 40, y: height / 2 });
    expect(arrow(0, 1, 0)?.angle).toBeCloseTo(-Math.PI / 2);
    expect(arrow(0, 2)?.y).toBeGreaterThan(76);
    expect(arrow(-2, 2)?.y).toBeGreaterThan(175);
    expect(arrow(0, -2)?.y).toBeGreaterThan(height / 2);
  });
});
