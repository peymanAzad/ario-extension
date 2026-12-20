import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import { Popup } from '@/features/downloads/popup';
import {
  connectConfirmation,
  isConfirmationDraftKey,
  listToolbarConfirmations,
} from '@/shared/browser/confirmation-popup';

export function Toolbar() {
  const [confirmation, setConfirmation] = useState<{
    hash: string;
    onClose: () => void;
    onStarted: () => void;
  }>();

  useEffect(() => {
    let active = true;
    let showing = false;
    let revision = 0;
    const dismissed = new Set<string>();
    const windowId = Promise.all([
      browser.tabs.getCurrent(),
      browser.windows.getCurrent(),
    ]).then(([tab, window]) => (tab ? undefined : window.id));

    async function showNext() {
      const request = ++revision;
      const id = await windowId;
      if (!active || showing || id === undefined) return;
      const waiting = await listToolbarConfirmations(id);
      if (!active || showing || request !== revision) return;
      const next = waiting.find((candidate) => !dismissed.has(candidate));
      if (!next) return;
      const port = connectConfirmation(next);
      showing = true;
      const dismiss = () => {
        for (const id of waiting) dismissed.add(id);
        showing = false;
        setConfirmation(undefined);
        port.disconnect();
      };
      setConfirmation({
        hash: `#${next}`,
        onClose: dismiss,
        onStarted: dismiss,
      });
    }

    const refresh = () => void showNext().catch(() => undefined);
    function onStorageChange(changes: Record<string, unknown>, area: string) {
      if (
        area === 'session' &&
        Object.keys(changes).some(isConfirmationDraftKey)
      )
        refresh();
    }

    browser.storage.onChanged.addListener(onStorageChange);
    refresh();
    return () => {
      active = false;
      browser.storage.onChanged.removeListener(onStorageChange);
    };
  }, []);

  return <Popup confirmation={confirmation} />;
}
