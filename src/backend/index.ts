import OBR from '@owlbear-rodeo/sdk';
import type { Backend } from './types';
import { createObrBackend } from './obr';
import { createLocalBackend } from './local';

export * from './types';

/** Echter Owlbear-Zugang, wenn die Seite in Owlbear eingebettet ist, sonst Testmodus. */
export function createBackend(): Backend {
  return OBR.isAvailable ? createObrBackend() : createLocalBackend();
}
