import { browser, type Browser } from 'wxt/browser';
import { z } from 'zod';
import { confirmationIdSchema } from '@/shared/types/confirmation';

export const confirmationStoragePrefix = 'arioConfirmation:';
export const captureStoragePrefix = 'arioCapture:';
const legacyPage = '/confirmation.html';
const portPrefix = 'ario-confirmation:';
const toolbarDraftSchema = z.object({
  toolbar: z.literal(true),
  windowId: z.int().nonnegative(),
  queuedAt: z.number().optional(),
});

export type ConfirmationOwner = { windowId: number; toolbar?: true };

export function isConfirmationDraftKey(key: string) {
  return (
    key.startsWith(confirmationStoragePrefix) ||
    key.startsWith(captureStoragePrefix)
  );
}

export async function listToolbarConfirmations(windowId?: number) {
  const entries = await browser.storage.session.get(null);
  return Object.entries(entries)
    .flatMap(([key, stored]) => {
      if (!isConfirmationDraftKey(key)) return [];
      const draft = toolbarDraftSchema.safeParse(stored).data;
      if (!draft) return [];
      if (windowId !== undefined && draft.windowId !== windowId) return [];
      const id = confirmationIdSchema.safeParse(key.split(':')[1]).data;
      return id ? [{ id, queuedAt: draft.queuedAt ?? 0 }] : [];
    })
    .sort((first, second) => first.queuedAt - second.queuedAt)
    .map(({ id }) => id);
}

function isToolbarSender(sender: Browser.runtime.MessageSender) {
  return (
    sender.id === browser.runtime.id &&
    (sender.frameId ?? 0) === 0 &&
    sender.url === browser.runtime.getURL('/popup.html') &&
    sender.tab === undefined
  );
}

export function ownsConfirmation(
  id: string,
  owner: ConfirmationOwner,
  sender: Browser.runtime.MessageSender,
) {
  if (owner.toolbar && isToolbarSender(sender))
    return (
      !('windowId' in sender) ||
      sender.windowId === undefined ||
      sender.windowId === owner.windowId
    );

  // Existing confirmation tabs can finish drafts opened by an older build.
  const url = browser.runtime.getURL(legacyPage);
  return (
    sender.id === browser.runtime.id &&
    (sender.frameId ?? 0) === 0 &&
    (sender.url === url || sender.url === `${url}#${id}`) &&
    (owner.toolbar
      ? sender.tab === undefined
      : sender.tab?.windowId === owner.windowId)
  );
}

export async function confirmationWindow(tabId?: number) {
  if (tabId !== undefined && tabId >= 0) {
    const tab = await browser.tabs.get(tabId).catch(() => undefined);
    if (tab && !tab.incognito) return tab.windowId;
  }
  const focused = await browser.windows
    .getLastFocused({ windowTypes: ['normal'] })
    .catch(() => undefined);
  if (focused && !focused.incognito) return focused.id;
  const windows = await browser.windows.getAll({ windowTypes: ['normal'] });
  return windows.find((window) => !window.incognito)?.id;
}

export async function openToolbarPopup(windowId: number) {
  // A rejected open leaves the draft available from the toolbar icon.
  try {
    await browser.action.openPopup?.({ windowId });
  } catch {
    // Firefox versions that require a user gesture can reject download events.
  }
}

export function connectConfirmation(id: string) {
  return browser.runtime.connect({ name: `${portPrefix}${id}` });
}

export function watchToolbarConfirmationClose(
  close: (id: string, sender: Browser.runtime.MessageSender) => Promise<void>,
) {
  browser.runtime.onConnect.addListener((port) => {
    const { name, sender } = port;
    if (!sender || !isToolbarSender(sender) || !name.startsWith(portPrefix))
      return;
    const id = confirmationIdSchema.safeParse(
      name.slice(portPrefix.length),
    ).data;
    if (!id) return;
    port.onDisconnect.addListener(() => void close(id, sender).catch(() => {}));
  });
}
