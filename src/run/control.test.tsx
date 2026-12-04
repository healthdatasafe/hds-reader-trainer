import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '@/App';
import { memoryRunStore } from '@/runs/runStore';
import fs from 'node:fs';
import path from 'node:path';
import { sha256Hex } from 'hds-reader-ui/session';
import { FIXTURE_RECORDINGS, fixturePicture, fixtureRecording } from './fixtures';
import { CARD_CODES } from './questions';
import { QuestionList } from './QuestionList';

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
  fireEvent.change(screen.getByLabelText(/^Row 1( day|, day of box \d+):$/), { target: { value: '2026-01-05' } });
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

  it('shows the run as her chat would, in the chat view tab, with the row day she saved', async () => {
    await startReplay();
    fireEvent.click(screen.getByRole('tab', { name: 'Chat view' }));
    const chat = await screen.findByTestId('chat-view');
    await waitFor(() => expect(chat.querySelector('[data-reader-thread]')).not.toBeNull());
    expect(screen.queryByTestId('chart-review')).toBeNull();
    await answerRowDay();
    await waitFor(() => expect(within(chat).getAllByText(/January 5, 2026/).length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole('tab', { name: 'Digital chart' }));
    expect(await screen.findByTestId('chart-review')).toBeInTheDocument();
  });

  it('sends a row-day answer to the replayed session, which dates the row', async () => {
    await startReplay();
    await answerRowDay();
    // the session's new draft: values dated, the row answered (no question left open)
    expect(screen.queryByLabelText(/^Row 1( day|, day of box \d+):$/)).toBeNull();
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

describe('replay preset: the live synthetic handwritten chart', () => {
  it('replays end to end: cells in the chart, boxes on page 1 of its picture, every question listed', async () => {
    settings('replay');
    render(<App hostname='reader-trainer.backloop.dev' store={memoryRunStore()} />);
    fireEvent.change(screen.getByLabelText('Bundled synthetic recording'), { target: { value: 'live-s-creighton-0003' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Start the read' }));
    await waitFor(() => expect(screen.getByTestId('run-phase')).toHaveAttribute('data-phase', 'done'), { timeout: 10_000 });
    expect(screen.getByTestId('run-phase')).toHaveTextContent('Status: awaiting-answers.');
    expect(screen.getByText('Engine 0.55.1, KB 0.21.0')).toBeInTheDocument();

    // the digital chart has cells
    const chart = await screen.findByTestId('chart-review');
    expect(chart.querySelectorAll('td[data-draft]').length).toBeGreaterThan(0);

    // the preset's picture, with the boxes read on it (PictureSync keeps page 1's only)
    const picture = screen.getAllByRole('img').find((i) => i.getAttribute('src') === fixturePicture('live-s-creighton-0003'));
    expect(picture).toBeDefined();
    expect(screen.getAllByRole('button', { name: /^Row \d+, box \d+/ }).length).toBeGreaterThan(10);

    // the four questions: one identity question as hds-forms-js's card, three rows' days
    const list = screen.getByTestId('questions');
    const items = [...list.querySelectorAll('li[data-question-code]')].map((li) => li.getAttribute('data-question-code'));
    expect(items).toHaveLength(4);
    expect(items.filter((c) => c === 'which-row-date')).toHaveLength(3);
    expect(items).toContain('is-this-yours');
    expect(list.querySelector('[data-question="is-this-yours"]')).not.toBeNull();
    expect(within(list).getAllByRole('button', { name: /mine/i }).length).toBe(2);
    expect(list.querySelector('[data-unsupported]')).toBeNull();
  }, 20_000);

  it('is the read of the picture it is shown on', async () => {
    const rec = fixtureRecording('live-s-creighton-0003');
    const png = fs.readFileSync(path.resolve(__dirname, '../../node_modules/hds-reader-ui/fixtures/reader-charts/s-creighton-0003-handwritten.png'));
    const sent = rec.entries.find((e) => e.document != null)!.document!;
    expect(sent.sha256).toBe(await sha256Hex(Uint8Array.from(png)));
    expect(sent.size).toBe(png.byteLength);
  });
});

describe('bundled recordings', () => {
  it.each(FIXTURE_RECORDINGS)('%s holds no key and no document bytes', (name) => {
    const rec = fixtureRecording(name);
    const text = JSON.stringify(rec);
    expect(text.toLowerCase()).not.toContain('authorization');
    expect(text).not.toMatch(/bearer\s/i);
    expect(text).not.toMatch(/"(appKey|apiKey|accessToken|token|bytes|base64)"\s*:/);
    // no long run of base64 or hex anywhere but a document's SHA-256 (64 hex characters)
    expect(text).not.toMatch(/[A-Za-z0-9+/=]{200,}/);
    for (const e of rec.entries) {
      if (e.document == null) continue;
      expect(Object.keys(e.document).sort()).toEqual(['mediaType', 'sha256', 'size']);
      expect(e.document.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it('every question code a recording asks is shown by the trainer (a card, a row day, or "not supported here yet")', async () => {
    const codes = new Set(FIXTURE_RECORDINGS.flatMap((n) => fixtureRecording(n).entries.flatMap((e) => ((e.responseJson as any)?.results?.questions ?? []).map((q: any) => q.code as string))));
    expect(codes.has('is-this-yours')).toBe(true);
    for (const code of codes) expect(CARD_CODES.has(code)).toBe(true);
  });

  it('a code with no hds-forms-js card is listed as not supported here yet', () => {
    const q = (id: string, code: string) => ({ code, state: 'open', answerable: true, item: { id, content: {} } });
    const conversation = { questions: [q('q1', 'which-new-thing'), q('q2', 'is-this-yours')], proposedValues: [] } as any;
    render(<QuestionList conversation={conversation} contactName='HDS Reader' sourceOf={() => null} onAnswer={null} busy={false} lang='en' />);
    const unknown = screen.getByText('which-new-thing').closest('li')!;
    expect(unknown).toHaveTextContent('Not supported here yet');
    expect(screen.getByText('is-this-yours').closest('li')!.querySelector('[data-question="is-this-yours"]')).not.toBeNull();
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
    fireEvent.change(screen.getByLabelText('Choose a file (PNG, JPEG or PDF)'), { target: { files: [new File([bytes], 'chart-v1-01.jpg', { type: 'image/jpeg' })] } });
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
    expect(rec.entries[1].document).toMatchObject({ mediaType: 'image/jpeg', size: bytes.byteLength });
    // `training` is never sent
    expect(JSON.stringify(rec.entries[0].requestJson)).not.toContain('training');

    // the score against the test charts' truth (the default), by the document's name
    expect(screen.getByTestId('score-counts')).toHaveTextContent(/Read: \d+ exact/);
    await act(async () => {});
  });
});

describe('live: the quota state', () => {
  const LIMITED = { v: 1, state: 'limited', reason: 'daily-limit', what: ['picture'], scope: 'application', asOf: 0, version: 1 };
  const reader = (state: unknown, atOpen?: unknown) => {
    const seen: string[] = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const call = `${init?.method ?? 'GET'} ${String(input)}`;
      seen.push(call);
      const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
      if (call.endsWith('/state')) return state == null ? json(404, { error: { id: 'not-found' } }) : json(200, { quota: state });
      if (call.startsWith('POST') && call.endsWith('/sessions')) return json(201, { session: 's1', status: 'opened', results: { session: 's1' }, cost: [], quota: atOpen });
      if (call.startsWith('DELETE')) return json(200, { session: 's1', status: 'closed', results: { records: 0 }, cost: [] });
      return json(404, {});
    }) as typeof fetch;
    return seen;
  };
  const open = (endpoint: string, file = new File(['SYNTHETIC'], 'chart-01.png', { type: 'image/png' })) => {
    settings('live', endpoint);
    render(<App hostname='reader-trainer.backloop.dev' store={memoryRunStore()} />);
    fireEvent.change(screen.getByLabelText('App key'), { target: { value: KEY } });
    fireEvent.change(screen.getByLabelText('Choose a file (PNG, JPEG or PDF)'), { target: { files: [file] } });
  };
  const DEMO = 'https://demo-reader-s.datasafe.dev';

  it('puts the reason in the place of the button while charts are limited, and shows no number', async () => {
    reader({ ...LIMITED, gauge: { unit: 'calls', period: 'day', used: 117, cap: 118 } });
    open(DEMO);
    expect(await screen.findByText('Today’s reading limit is reached.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start the read' })).toBeNull();
    expect(document.body.textContent).not.toMatch(/117|118/);
  });

  it('always offers a PDF, and everything with an older engine', async () => {
    reader(LIMITED);
    open(DEMO, new File(['%PDF'], 'a.pdf', { type: 'application/pdf' }));
    expect(await screen.findByText('Today’s reading limit is reached.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start the read' })).toBeInTheDocument();
    cleanup();
    const seen = reader(null);
    open(DEMO);
    expect(await screen.findByRole('button', { name: 'Start the read' })).toBeInTheDocument();
    await waitFor(() => expect(seen).toContain(`GET ${DEMO}/state`));
    expect(screen.getByRole('button', { name: 'Start the read' })).toBeInTheDocument();
  });

  it('asks an endpoint typed by hand nothing before a read, then sends no document when the opening says it would wait', async () => {
    const seen = reader(null, LIMITED);
    open('https://reader.example');
    fireEvent.click(await screen.findByRole('button', { name: 'Start the read' }));
    expect(await screen.findByText('Today’s reading limit is reached.')).toBeInTheDocument();
    expect(seen[0]).toBe('POST https://reader.example/sessions');
    expect(seen.some((c) => c.includes('/documents'))).toBe(false);
    expect(seen).toContain('DELETE https://reader.example/sessions/s1');
    expect(screen.queryByRole('button', { name: 'Start the read' })).toBeNull();
  });
});
