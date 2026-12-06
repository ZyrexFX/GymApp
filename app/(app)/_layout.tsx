import { Slot } from 'expo-router';

import { AppShell } from '@/shared/nav/AppShell';

export default function AppLayout() {
  return (
    <AppShell>
      <Slot />
    </AppShell>
  );
}
