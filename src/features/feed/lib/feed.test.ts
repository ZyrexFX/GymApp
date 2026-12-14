import { describe, expect, it } from 'vitest';

import {
  canDeleteComment,
  cursorFromPosts,
  exerciseName,
  isPostContentPresent,
  mergePosts,
  parseFeedSummary,
  parseReportReason,
  parseVisibility,
  reactionAfterToggle,
  reportReasonKey,
  visibilityKey,
} from '@/features/feed/lib/feed';
import type { FeedPost } from '@/features/feed/types';

function makePost(overrides: Partial<FeedPost> = {}): FeedPost {
  return {
    id: 'post-1',
    author: {
      userId: 'user-1',
      username: 'dev_a',
      displayName: 'Dev A',
      avatarPath: null,
      level: 3,
      title: null,
      frameKey: null,
      squatTier: null,
      benchTier: null,
      deadliftTier: null,
    },
    caption: 'Leg day',
    photoPath: null,
    visibility: 'friends',
    summary: null,
    createdAt: '2026-12-10T08:00:00.000Z',
    reactionCount: 0,
    commentCount: 0,
    reacted: false,
    mine: true,
    ...overrides,
  };
}

describe('parseFeedSummary', () => {
  it('reads the server summary and converts numeric strings', () => {
    expect(
      parseFeedSummary({
        session_name: 'Leg day',
        set_count: '3',
        exercise_count: 2,
        total_volume_kg: '1480.5',
        exercises: [
          {
            slug: 'back_squat',
            name_en: 'Back squat',
            name_id: 'Squat punggung',
            sets: 2,
            best_weight_kg: 100,
            best_reps: 5,
          },
        ],
      }),
    ).toEqual({
      sessionName: 'Leg day',
      setCount: 3,
      exerciseCount: 2,
      totalVolumeKg: 1480.5,
      exercises: [
        {
          slug: 'back_squat',
          nameEn: 'Back squat',
          nameId: 'Squat punggung',
          sets: 2,
          bestWeightKg: 100,
          bestReps: 5,
        },
      ],
    });
  });

  it('returns null for empty or invalid summaries', () => {
    expect(parseFeedSummary(null)).toBeNull();
    expect(parseFeedSummary({})).toBeNull();
    expect(parseFeedSummary({ set_count: 0, exercise_count: 0, exercises: [] })).toBeNull();
    expect(parseFeedSummary([])).toBeNull();
  });

  it('drops invalid exercise rows and clamps counters', () => {
    const summary = parseFeedSummary({
      set_count: -4,
      exercise_count: 'oops',
      total_volume_kg: -10,
      exercises: [{ slug: 'row' }, { slug: 'press', name_en: 'Press', name_id: 'Press', sets: 1 }],
    });

    expect(summary?.setCount).toBe(0);
    expect(summary?.exerciseCount).toBe(0);
    expect(summary?.totalVolumeKg).toBe(0);
    expect(summary?.exercises.map((item) => item.slug)).toEqual(['press']);
    expect(summary).not.toBeNull();
  });

  it('keeps a summary with exercises even when counters are missing', () => {
    const summary = parseFeedSummary({
      exercises: [{ slug: 'row', name_en: 'Row', name_id: 'Row', sets: 2 }],
    });
    expect(summary?.exercises).toHaveLength(1);
    expect(summary?.setCount).toBe(0);
  });
});

describe('parsers', () => {
  it('accepts only known visibilities', () => {
    expect(parseVisibility('friends')).toBe('friends');
    expect(parseVisibility('private')).toBe('private');
    expect(parseVisibility('public')).toBeNull();
    expect(parseVisibility(null)).toBeNull();
  });

  it('accepts only known report reasons', () => {
    expect(parseReportReason('harassment')).toBe('harassment');
    expect(parseReportReason('spam')).toBe('spam');
    expect(parseReportReason('boring')).toBeNull();
    expect(parseReportReason(3)).toBeNull();
  });
});

describe('i18n keys', () => {
  it('builds visibility and report reason keys', () => {
    expect(visibilityKey('private')).toBe('social.feed.visibility.private');
    expect(reportReasonKey('misinformation')).toBe(
      'social.feed.report.reasons.misinformation',
    );
  });

  it('chooses the localized exercise name', () => {
    const exercise = {
      slug: 'back_squat',
      nameEn: 'Back squat',
      nameId: 'Squat punggung',
      sets: 1,
      bestWeightKg: null,
      bestReps: null,
    };
    expect(exerciseName(exercise, 'en')).toBe('Back squat');
    expect(exerciseName(exercise, 'id')).toBe('Squat punggung');
  });
});

describe('mergePosts', () => {
  it('appends only unseen posts', () => {
    const first = makePost({ id: 'a' });
    const second = makePost({ id: 'b' });
    expect(mergePosts([first], [first, second])).toEqual([first, second]);
    expect(mergePosts([], [])).toEqual([]);
  });
});

describe('cursorFromPosts', () => {
  it('uses the last post as the next cursor', () => {
    expect(cursorFromPosts([])).toBeNull();
    expect(
      cursorFromPosts([makePost({ id: 'a' }), makePost({ id: 'b' })]),
    ).toEqual({ createdAt: '2026-12-10T08:00:00.000Z', id: 'b' });
  });
});

describe('isPostContentPresent', () => {
  it('mirrors the server rule', () => {
    expect(isPostContentPresent({ caption: '  ', photoPath: null, hasSummary: false })).toBe(false);
    expect(isPostContentPresent({ caption: 'Leg day', photoPath: null, hasSummary: false })).toBe(
      true,
    );
    expect(isPostContentPresent({ caption: '', photoPath: 'u/p.jpg', hasSummary: false })).toBe(
      true,
    );
    expect(isPostContentPresent({ caption: '', photoPath: null, hasSummary: true })).toBe(true);
  });
});

describe('reactionAfterToggle', () => {
  it('increments and decrements without going below zero', () => {
    expect(reactionAfterToggle({ reacted: false, reactionCount: 2 })).toEqual({
      reacted: true,
      reactionCount: 3,
    });
    expect(reactionAfterToggle({ reacted: true, reactionCount: 1 })).toEqual({
      reacted: false,
      reactionCount: 0,
    });
    expect(reactionAfterToggle({ reacted: true, reactionCount: 0 })).toEqual({
      reacted: false,
      reactionCount: 0,
    });
  });
});

describe('canDeleteComment', () => {
  it('allows the comment author and the post author', () => {
    expect(canDeleteComment({ mine: true }, { mine: false })).toBe(true);
    expect(canDeleteComment({ mine: false }, { mine: true })).toBe(true);
    expect(canDeleteComment({ mine: false }, { mine: false })).toBe(false);
  });
});
