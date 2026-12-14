import { describe, expect, it } from 'vitest';

import {
  canSearch,
  countIncoming,
  friendActionsFor,
  friendStateKey,
  normalizeSearchQuery,
  parseFriendActionResult,
  parseFriendDirection,
  parseFriendState,
  stateAfterAction,
  stateAfterResult,
} from '@/features/friends/lib/friends';
import type { FriendRequest, FriendState } from '@/features/friends/types';

function makeRequest(overrides: Partial<FriendRequest> = {}): FriendRequest {
  return {
    friendshipId: 'friendship-1',
    userId: 'user-1',
    username: 'dev_b',
    displayName: 'Dev B',
    avatarPath: null,
    level: 3,
    direction: 'in',
    createdAt: '2026-12-09T08:00:00.000Z',
    ...overrides,
  };
}

describe('normalizeSearchQuery', () => {
  it('trims and collapses repeated whitespace', () => {
    expect(normalizeSearchQuery('  dev    b  ')).toBe('dev b');
    expect(normalizeSearchQuery('\tdev\nb ')).toBe('dev b');
  });

  it('keeps an empty query empty', () => {
    expect(normalizeSearchQuery('   ')).toBe('');
  });
});

describe('canSearch', () => {
  it('requires at least two characters after normalizing', () => {
    expect(canSearch('a')).toBe(false);
    expect(canSearch(' a ')).toBe(false);
    expect(canSearch('ab')).toBe(true);
    expect(canSearch(' dev ')).toBe(true);
  });
});

describe('parsers', () => {
  it('accepts only known friend states', () => {
    expect(parseFriendState('pending_in')).toBe('pending_in');
    expect(parseFriendState('blocked')).toBe('blocked');
    expect(parseFriendState('stranger')).toBeNull();
    expect(parseFriendState(null)).toBeNull();
    expect(parseFriendState(42)).toBeNull();
  });

  it('accepts only known RPC results', () => {
    expect(parseFriendActionResult('accepted')).toBe('accepted');
    expect(parseFriendActionResult('not_found')).toBe('not_found');
    expect(parseFriendActionResult('error')).toBeNull();
    expect(parseFriendActionResult(undefined)).toBeNull();
  });

  it('accepts only requested directions', () => {
    expect(parseFriendDirection('in')).toBe('in');
    expect(parseFriendDirection('out')).toBe('out');
    expect(parseFriendDirection('sideways')).toBeNull();
  });
});

describe('friendActionsFor', () => {
  const expected: Record<FriendState, string[]> = {
    none: ['send', 'block'],
    pending_out: ['cancel', 'block'],
    pending_in: ['accept', 'decline', 'block'],
    friend: ['remove', 'block'],
    blocked: ['unblock'],
    self: [],
  };

  it('maps every state to the actions shown in the UI', () => {
    for (const [state, actions] of Object.entries(expected)) {
      expect(friendActionsFor(state as FriendState)).toEqual(actions);
    }
  });
});

describe('stateAfterAction', () => {
  it('tracks the state left by each successful action', () => {
    expect(stateAfterAction('none', 'send')).toBe('pending_out');
    expect(stateAfterAction('pending_in', 'accept')).toBe('friend');
    expect(stateAfterAction('pending_out', 'cancel')).toBe('none');
    expect(stateAfterAction('pending_in', 'decline')).toBe('none');
    expect(stateAfterAction('friend', 'remove')).toBe('none');
    expect(stateAfterAction('friend', 'block')).toBe('blocked');
    expect(stateAfterAction('blocked', 'unblock')).toBe('none');
  });
});

describe('stateAfterResult', () => {
  it('maps request results to the next relationship state', () => {
    expect(stateAfterResult('none', 'pending')).toBe('pending_out');
    expect(stateAfterResult('pending_in', 'accepted')).toBe('friend');
    expect(stateAfterResult('none', 'friend')).toBe('friend');
    expect(stateAfterResult('friend', 'blocked')).toBe('blocked');
    expect(stateAfterResult('blocked', 'self')).toBe('blocked');
    expect(stateAfterResult('none', 'not_found')).toBe('none');
  });
});

describe('countIncoming', () => {
  it('counts only incoming requests', () => {
    expect(
      countIncoming([
        makeRequest(),
        makeRequest({ friendshipId: 'friendship-2' }),
        makeRequest({ friendshipId: 'friendship-3', direction: 'out' }),
      ]),
    ).toBe(2);
    expect(countIncoming([])).toBe(0);
  });
});

describe('friendStateKey', () => {
  it('builds the i18n key for each state', () => {
    expect(friendStateKey('pending_out')).toBe('social.friends.state.pending_out');
  });
});
