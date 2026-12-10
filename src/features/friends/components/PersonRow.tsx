import { StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';

import { useI18n } from '@/shared/i18n/I18nProvider';
import { spacing } from '@/shared/theme/tokens';
import { AppText } from '@/shared/ui/AppText';
import { Avatar } from '@/shared/ui/Avatar';
import { Badge } from '@/shared/ui/Badge';
import { Card } from '@/shared/ui/Card';
import { useAvatarUrl } from '../hooks/useAvatarUrl';
import type { FriendPerson } from '../types';

export function PersonRow({
  person,
  subtitle,
  badges,
  actions,
}: {
  person: FriendPerson;
  subtitle?: string;
  badges?: ReactNode;
  actions?: ReactNode;
}) {
  const { t } = useI18n();
  const avatarUrl = useAvatarUrl(person.avatarPath);
  const name = person.displayName ?? `@${person.username}`;

  return (
    <Card padding="md" style={styles.row}>
      <View style={styles.identityRow}>
        <Avatar name={name} uri={avatarUrl} size={46} accessibilityLabel={person.username} />
        <View style={styles.identity}>
          <AppText variant="bodyStrong" numberOfLines={1}>
            {name}
          </AppText>
          <AppText variant="tiny" numberOfLines={1}>
            @{person.username}
            {subtitle ? ` · ${subtitle}` : ''}
          </AppText>
        </View>
        {person.level !== null ? (
          <Badge label={t('social.friends.level', { level: person.level })} tone="primary" />
        ) : null}
      </View>

      {badges ? <View style={styles.badges}>{badges}</View> : null}

      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.sm,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  identity: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
    paddingTop: 2,
  },
});
