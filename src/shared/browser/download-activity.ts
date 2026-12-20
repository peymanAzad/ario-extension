import { browser } from 'wxt/browser';
import { requestDaemon } from '@/shared/api/transport';
import { readSettings, watchSettings } from '@/shared/storage/settings';
import { healthSchema } from '@/shared/types/daemon';

const alarmName = 'ario-download-activity';
const activeInterval = 5000;

export function watchDownloadActivity(setActive: (active: boolean) => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let check = Promise.resolve();

  function refresh() {
    check = check
      .then(async () => {
        clearTimeout(timer);
        const { capture, connection } = await readSettings();
        if (!capture.enabled) {
          setActive(false);
          await browser.alarms.clear(alarmName);
          return;
        }

        if (!(await browser.alarms.get(alarmName)))
          await browser.alarms.create(alarmName, { periodInMinutes: 0.5 });

        const health = await requestDaemon(
          connection.origin,
          '/health',
          healthSchema,
        );
        const active = health.aria2_reachable && health.active_downloads > 0;
        setActive(active);
        if (active) timer = setTimeout(refresh, activeInterval);
      })
      .catch(() => setActive(false));
  }

  browser.alarms.onAlarm.addListener(({ name }) => {
    if (name === alarmName) refresh();
  });
  browser.runtime.onStartup.addListener(refresh);
  watchSettings(refresh);
  refresh();
  return refresh;
}
