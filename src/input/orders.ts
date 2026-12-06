// What a right-click should do. Resource nodes come from the data file, so a new node type gathers the same way.

export interface ClickTarget {
  kind: string;
  team: string;
  dead: boolean;
}

export type RightClick = 'attack' | 'gather' | 'return' | 'move';

/** A-click on an enemy attacks that enemy. A-click on open ground stays an attack-move. */
export function attackClickAction(hit: ClickTarget | null): 'attack' | 'attackMove' {
  if (hit && !hit.dead && hit.team === 'bug') return 'attack';
  return 'attackMove';
}

/** The front-most enemy in the click's hit boxes. A clear pixel must not turn the click into a walk. */
export function firstEnemy(hits: readonly ClickTarget[]): ClickTarget | null {
  for (const hit of hits) {
    if (!hit.dead && hit.team === 'bug') return hit;
  }
  return null;
}

/** Enemies are attacked, resource nodes are gathered, the Stake is a return, and open ground is a move. */
export function rightClickAction(hit: ClickTarget | null, nodes: readonly string[]): RightClick {
  if (hit && !hit.dead && hit.team === 'bug') return 'attack';
  if (hit && !hit.dead && nodes.includes(hit.kind)) return 'gather';
  if (hit && !hit.dead && hit.kind === 'stake') return 'return';
  return 'move';
}
