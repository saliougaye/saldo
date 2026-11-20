export interface SankeyNodeInput {
  id: string;
  column: 0 | 1 | 2;
  value: number;
}

export interface SankeyLinkInput {
  source: string;
  target: string;
  value: number;
}

export interface SankeyNode extends SankeyNodeInput {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SankeyLink extends SankeyLinkInput {
  /** The ribbon's ends on its source and on its target: the label and tooltip read them. */
  sourceY0: number;
  sourceY1: number;
  targetY0: number;
  targetY1: number;
  /** A filled ribbon: two cubic curves and the two node edges. */
  path: string;
}

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * «Dove vanno i soldi» (docs/redesign.md 2.7): three columns — Entrate, then Fisse / Variabili / Restano, then
 * the categories. Every column uses the same scale (the tallest column, gaps included, fills `height`), nodes
 * stack in the order given with `nodeGap` between them, and each link is a filled ribbon as thick as its value.
 * The ribbons leave a source in the order of their targets and reach a target in the order of their sources,
 * so they never cross at a node.
 */
export function sankeyLayout({
  nodes,
  links,
  width,
  height,
  nodeWidth = 6,
  nodeGap = 8,
}: {
  nodes: readonly SankeyNodeInput[];
  links: readonly SankeyLinkInput[];
  width: number;
  height: number;
  nodeWidth?: number;
  nodeGap?: number;
}): { nodes: SankeyNode[]; links: SankeyLink[] } {
  const live = nodes.filter((node) => node.value > 0);
  const ids = new Set(live.map((node) => node.id));
  const liveLinks = links.filter(
    (link) => link.value > 0 && ids.has(link.source) && ids.has(link.target),
  );

  const columns = [0, 1, 2].map((column) => live.filter((node) => node.column === column));
  const scale = Math.min(
    ...columns
      .filter((column) => column.length > 0)
      .map((column) => {
        const total = column.reduce((sum, node) => sum + node.value, 0);
        return (height - nodeGap * (column.length - 1)) / total;
      }),
  );
  const xOf = [0, (width - nodeWidth) / 2, width - nodeWidth];

  const placed = new Map<string, SankeyNode>();
  for (const column of columns) {
    let y = 0;
    for (const node of column) {
      const h = node.value * scale;
      placed.set(node.id, { ...node, x: xOf[node.column] ?? 0, y, width: nodeWidth, height: h });
      y += h + nodeGap;
    }
  }

  const position = (id: string) => placed.get(id)?.y ?? 0;
  const outOffset = new Map<string, number>();
  const inOffset = new Map<string, number>();
  const ordered = [...liveLinks].sort(
    (a, b) => position(a.source) - position(b.source) || position(a.target) - position(b.target),
  );
  const result: SankeyLink[] = [];
  for (const link of ordered) {
    const source = placed.get(link.source);
    const target = placed.get(link.target);
    if (source === undefined || target === undefined) continue;
    const thickness = link.value * scale;
    const sourceY0 = source.y + (outOffset.get(source.id) ?? 0);
    const targetY0 = target.y + (inOffset.get(target.id) ?? 0);
    outOffset.set(source.id, (outOffset.get(source.id) ?? 0) + thickness);
    inOffset.set(target.id, (inOffset.get(target.id) ?? 0) + thickness);
    const x0 = source.x + source.width;
    const x1 = target.x;
    const mx = (x0 + x1) / 2;
    const sourceY1 = sourceY0 + thickness;
    const targetY1 = targetY0 + thickness;
    const path = [
      `M${round(x0)},${round(sourceY0)}`,
      `C${round(mx)},${round(sourceY0)} ${round(mx)},${round(targetY0)} ${round(x1)},${round(targetY0)}`,
      `L${round(x1)},${round(targetY1)}`,
      `C${round(mx)},${round(targetY1)} ${round(mx)},${round(sourceY1)} ${round(x0)},${round(sourceY1)}`,
      'Z',
    ].join(' ');
    result.push({ ...link, sourceY0, sourceY1, targetY0, targetY1, path });
  }
  return { nodes: [...placed.values()], links: result };
}
