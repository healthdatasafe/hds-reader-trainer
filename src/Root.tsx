import { useSyncExternalStore } from 'react';
import { App } from './App';
import { LabelScreen } from '@/label/LabelScreen';

function subscribe (onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

/** The trainer, or the label screen at `#label` */
export function Root () {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return hash === '#label' ? <LabelScreen /> : <App />;
}
