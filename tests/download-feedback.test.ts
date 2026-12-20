import { fakeBrowser } from '@webext-core/fake-browser';
import { expect, it, vi } from 'vitest';
import { createDownloadFeedback } from '@/shared/browser/download-feedback';

it('restarts the arrow pulse for each receipt and resumes the active glow', async () => {
  vi.useFakeTimers();
  try {
    const icon = vi.spyOn(fakeBrowser.action, 'setIcon').mockResolvedValue();
    const title = vi.spyOn(fakeBrowser.action, 'setTitle').mockResolvedValue();
    const badge = vi
      .spyOn(fakeBrowser.action, 'setBadgeText')
      .mockResolvedValue();
    const feedback = createDownloadFeedback();
    const frame = (name: string) => ({
      path: {
        16: `icon/toolbar-${name}-16.png`,
        32: `icon/toolbar-${name}-32.png`,
      },
    });

    feedback.setActive(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(icon).toHaveBeenLastCalledWith(frame('glow-low'));
    await vi.advanceTimersByTimeAsync(180);
    expect(icon).toHaveBeenLastCalledWith(frame('active'));

    feedback.show();
    await vi.advanceTimersByTimeAsync(145);
    expect(icon).toHaveBeenLastCalledWith(frame('received-peak'));

    feedback.show();
    await vi.advanceTimersByTimeAsync(0);
    expect(icon).toHaveBeenLastCalledWith(frame('active'));
    await vi.advanceTimersByTimeAsync(55);
    expect(icon).toHaveBeenLastCalledWith(frame('received-rise'));

    await vi.advanceTimersByTimeAsync(405);
    expect(icon).toHaveBeenLastCalledWith(frame('active'));
    expect(title).toHaveBeenLastCalledWith({ title: 'Ario — Download added' });

    await vi.advanceTimersByTimeAsync(1340);
    expect(title).toHaveBeenLastCalledWith({ title: 'Ario — Downloading' });

    feedback.setActive(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(icon).toHaveBeenLastCalledWith(frame('glow-mid'));
    await vi.advanceTimersByTimeAsync(180);
    expect(icon).toHaveBeenLastCalledWith({
      path: { 16: 'icon/16.png', 32: 'icon/32.png' },
    });
    expect(title).toHaveBeenLastCalledWith({ title: 'Ario' });
    expect(badge).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});
