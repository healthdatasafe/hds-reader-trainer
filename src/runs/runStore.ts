import { isRecording, type Recording, type ValueDecision } from 'hds-reader-ui/session';
import type { ChartScore } from '@/score';

/**
 * Saved runs, kept in this browser (IndexedDB; in memory where there is none). A run is its recording (never the key,
 * never the document's bytes), the operator's decisions and its score. A run of a picked document (not a bundled
 * fixture) stays local: exported only to the operator's disk, never committed.
 */

export interface SavedRun {
  id: string;
  savedAt: number;
  label: string;
  /** `fixture`: a bundled synthetic recording; `local`: a document picked from the disk */
  source: 'fixture' | 'local';
  mode: 'live' | 'replay';
  recording: Recording | null;
  decisions: ValueDecision[];
  score: ChartScore | null;
  chartIdHash: string | null;
  engineVersion: string | null;
  kbVersion: string | null;
}

export interface RunStore {
  list: () => Promise<SavedRun[]>;
  put: (run: SavedRun) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

export const RUNS_FILE_FORMAT = 'hds-reader-trainer-runs/1';
const DB = 'hds-reader-trainer';
const STORE = 'runs';

const byDate = (a: SavedRun, b: SavedRun) => b.savedAt - a.savedAt;

export function memoryRunStore (): RunStore {
  const runs = new Map<string, SavedRun>();
  return {
    list: async () => [...runs.values()].map((r) => structuredClone(r)).sort(byDate),
    put: async (run) => { runs.set(run.id, structuredClone(run)); },
    remove: async (id) => { runs.delete(id); }
  };
}

function request<T> (r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function indexedDbRunStore (idb: IDBFactory): RunStore {
  let opened: Promise<IDBDatabase> | null = null;
  const db = (): Promise<IDBDatabase> => {
    opened ??= new Promise((resolve, reject) => {
      const r = idb.open(DB, 1);
      r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: 'id' }); };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    return opened;
  };
  const tx = async (mode: IDBTransactionMode) => (await db()).transaction(STORE, mode).objectStore(STORE);
  return {
    list: async () => ((await request((await tx('readonly')).getAll())) as SavedRun[]).sort(byDate),
    put: async (run) => { await request((await tx('readwrite')).put(run)); },
    remove: async (id) => { await request((await tx('readwrite')).delete(id)); }
  };
}

/** The browser's store, or one in memory (no IndexedDB: a test, a private window that refuses it). */
export function openRunStore (): RunStore {
  try {
    if (typeof indexedDB !== 'undefined' && indexedDB != null) return indexedDbRunStore(indexedDB);
  } catch { /* refused: in memory */ }
  return memoryRunStore();
}

export function newRunId (): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `run-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** Runs as one JSON file. */
export function exportRuns (runs: readonly SavedRun[]): { format: typeof RUNS_FILE_FORMAT; runs: SavedRun[] } {
  return { format: RUNS_FILE_FORMAT, runs: runs.map((r) => structuredClone(r)) };
}

/** The runs of an exported file; throws when it is not one. Each run gets a new id (no overwrite). */
export function importRuns (json: unknown): SavedRun[] {
  const f = json as { format?: unknown; runs?: unknown } | null;
  if (f == null || f.format !== RUNS_FILE_FORMAT || !Array.isArray(f.runs)) throw new Error(`not a ${RUNS_FILE_FORMAT} file`);
  return f.runs.map((r: any) => {
    if (r == null || typeof r !== 'object' || (r.recording != null && !isRecording(r.recording))) throw new Error('a run in the file is not readable');
    return {
      id: newRunId(),
      savedAt: typeof r.savedAt === 'number' ? r.savedAt : Date.now(),
      label: typeof r.label === 'string' ? r.label : 'run',
      source: r.source === 'fixture' ? 'fixture' : 'local',
      mode: r.mode === 'live' ? 'live' : 'replay',
      recording: r.recording ?? null,
      decisions: Array.isArray(r.decisions) ? r.decisions : [],
      score: r.score ?? null,
      chartIdHash: typeof r.chartIdHash === 'string' ? r.chartIdHash : null,
      engineVersion: typeof r.engineVersion === 'string' ? r.engineVersion : null,
      kbVersion: typeof r.kbVersion === 'string' ? r.kbVersion : null
    };
  });
}
