import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { focusableSelector, nextFocusIndex } from '../lib/dialogFocus';

type Options = {
  visible: boolean;
  viewKey: string;
  openerId: string | null;
  contentId: string;
  onEscape: () => void;
};

function isElementVisible(element: HTMLElement): boolean {
  if (element.hasAttribute('disabled')) return false;
  const style = window.getComputedStyle(element);
  return style.visibility !== 'hidden' && style.display !== 'none';
}

function dialogRoot(content: HTMLElement | null): HTMLElement | null {
  if (!content) return null;
  return content.closest('[aria-modal="true"]') ?? content.closest('[role="dialog"]') ?? content;
}

function focusables(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return Array.from(root.querySelectorAll<HTMLElement>(focusableSelector)).filter(isElementVisible);
}

/**
 * Perilaku fokus untuk dialog profil di web tanpa mengubah kontrak Dialog.
 * Menyimpan pembuka, memfokuskan isi dialog, memutar Tab, menangani Escape,
 * dan mengembalikan fokus ke pembuka saat dialog ditutup.
 */
export function useDialogFocus({ visible, viewKey, openerId, contentId, onEscape }: Options) {
  const onEscapeRef = useRef(onEscape);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    onEscapeRef.current = onEscape;
  }, [onEscape]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;

    openerRef.current =
      (document.activeElement as HTMLElement | null) ??
      (openerId ? document.getElementById(openerId) : null);

    function focusFirst() {
      const content = document.getElementById(contentId);
      const root = dialogRoot(content);
      const insideContent = focusables(content);
      const target = insideContent[0] ?? focusables(root)[0];
      target?.focus();
    }

    const timer = window.setTimeout(focusFirst, 0);

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onEscapeRef.current();
        return;
      }

      if (event.key !== 'Tab') return;

      const content = document.getElementById(contentId);
      const nodes = focusables(dialogRoot(content));
      if (nodes.length === 0) return;

      const current = nodes.indexOf(document.activeElement as HTMLElement);
      const next = nextFocusIndex(current, nodes.length, event.shiftKey);
      if (next < 0) return;
      event.preventDefault();
      nodes[next]?.focus();
    }

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown, true);
      const opener = (openerId ? document.getElementById(openerId) : null) ?? openerRef.current;
      opener?.focus?.();
    };
  }, [visible, openerId, contentId]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const timer = window.setTimeout(() => {
      const content = document.getElementById(contentId);
      const target = focusables(content)[0] ?? focusables(dialogRoot(content))[0];
      target?.focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [visible, viewKey, contentId]);
}
