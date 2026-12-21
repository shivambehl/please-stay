import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ASSET_ROOT = path.resolve(process.cwd(), 'src/assets');

/** Every SVG file listed in Section 4 of SPEC.md. */
const REQUIRED_SVGS: { file: string; width: number; height: number }[] = [
  { file: 'brand/logo.svg', width: 120, height: 32 },
  { file: 'brand/trust-badges.svg', width: 360, height: 44 },
  { file: 'brand/enterprise-trophy.svg', width: 96, height: 96 },
  { file: 'brand/cancelled-stamp.svg', width: 220, height: 90 },
  { file: 'mascot/sam-01-cheerful.svg', width: 200, height: 200 },
  { file: 'mascot/sam-02-concerned.svg', width: 200, height: 200 },
  { file: 'mascot/sam-03-sweating.svg', width: 200, height: 200 },
  { file: 'mascot/sam-04-pleading.svg', width: 200, height: 200 },
  { file: 'mascot/sam-05-unhinged.svg', width: 200, height: 200 },
  { file: 'mascot/sam-06-defeated.svg', width: 200, height: 200 },
  ...Array.from({ length: 9 }, (_, i) => ({
    file: `captcha/captcha-${String(i + 1).padStart(2, '0')}.svg`,
    width: 240,
    height: 240,
  })),
  { file: 'stages/shredder.svg', width: 240, height: 120 },
  { file: 'stages/os-shield.svg', width: 64, height: 64 },
  { file: 'stages/sad-cloud.svg', width: 140, height: 90 },
  { file: 'stages/coupon.svg', width: 200, height: 80 },
];

function readSvg(file: string): string {
  return readFileSync(path.join(ASSET_ROOT, file), 'utf8');
}

describe('SVG asset integrity', () => {
  it('lists all 23 assets from the specification', () => {
    expect(REQUIRED_SVGS).toHaveLength(23);
  });

  it.each(REQUIRED_SVGS)('$file exists, is non-empty, and is valid SVG XML', ({ file, width, height }) => {
    const fullPath = path.join(ASSET_ROOT, file);
    expect(existsSync(fullPath), `${file} should exist`).toBe(true);
    expect(statSync(fullPath).size).toBeGreaterThan(0);

    const source = readSvg(file);
    expect(source.trim().length).toBeGreaterThan(0);
    expect(source).toContain('<svg');
    expect(source).not.toMatch(/(?:href|src)=["']https?:\/\//);

    const doc = new DOMParser().parseFromString(source, 'image/svg+xml');
    expect(doc.querySelector('parsererror'), `${file} should parse as XML`).toBeNull();
    const root = doc.documentElement;
    expect(root.tagName.toLowerCase()).toBe('svg');
    expect(root.getAttribute('xmlns')).toBe('http://www.w3.org/2000/svg');
    expect(root.getAttribute('viewBox')).toBe(`0 0 ${width} ${height}`);
    expect(root.querySelectorAll('*').length).toBeGreaterThan(2);
  });
});

describe('Synergy Sam consistency', () => {
  const mascots = REQUIRED_SVGS.filter((asset) => asset.file.startsWith('mascot/')).map((asset) => asset.file);

  it('shares the same cloud silhouette, headset, and tie geometry across all six moods', () => {
    expect(mascots).toHaveLength(6);

    const groupGeometry = (file: string, id: string) => {
      const doc = new DOMParser().parseFromString(readSvg(file), 'image/svg+xml');
      const group = doc.getElementById(id);
      expect(group, `${file} should contain #${id}`).not.toBeNull();
      // Ignore group-level rotation (crooked tie / headset); compare the drawn shapes themselves.
      return (group?.innerHTML ?? '').replace(/\s+/g, ' ').trim();
    };

    for (const id of ['cloud-body', 'headset', 'tie']) {
      const baseline = groupGeometry(mascots[0]!, id);
      expect(baseline.length).toBeGreaterThan(0);
      for (const file of mascots) {
        expect(groupGeometry(file, id), `${file} #${id}`).toBe(baseline);
      }
    }
  });
});
