import { describe, expect, it } from 'vitest';

import {
  countUnlocked,
  formatCost,
  getNodeStatus,
  skillCosts,
  skillPaths,
} from './skillTree';

const unlocks = [{ path: 'strength' as const, node: 1 }];

describe('getNodeStatus', () => {
  it('prefers active over every other state', () => {
    expect(
      getNodeStatus({
        path: 'strength',
        node: 1,
        unlocks,
        cost: 1,
        pointsAvailable: 0,
      }),
    ).toBe('active');
  });

  it('locks a node when the previous node is missing', () => {
    expect(
      getNodeStatus({
        path: 'strength',
        node: 3,
        unlocks,
        cost: 2,
        pointsAvailable: 9,
      }),
    ).toBe('locked');
  });

  it('marks the next node as short when points cannot cover the cost', () => {
    expect(
      getNodeStatus({
        path: 'strength',
        node: 2,
        unlocks,
        cost: 1,
        pointsAvailable: 0,
      }),
    ).toBe('short');
  });

  it('marks the next node as available when points cover the cost', () => {
    expect(
      getNodeStatus({
        path: 'strength',
        node: 2,
        unlocks,
        cost: 1,
        pointsAvailable: 1,
      }),
    ).toBe('available');
  });
});

describe('countUnlocked', () => {
  it('counts only nodes on the requested path', () => {
    expect(
      countUnlocked(
        [
          { path: 'strength', node: 1 },
          { path: 'strength', node: 2 },
          { path: 'endurance', node: 1 },
        ],
        'strength',
      ),
    ).toBe(2);
  });
});

describe('formatCost', () => {
  it('uses the singular unit for one point', () => {
    expect(formatCost(1, 'point', 'points')).toBe('1 point');
  });

  it('uses the plural unit for more than one point', () => {
    expect(formatCost(2, 'point', 'points')).toBe('2 points');
  });
});

describe('tree metadata', () => {
  it('keeps four paths and five costs', () => {
    expect(skillPaths).toHaveLength(4);
    expect(skillCosts).toEqual([1, 1, 2, 2, 3]);
  });
});
