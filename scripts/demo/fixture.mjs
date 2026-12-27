// Playwright serializes this function into the popup before its modules run.
// Only the extension APIs used by the demo are available in this frame.
export function installFixture() {
  if (globalThis.location.pathname !== '/popup.html') return;

  const id = globalThis.crypto.randomUUID();
  const key = 'arioCapture:' + id;
  const listeners = new Set();
  const fileName = 'Alpine-Atlas.zip';
  const mb = 1024 ** 2;
  let pending = false;
  let queueId;
  let elapsed = 0;

  globalThis.capture = () => {
    pending = true;
    for (const listener of listeners) listener({ [key]: {} }, 'session');
  };
  globalThis.setProgress = (seconds) => {
    elapsed = seconds;
  };

  function entry(id, filename, category, queue, size, done, speed = 0) {
    const status = done >= size ? 'Completed' : speed ? 'Active' : 'Paused';
    return {
      download: {
        id,
        filename,
        category,
        status,
        aria2_gid: null,
        url: 'https://atlas.example/files/' + filename,
        queue_id: queue,
        created_at: `2026-10-${10 + id}T12:00:00Z`,
        destination_path: '/Downloads',
        size: size * mb,
        source_type: 'Http',
      },
      completed_length: done * mb,
      download_speed: status === 'Active' ? speed * mb : 0,
      eta_seconds:
        status === 'Active' ? Math.ceil((size - done) / speed) : null,
    };
  }

  function downloads() {
    const items = [
      entry(6, 'Northern Lights.mp4', 'Video', 1, 720, 432 + elapsed * 4, 4),
      entry(5, 'Forest ambience.flac', 'Music', 2, 80, 28),
      entry(4, 'Field guide.pdf', 'Document', 1, 12, 12),
      entry(3, 'Topo maps.zip', 'Archive', 2, 84, 84),
      entry(2, 'Studio tools.dmg', 'Program', 1, 125, 125),
      entry(1, 'Climbing notes.pdf', 'Document', 1, 4, 4),
    ];
    if (queueId)
      items.unshift(entry(7, fileName, 'Archive', queueId, 48, elapsed * 8, 8));
    return items;
  }

  function answer({ operation, options }) {
    switch (operation) {
      case 'daemon.health': {
        const active = downloads().filter((item) => item.download_speed);
        return {
          server: 'ok',
          aria2_reachable: true,
          open_download_file: true,
          open_download_folder: true,
          proxy_reachable: true,
          proxy_data: true,
          download_speed: active.reduce(
            (sum, item) => sum + item.download_speed,
            0,
          ),
          active_downloads: active.length,
        };
      }
      case 'daemon.downloads':
        return downloads();
      case 'daemon.queues':
        return ['Main Queue', 'Creative assets'].map((name, position) => ({
          name,
          id: position + 1,
          status: 'Active',
          position,
          settings: {
            max_concurrent_downloads: 3,
            max_retries: 3,
            default_finetune: {},
          },
          scheduler: { enabled: false },
        }));
      case 'daemon.browserCapabilities':
        return {
          protocol_version: 1,
          staged_handoff: true,
          http_session: true,
          daemon_timezone: 'UTC',
        };
      case 'capture.list':
        return [];
      case 'confirmation.get':
        return {
          id,
          origin: 'http://127.0.0.1:47812',
          url: 'https://atlas.example/files/' + fileName,
          sessionHost: null,
          outcome: { state: 'draft' },
          capture: {
            fileName,
            totalBytes: 48 * mb,
            session: false,
            automatic: false,
            options: {
              queue_id: 1,
              finetune_override: null,
              start_immediately: true,
            },
          },
        };
      case 'confirmation.submit':
        if (!pending || !options.start_immediately)
          throw new Error('Expected Start now');
        pending = false;
        queueId = options.queue_id;
        return { state: 'committed', downloadId: 7 };
      case 'daemon.cancel':
        return null;
      default:
        throw new Error('Unhandled demo operation: ' + operation);
    }
  }

  globalThis.browser = {
    runtime: {
      id: 'demo',
      sendMessage: async (message) => ({ ok: true, data: answer(message) }),
      connect: () => ({ disconnect() {} }),
    },
    tabs: { getCurrent: async () => undefined },
    windows: { getCurrent: async () => ({ id: 1 }) },
    storage: {
      local: { get: async () => ({}) },
      session: {
        get: async () =>
          pending ? { [key]: { toolbar: true, windowId: 1 } } : {},
      },
      onChanged: {
        addListener: (listener) => listeners.add(listener),
        removeListener: (listener) => listeners.delete(listener),
      },
    },
  };
}
