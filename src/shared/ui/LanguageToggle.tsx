import { useI18n } from '@/shared/i18n/I18nProvider';
import { SegmentedControl } from './SegmentedControl';

export function LanguageToggle({ size = 'sm' }: { size?: 'sm' | 'md' }) {
  const { locale, setLocale, t } = useI18n();

  return (
    <SegmentedControl
      label={t('language.switch')}
      size={size}
      value={locale}
      onChange={setLocale}
      options={[
        { value: 'id', label: 'ID' },
        { value: 'en', label: 'EN' },
      ]}
    />
  );
}
