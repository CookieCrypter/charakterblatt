import OBR from '@owlbear-rodeo/sdk';
import { CONFIG } from './config';
import { decodeLogEntry } from './validate';

const channel = `${CONFIG.namespace}/roll`;
let queue = Promise.resolve();

OBR.onReady(() => {
  OBR.broadcast.onMessage(channel, ({ data }) => {
    if (!decodeLogEntry(data)) return;
    // One animation at a time even when several players roll together.
    queue = queue.then(async () => {
      const modalId = `${CONFIG.namespace}/dice/${crypto.randomUUID()}`;
      const url = new URL(`${import.meta.env.BASE_URL}dice.html`,location.origin);
      url.searchParams.set('roll', JSON.stringify(data));
      url.searchParams.set('modal', modalId);
      await OBR.modal.open({ id: modalId, url: url.href, fullScreen: true, hideBackdrop: true, hidePaper: true, disablePointerEvents: true });
      await new Promise<void>(resolve => setTimeout(resolve, 5400));
      await OBR.modal.close(modalId).catch(() => {});
    }).catch(error => console.error('Würfelanimation:', error));
  });
});
