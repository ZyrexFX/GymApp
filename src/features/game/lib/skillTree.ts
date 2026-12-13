export const skillPaths = ['strength', 'endurance', 'nutrition', 'discipline'] as const;

export type SkillPath = (typeof skillPaths)[number];

export const skillCosts = [1, 1, 2, 2, 3] as const;

export const skillTitles = ['Ironclad', 'Marathoner', 'Macro Master', 'Unbroken'] as const;

export const skillFrames = ['Forge', 'Pulse', 'Grove', 'Ember'] as const;

export type SkillUnlock = {
  path: SkillPath;
  node: number;
};

export type SkillTreeState = {
  points_earned: number;
  points_available: number;
  protein_balance: number;
  unlocks: SkillUnlock[];
};

export type SkillNodeStatus = 'active' | 'available' | 'locked' | 'short';

export function getNodeStatus({
  path,
  node,
  unlocks,
  cost,
  pointsAvailable,
}: {
  path: SkillPath;
  node: number;
  unlocks: SkillUnlock[];
  cost: number;
  pointsAvailable: number;
}): SkillNodeStatus {
  const active = new Set(
    unlocks.filter((unlock) => unlock.path === path).map((unlock) => unlock.node),
  );

  if (active.has(node)) return 'active';
  if (node > 1 && !active.has(node - 1)) return 'locked';
  if (cost > pointsAvailable) return 'short';
  return 'available';
}

export function countUnlocked(unlocks: SkillUnlock[], path: SkillPath) {
  return unlocks.filter((unlock) => unlock.path === path).length;
}

export function formatCost(cost: number, singular: string, plural: string) {
  return `${cost} ${cost === 1 ? singular : plural}`;
}
