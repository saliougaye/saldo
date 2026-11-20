import { describe, expect, it } from 'vitest';
import { sankeyLayout } from './sankey';

// Entrate 2310 → Fisse 728 / Variabili 839 / Restano 743 → Casa 650, Trasporti 78 (from Fisse), Spesa 839 (Variabili).
const nodes = [
  { id: 'in', column: 0 as const, value: 2310 },
  { id: 'fixed', column: 1 as const, value: 728 },
  { id: 'var', column: 1 as const, value: 839 },
  { id: 'left', column: 1 as const, value: 743 },
  { id: 'casa', column: 2 as const, value: 650 },
  { id: 'trasporti', column: 2 as const, value: 78 },
  { id: 'spesa', column: 2 as const, value: 839 },
];
const links = [
  { source: 'in', target: 'fixed', value: 728 },
  { source: 'in', target: 'var', value: 839 },
  { source: 'in', target: 'left', value: 743 },
  { source: 'fixed', target: 'casa', value: 650 },
  { source: 'fixed', target: 'trasporti', value: 78 },
  { source: 'var', target: 'spesa', value: 839 },
];

describe('sankeyLayout', () => {
  const layout = sankeyLayout({ nodes, links, width: 600, height: 300, nodeWidth: 6, nodeGap: 8 });
  const node = (id: string) => layout.nodes.find((entry) => entry.id === id);

  it('uses one scale for every column, so the same value has the same height', () => {
    expect(node('var')?.height).toBeCloseTo(node('spesa')?.height ?? -1);
    const middle = ['fixed', 'var', 'left'].reduce((sum, id) => sum + (node(id)?.height ?? 0), 0);
    expect(middle).toBeCloseTo(node('in')?.height ?? -1);
  });

  it('puts the three columns at the left edge, the middle and the right edge', () => {
    expect(node('in')?.x).toBe(0);
    expect(node('fixed')?.x).toBeCloseTo(297);
    expect(node('casa')?.x).toBe(594);
  });

  it('stacks the nodes of a column without overlap, with the gap between them', () => {
    const fixed = node('fixed');
    const variable = node('var');
    expect((variable?.y ?? 0) - ((fixed?.y ?? 0) + (fixed?.height ?? 0))).toBeCloseTo(8);
    for (const entry of layout.nodes) expect(entry.y + entry.height).toBeLessThanOrEqual(300.0001);
  });

  it('gives every ribbon the thickness of its value at both ends', () => {
    const ribbon = layout.links.find((link) => link.source === 'fixed' && link.target === 'casa');
    expect((ribbon?.sourceY1 ?? 0) - (ribbon?.sourceY0 ?? 0)).toBeCloseTo(
      node('casa')?.height ?? -1,
    );
    expect(ribbon?.path.startsWith('M')).toBe(true);
  });

  it('drops a node or a link worth nothing', () => {
    const empty = sankeyLayout({
      nodes: [...nodes, { id: 'none', column: 2, value: 0 }],
      links: [...links, { source: 'var', target: 'none', value: 0 }],
      width: 600,
      height: 300,
      nodeWidth: 6,
      nodeGap: 8,
    });
    expect(empty.nodes.some((entry) => entry.id === 'none')).toBe(false);
    expect(empty.links.some((link) => link.target === 'none')).toBe(false);
  });
});
