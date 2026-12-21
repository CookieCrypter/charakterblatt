import OBR from '@owlbear-rodeo/sdk';
import { CONFIG } from './config';
import { playDice } from './dice-animation';
import { decodeLogEntry } from './validate';

const params = new URLSearchParams(location.search);
const raw = params.get('roll');
const modalId = params.get('modal');
if (raw) {
  try {
    const entry = decodeLogEntry(JSON.parse(raw));
    if (entry) playDice(entry, () => {
      if (OBR.isAvailable && OBR.isReady && modalId?.startsWith(`${CONFIG.namespace}/dice/`)) void OBR.modal.close(modalId).catch(() => {});
    });
  } catch { /* Invalid animation payload: leave the modal transparent. */ }
}
