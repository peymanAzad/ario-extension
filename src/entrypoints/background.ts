import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { createBackgroundHandler } from '@/shared/browser/background';
import { createCapture } from '@/shared/browser/capture';
import { watchToolbarConfirmationClose } from '@/shared/browser/confirmation-popup';
import { createConfirmations } from '@/shared/browser/confirmations';
import { watchDownloadActivity } from '@/shared/browser/download-activity';
import { createDownloadFeedback } from '@/shared/browser/download-feedback';
import { createMedia } from '@/shared/browser/media';

export default defineBackground(() => {
  const confirmations = createConfirmations();
  const feedback = createDownloadFeedback();
  const refreshActivity = watchDownloadActivity(feedback.setActive);
  const capture = createCapture((automatic) => {
    if (automatic) feedback.show();
    refreshActivity();
  });
  const media = createMedia(confirmations.openMedia);
  const onMessage = createBackgroundHandler(confirmations, capture, media);
  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const reply = onMessage(message, sender);
    if (!reply) return false;

    void reply.then(sendResponse);
    return true;
  });
  confirmations.register();
  capture.register();
  watchToolbarConfirmationClose(async (id, sender) => {
    await Promise.all([
      capture.closeToolbar(id, sender),
      confirmations.closeToolbar(id, sender),
    ]);
  });
  media.register();
});
