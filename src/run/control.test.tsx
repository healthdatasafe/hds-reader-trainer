import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import { memoryRunStore } from '@/runs/runStore';
import { fixtureRecording } from './fixtures';

/** The HDS model, faked: the items the synthetic recordings read (no network in tests). */
vi.mock('hds-lib', async (importOriginal) => {
  const real: any = await importOriginal();
  const ITEMS: Record<string, any> = {
    'body-vulva-mucus-inspect': { key: 'body-vulva-mucus-inspect', data: { type: 'convertible', label: { en: 'Cervical fluid' }, streamId: 'body-vulva-mucus-inspect', eventType: 'vulva-mucus-inspect/9d-vector' } },
    'body-vulva-bleeding': { key: 'body-vulva-bleeding', data: { type: 'number', label: { en: 'Bleeding' }, streamId: 'body-vulva-bleeding', eventType: 'ratio/proportion' } },
    'fertility-cycles-peak-day': { key: 'fertility-cycles-peak-day', data: { type: 'checkbox', label: { en: 'Peak day' }, streamId: 'fertility-cycles-peak-day', eventType: 'activity/plain' } }
  };
  const model = { isLoaded: true, itemsDefs: { forKey: (k: string) => ITEMS[k] ?? null } };
  return { ...real, initHDSModel: async () => model, getHDSModel: () => model };
});

const KEY = 'test-app-key-not-a-real-one';
const blobs: Blob[] = [];
const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL, click: HTMLAnchorElement.prototype.click, fetch: globalThis.fetch };

beforeEach(() => {
  blobs.length = 0;
  URL.createObjectURL = vi.fn((b: Blob | MediaSource) => { if (b instanceof Blob) blobs.push(b); return `blob:${blobs.length}`; });
  URL.revokeObjectURL = vi.fn();
  HTMLAnchorElement.prototype.click = vi.fn();
});
afterEach(() => {
  URL.createObjectURL = original.create;
  URL.revokeObjectURL = original.revoke;
  HTMLAnchorElement.prototype.click = original.click;
  globalThis.fetch = original.fetch;
});

const settings = (mode: 'live' | 'replay', endpoint = 'https://reader.example') =>
  window.localStorage.setItem('hds-reader-trainer.settings', JSON.stringify({ endpoint, language: 'en', mode }));

const downloaded = async (): Promise<{ name: string; text: string }> => {
  const a = vi.mocked(HTMLAnchorElement.prototype.click).mock.contexts.at(-1) as HTMLAnchorElement;
  return { name: a.download, text: await blobs.at(-1)!.text() };
};

async function startReplay () {
  settings('replay');
  render(<App hostname='reader-trainer.backloop.dev' store={memoryRunStore()} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Start the read' }));
  await waitFor(() => expect(screen.getByTestId('run-phase')).toHaveAttribute('data-phase', 'done'));
}

async function answerRowDay () {
  fireEvent.change(screen.getByLabelText('Row 1 day:'), { target: { value: '2026-01-05' } });
  fireEvent.click(screen.getByRole('button', { name: 'OK' }));
  await waitFor(() => expect(screen.getByTestId('run-phase')).toHaveTextContent('Status: read.'));
}

describe('replay of a bundled synthetic recording', () => {
  it('reads the draft and draws it in ChartReview, with its boxes', async () => {
    await startReplay();
    expect(screen.getByTestId('run-phase')).toHaveTextContent('Status: awaiting-answers.');
    const chart = await screen.findByTestId('chart-review');
    // the row's four boxes: three read (10KL X2, M, P), one not read
    const cells = chart.querySelectorAll('td[data-draft]');
    expect(cells).toHaveLength(4);
    expect([...cells].map((c) => c.getAttribute('data-draft'))).toEqual(['draft', 'draft', 'draft', 'unread']);
    expect(cells[0]).toHaveTextContent('Day 1: draft 10KL X2');
    expect(chart).toHaveTextContent('Row 1 · first day not answered');
    expect(screen.getByText('Engine 0.54.1, KB 1.4.0')).toBeInTheDocument();
  });

  it('sends a row-day answer to the replayed session, which dates the row', async () => {
    await startReplay();
    await answerRowDay();
    // the session's new draft: values dated, the row answered (no question left open)
    expect(screen.queryByLabelText('Row 1 day:')).toBeNull();
    expect(screen.getAllByText(/January 5, 2026/).length).toBeGreaterThan(0);
    // dated, the boxes read are clickable on the picture, and a click selects the day in the chart
    const onPicture = screen.getAllByRole('button', { name: /^Row 1, box \d/ });
    expect(onPicture.length).toBeGreaterThanOrEqual(3);
    fireEvent.click(screen.getByRole('button', { name: /^Row 1, box 2/ }));
    await waitFor(() => expect(screen.getByRole('button', { name: /^Row 1, box 2/ })).toHaveAttribute('aria-current', 'true'));
  });

  it('exports the corrections as codes only: no date text, no free text', async () => {
    await startReplay();
    await answerRowDay();
    fireEvent.click(screen.getAllByRole('button', { name: /^Row 1, box 1/ })[0]);
    const work = screen.getByRole('region', { name: /tasks|work/i });
    const confirm = await within(work).findAllByRole('button', { name: /confirm/i });
    fireEvent.click(confirm[0]);
    await waitFor(() => expect(screen.getByText(/Decisions kept here: [1-9]/)).toBeInTheDocument());

    fireEvent.click(screen.getByRole('button', { name: 'Export the corrections' }));
    await waitFor(() => expect(blobs.length).toBe(1));
    const { name, text } = await downloaded();
    const recordedHash = fixtureRecording('chart-row-date').entries[1].document!.sha256;
    expect(name).toBe(`creighton-corrections-${recordedHash.slice(0, 8)}.json`);
    const out = JSON.parse(text);
    expect(out).toMatchObject({ format: 'hds-reader-corrections/1', chartIdHash: recordedHash, engineVersion: '0.54.1', kbVersion: '1.4.0' });
    expect(out.boxes.some((b: any) => b.outcome === 'as-proposed')).toBe(true);
    expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    expect(text).not.toMatch(/"(why|note|label|printed|bbox|anchor|time|date|comment)"/);
    for (const b of out.boxes) for (const v of Object.values(b)) if (typeof v === 'string') expect(v).toMatch(/^[A-Za-z0-9 ?-]*$/);
  });

  it('shows busy as its own state, then the document\'s error on retry', async () => {
    settings('replay');
    render(<App hostname='reader-trainer.backloop.dev' store={memoryRunStore()} />);
    fireEvent.change(screen.getByLabelText('Bundled synthetic recording'), { target: { value: 'chart-busy-error' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Start the read' }));
    await waitFor(() => expect(screen.getByTestId('run-phase')).toHaveAttribute('data-phase', 'busy'));
    expect(screen.getByTestId('run-phase')).toHaveTextContent('The Reader is busy');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByTestId('run-phase')).toHaveTextContent('Error: reading-failed.'));
  });
});

describe('live: the recording', () => {
  it('downloads as JSON with neither the key nor the document\'s bytes', async () => {
    const draft = (fixtureRecording('chart-row-date').entries[4].responseJson as any);
    const seen: Array<{ url: string; auth: string | null }> = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      seen.push({ url, auth: new Headers(init?.headers).get('authorization') });
      const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
      if (url.endsWith('/status')) return json(404, {});
      if (method === 'POST' && url.endsWith('/sessions')) return json(201, { session: 's1', status: 'opened', results: { session: 's1' }, cost: [] });
      if (method === 'POST' && url.endsWith('/documents')) return json(200, { session: 's1', status: 'prepared', results: { documents: [{ documentId: 'd1', readable: true }] }, cost: [] });
      if (method === 'POST' && url.endsWith('/read')) return json(200, draft);
      if (method === 'DELETE') return json(200, { session: 's1', status: 'closed', results: { records: 0 }, cost: [] });
      return json(404, {});
    }) as typeof fetch;

    settings('live');
    render(<App hostname='reader-trainer.backloop.dev' store={memoryRunStore()} />);
    fireEvent.change(screen.getByLabelText('App key'), { target: { value: KEY } });
    const bytes = new TextEncoder().encode('SYNTHETIC-CHART-BYTES-FOR-A-TEST');
    fireEvent.change(screen.getByLabelText('Choose a file (PNG, JPEG or PDF)'), { target: { files: [new File([bytes], 'chart-01.png', { type: 'image/png' })] } });
    fireEvent.click(await screen.findByRole('button', { name: 'Start the read' }));
    await waitFor(() => expect(screen.getByTestId('run-phase')).toHaveTextContent('Status: awaiting-answers.'));
    // the key went to the Reader, in the header only
    expect(seen.some((s) => s.auth?.includes(KEY))).toBe(true);
    expect(seen.every((s) => !s.url.includes(KEY))).toBe(true);

    const before = blobs.length;
    fireEvent.click(screen.getByRole('button', { name: 'Download the recording' }));
    await waitFor(() => expect(blobs.length).toBe(before + 1));
    const { name, text } = await downloaded();
    expect(name).toMatch(/^reader-recording-[0-9a-f]{8}\.json$/);
    expect(text).not.toContain(KEY);
    expect(text.toLowerCase()).not.toContain('authorization');
    expect(text).not.toContain('SYNTHETIC-CHART-BYTES');
    const rec = JSON.parse(text);
    expect(rec.format).toBe('hds-reader-recording/1');
    expect(rec.entries.map((e: any) => `${e.method} ${e.path}`)).toEqual(['POST /sessions', 'POST /sessions/:session/documents', 'POST /sessions/:session/documents/:document/read']);
    expect(rec.entries[1].document).toMatchObject({ mediaType: 'image/png', size: bytes.byteLength });
    // `training` is never sent
    expect(JSON.stringify(rec.entries[0].requestJson)).not.toContain('training');

    // the score against the practice truth, by the document's name
    expect(screen.getByTestId('score-counts')).toHaveTextContent(/Read: \d+ right/);
    await act(async () => {});
  });
});
