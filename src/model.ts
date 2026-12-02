import { useEffect, useState } from 'react';
import { initHDSModel, logger } from 'hds-lib';

export type ModelState = 'loading' | 'ready' | 'failed';

let loading: Promise<unknown> | null = null;

/** The HDS model, loaded once (the chart review draws item labels and notations from it). */
export function useHdsModel (): ModelState {
  const [state, setState] = useState<ModelState>('loading');
  useEffect(() => {
    let live = true;
    loading ??= initHDSModel();
    loading.then(
      () => { if (live) setState('ready'); },
      (e) => { loading = null; logger.warn(e); if (live) setState('failed'); }
    );
    return () => { live = false; };
  }, []);
  return state;
}
