import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import {
  countUnlocked,
  formatCost,
  getNodeStatus,
  skillCosts,
  skillPaths,
  skillTitles,
  type SkillNodeStatus,
  type SkillPath,
  type SkillTreeState,
} from '@/features/game/lib/skillTree';
import { colors, radii, spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Button } from '@/shared/ui/Button';
import { Card } from '@/shared/ui/Card';
import { Icon, type IconName } from '@/shared/ui/Icon';
import { InlineNotice } from '@/shared/ui/InlineNotice';
import { useResponsive } from '@/shared/ui/Screen';
import { focusRing } from '@/shared/ui/styles';

export type SkillTreeCopy = {
  eyebrow: string;
  title: string;
  subtitle: string;
  pointsLabel: string;
  earnedLabel: string;
  rankBadge: string;
  effectsNote: string;
  loading: string;
  error: string;
  retry: string;
  ready: string;
  owned: string;
  locked: string;
  short: string;
  open: string;
  point: string;
  pointOne: string;
  reset: string;
  cancel: string;
  confirm: string;
  failed: string;
  changed: string;
  management: string;
  related: string;
  names: string[];
  exp: string[];
  specialTitles: string[];
  special: string[];
  frames: string[];
  cosmetic: string;
};

type SkillTreeProps = {
  tree?: SkillTreeState;
  loading: boolean;
  error: boolean;
  notice?: 'failed' | 'changed';
  busy: boolean;
  confirm: boolean;
  copy: SkillTreeCopy;
  rankLabel: string;
  storeLabel: string;
  onRetry: () => void;
  onUnlock: (path: SkillPath, node: number) => void;
  onReset: () => void;
  onCancelReset: () => void;
  onRank: () => void;
  onStore: () => void;
};

const accents: Record<SkillPath, { fg: string; bg: string; border: string }> = {
  strength: {
    fg: colors.primary,
    bg: 'rgba(216, 251, 103, 0.10)',
    border: 'rgba(216, 251, 103, 0.30)',
  },
  endurance: {
    fg: '#8FB5FF',
    bg: 'rgba(143, 181, 255, 0.10)',
    border: 'rgba(143, 181, 255, 0.28)',
  },
  nutrition: {
    fg: colors.warning,
    bg: 'rgba(255, 209, 135, 0.10)',
    border: 'rgba(255, 209, 135, 0.28)',
  },
  discipline: {
    fg: '#B79CF6',
    bg: 'rgba(183, 156, 246, 0.10)',
    border: 'rgba(183, 156, 246, 0.28)',
  },
};

const pathIcons: Record<SkillPath, IconName> = {
  strength: 'train',
  endurance: 'run',
  nutrition: 'food',
  discipline: 'flame',
};

export function SkillTree({
  tree,
  loading,
  error,
  notice,
  busy,
  confirm,
  copy,
  rankLabel,
  storeLabel,
  onRetry,
  onUnlock,
  onReset,
  onCancelReset,
  onRank,
  onStore,
}: SkillTreeProps) {
  const { width, isDesktop } = useResponsive();
  const fourColumns = width >= 1280;
  const branchBasis = fourColumns ? '22%' : isDesktop ? '45%' : '100%';
  const nodeBasis = fourColumns ? '100%' : '47%';
  const lockedByAction = busy || error || confirm;

  return (
    <View style={styles.root}>
      <View style={[styles.heroBand, isDesktop && styles.heroRow]}>
        <View style={styles.hero}>
          <AppText variant="eyebrow">{copy.eyebrow}</AppText>
          <AppText accessibilityRole="header" variant="display">
            {copy.title}
          </AppText>
          <AppText tone="muted" style={styles.subtitle}>
            {copy.subtitle}
          </AppText>
        </View>
        {tree && (
          <Card style={[styles.summary, isDesktop && styles.summaryDesktop]}>
            <View style={styles.summaryTop}>
              <View style={styles.summaryPoints}>
                <AppText variant="h2">{tree.points_available}</AppText>
                <AppText variant="h3">{copy.pointsLabel}</AppText>
              </View>
              <View style={styles.rankBadge}>
                <AppText variant="tiny" tone="primary">
                  {copy.rankBadge}
                </AppText>
              </View>
            </View>
            <AppText variant="small" tone="muted">
              {copy.effectsNote}
            </AppText>
            <AppText variant="tiny" tone="muted">
              {tree.points_earned} {copy.earnedLabel}
            </AppText>
          </Card>
        )}
      </View>

      {!tree && loading && (
        <Card style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
          <AppText accessibilityLiveRegion="polite" tone="muted">
            {copy.loading}
          </AppText>
        </Card>
      )}

      {error && (
        <Card style={styles.errorCard}>
          <InlineNotice tone="danger" body={copy.error} />
          <Button label={copy.retry} onPress={onRetry} />
        </Card>
      )}

      {notice && (
        <InlineNotice tone={notice === 'failed' ? 'warning' : 'info'} body={copy[notice]} />
      )}

      {tree && (
        <>
          <View style={styles.board}>
            {skillPaths.map((path, index) => {
              const accent = accents[path];
              const unlocked = countUnlocked(tree.unlocks, path);
              return (
                <Card key={path} padding="md" style={[styles.branch, { flexBasis: branchBasis }]}>
                  <View style={styles.branchHeader}>
                    <View
                      style={[
                        styles.pathIcon,
                        { backgroundColor: accent.bg, borderColor: accent.border },
                      ]}
                    >
                      <Icon name={pathIcons[path]} size={20} color={accent.fg} strokeWidth={2} />
                    </View>
                    <AppText accessibilityRole="header" variant="h3" style={styles.branchName}>
                      {copy.names[index]}
                    </AppText>
                    <View
                      style={[
                        styles.countChip,
                        { backgroundColor: accent.bg, borderColor: accent.border },
                      ]}
                    >
                      <AppText variant="tiny" style={{ color: accent.fg }}>
                        {unlocked}/5
                      </AppText>
                    </View>
                  </View>
                  <View style={styles.progressRow}>
                    {skillCosts.map((_, segment) => (
                      <View
                        key={segment}
                        style={[
                          styles.progressSegment,
                          { backgroundColor: segment < unlocked ? accent.fg : colors.border },
                        ]}
                      />
                    ))}
                  </View>
                  <View style={styles.nodeGrid}>
                    {skillCosts.map((cost, nodeIndex) => {
                      const node = nodeIndex + 1;
                      const status = getNodeStatus({
                        path,
                        node,
                        unlocks: tree.unlocks,
                        cost,
                        pointsAvailable: tree.points_available,
                      });
                      return (
                        <NodeTile
                          key={node}
                          path={path}
                          index={index}
                          node={node}
                          status={status}
                          basis={node === 5 ? '100%' : nodeBasis}
                          disabled={lockedByAction}
                          copy={copy}
                          onUnlock={onUnlock}
                        />
                      );
                    })}
                  </View>
                </Card>
              );
            })}
          </View>

          <Card style={styles.manageCard}>
            <View style={[styles.manageRow, isDesktop && styles.manageRowDesktop]}>
              <View style={styles.manageCopy}>
                <AppText variant="h3">{copy.management}</AppText>
                <View style={styles.proteinRow}>
                  <Icon name="currency-protein-sm" size={14} />
                  <AppText variant="small" tone="muted">
                    {tree.protein_balance} Protein
                  </AppText>
                </View>
                {confirm && <AppText variant="small">{copy.confirm}</AppText>}
              </View>
              <View style={styles.manageActions}>
                {confirm && (
                  <Button
                    label={copy.cancel}
                    variant="secondary"
                    size="sm"
                    disabled={busy}
                    onPress={onCancelReset}
                  />
                )}
                <Button
                  label={copy.reset}
                  variant="secondary"
                  size="sm"
                  disabled={
                    busy || error || tree.protein_balance < 500 || tree.unlocks.length === 0
                  }
                  onPress={onReset}
                />
              </View>
            </View>
            <View style={styles.relatedRow}>
              <AppText variant="tiny" tone="muted">
                {copy.related}
              </AppText>
              <Button
                label={rankLabel}
                variant="ghost"
                size="sm"
                icon={<Icon name="rank-unranked" size={16} />}
                onPress={onRank}
              />
              <Button
                label={storeLabel}
                variant="ghost"
                size="sm"
                icon={<Icon name="store" size={16} color={colors.textMuted} strokeWidth={2} />}
                onPress={onStore}
              />
            </View>
          </Card>
        </>
      )}
    </View>
  );
}

function NodeTile({
  path,
  index,
  node,
  status,
  basis,
  disabled,
  copy,
  onUnlock,
}: {
  path: SkillPath;
  index: number;
  node: number;
  status: SkillNodeStatus;
  basis: string;
  disabled: boolean;
  copy: SkillTreeCopy;
  onUnlock: (path: SkillPath, node: number) => void;
}) {
  const [focused, setFocused] = useState(false);
  const accent = accents[path];
  const active = status === 'active';
  const actionable = status === 'available' && !disabled;
  const cost = formatCost(skillCosts[node - 1], copy.pointOne, copy.point);
  const title =
    node === 5
      ? `Frame ${copy.frames[index]}`
      : node === 3
        ? copy.specialTitles[index]
        : node === 4
          ? 'EXP +10%'
          : 'EXP +5%';
  const detail =
    node === 5
      ? `${skillTitles[index]} · ${copy.cosmetic}`
      : node === 3
        ? copy.special[index]
        : copy.exp[index];
  const state = active
    ? copy.owned
    : status === 'available'
      ? copy.ready
      : status === 'locked'
        ? copy.locked
        : copy.short;
  const stateColor = active ? accent.fg : status === 'available' ? accent.fg : colors.textMuted;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        actionable
          ? `${copy.open} ${copy.names[index]} ${node}: ${title}, ${cost}`
          : `${copy.names[index]} ${node}: ${title}, ${state}`
      }
      accessibilityState={{ disabled: !actionable, selected: active }}
      disabled={!actionable}
      onPress={() => onUnlock(path, node)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.node,
        {
          flexBasis: basis,
          backgroundColor: active ? accent.bg : colors.surfaceRaised,
          borderColor: active ? accent.border : colors.border,
        },
        actionable && pressed ? styles.nodePressed : null,
        focused && actionable ? focusRing : null,
      ]}
    >
      <View style={styles.nodeTop}>
        <Icon
          name={node === 5 ? (active ? 'star' : 'lock') : 'zap'}
          size={16}
          color={status === 'locked' || status === 'short' ? colors.textMuted : accent.fg}
          strokeWidth={2}
        />
        <AppText variant="smallStrong" style={styles.nodeTitle} numberOfLines={2}>
          {title}
        </AppText>
        <AppText
          variant="tiny"
          style={[styles.cost, { color: actionable ? accent.fg : colors.textMuted }]}
        >
          {cost}
        </AppText>
      </View>
      <View style={styles.nodeBottom}>
        <AppText
          variant="tiny"
          style={[styles.nodeDetail, { color: stateColor }]}
          numberOfLines={2}
        >
          {detail} · {state}
        </AppText>
        {active ? (
          <Icon name="check" size={14} color={accent.fg} strokeWidth={2.2} />
        ) : status === 'locked' || status === 'short' ? (
          <Icon name="lock" size={14} color={colors.textMuted} strokeWidth={2} />
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: spacing.lg,
  },
  heroBand: {
    gap: spacing.md,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xl,
  },
  hero: {
    flex: 1.2,
    gap: spacing.xs,
  },
  subtitle: {
    maxWidth: 560,
  },
  summary: {
    gap: spacing.sm,
  },
  summaryDesktop: {
    flex: 0.9,
  },
  summaryTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  summaryPoints: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
    flexShrink: 1,
  },
  rankBadge: {
    borderWidth: 1,
    borderColor: 'rgba(216, 251, 103, 0.28)',
    backgroundColor: colors.limeSurface,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  loading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  errorCard: {
    gap: spacing.sm,
  },
  board: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    alignItems: 'stretch',
  },
  branch: {
    flexGrow: 1,
    gap: spacing.sm,
  },
  branchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pathIcon: {
    width: 42,
    height: 42,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  branchName: {
    flex: 1,
  },
  countChip: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
  },
  progressRow: {
    flexDirection: 'row',
    gap: 4,
  },
  progressSegment: {
    flex: 1,
    height: 3,
    borderRadius: radii.pill,
  },
  nodeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  node: {
    flexGrow: 1,
    minHeight: 78,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.sm,
    gap: 4,
    justifyContent: 'space-between',
  },
  nodePressed: {
    backgroundColor: colors.border,
  },
  nodeTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  nodeTitle: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  cost: {
    fontSize: 11,
    lineHeight: 15,
  },
  nodeBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  nodeDetail: {
    flex: 1,
    fontSize: 11,
    lineHeight: 15,
  },
  manageCard: {
    gap: spacing.sm,
  },
  manageRow: {
    gap: spacing.md,
  },
  manageRowDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  manageCopy: {
    flex: 1,
    gap: 4,
  },
  proteinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  manageActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  relatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
});
