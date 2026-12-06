// What a right-click should do. Resource nodes come from the data file, so a new node type gathers the same way.

export interface ClickTarget {
  kind: string;
  team: string;
  dead: boolean;
}

export type RightClick = 'attack' | 'gather' | 'return' | 'move';

/** Enemies are attacked, resource nodes are gathered, the Stake is a return, and open ground is a move. */
export function rightClickAction(hit: ClickTarget | null, nodes: readonly string[]): RightClick {
  if (hit && !hit.dead && hit.team === 'bug') return 'attack';
  if (hit && !hit.dead && nodes.includes(hit.kind)) return 'gather';
  if (hit && !hit.dead && hit.kind === 'stake') return 'return';
  return 'move';
}
