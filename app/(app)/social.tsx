import { useState } from 'react';

import { FeedScreen } from '@/features/feed/components/FeedScreen';
import { FriendsScreen } from '@/features/friends/components/FriendsScreen';
import { useI18n } from '@/shared/i18n/I18nProvider';
import { PageHeader } from '@/shared/ui/PageHeader';
import { Screen } from '@/shared/ui/Screen';
import { SegmentedControl } from '@/shared/ui/SegmentedControl';

type SocialTab = 'feed' | 'friends';

export default function SocialScreen() {
  const { t } = useI18n();
  const [tab, setTab] = useState<SocialTab>('feed');

  return (
    <Screen>
      <PageHeader
        eyebrow={t('social.eyebrow')}
        title={t('social.title')}
        subtitle={t('social.description')}
      />

      <SegmentedControl
        label={t('social.tabs.label')}
        fullWidth
        value={tab}
        onChange={setTab}
        options={[
          { value: 'feed', label: t('social.tabs.feed') },
          { value: 'friends', label: t('social.tabs.friends') },
        ]}
        testID="social-tab"
      />

      {tab === 'feed' ? (
        <FeedScreen embedded allowComposer />
      ) : (
        <FriendsScreen embedded />
      )}
    </Screen>
  );
}
