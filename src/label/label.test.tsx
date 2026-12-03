import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sha256Hex } from 'hds-reader-ui/session';
import { Root } from '@/Root';
import { labelExport, labelsOfExport, loadLabels, saveLabels } from './labels';

const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL, click: HTMLAnchorElement.prototype.click, fetch: globalThis.fetch };
let blobs: Blob[] = [];
const fetched = vi.fn();

beforeEach(() => {
  window.localStorage.clear();
  window.location.hash = '#label';
  blobs = [];
  fetched.mockReset();
  globalThis.fetch = fetched as unknown as typeof fetch;
  URL.createObjectURL = vi.fn((b: Blob | MediaSource) => { if (b instanceof Blob) blobs.push(b); return `blob:${blobs.length}`; });
  URL.revokeObjectURL = vi.fn();
  HTMLAnchorElement.prototype.click = vi.fn();
});
afterEach(() => {
  URL.createObjectURL = original.create;
  URL.revokeObjectURL = original.revoke;
  HTMLAnchorElement.prototype.click = original.click;
  globalThis.fetch = original.fetch;
  window.location.hash = '';
});

const bytesOf = (n: number) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, n]);
const file = (n: number, name = `secret-name-${n}.png`) => new File([bytesOf(n)], name, { type: 'image/png' });

/** The browser has drawn the picture: 40 by 30 */
async function drawn () {
  const img = await screen.findByRole('presentation');
  Object.defineProperties(img, { naturalWidth: { value: 40, configurable: true }, naturalHeight: { value: 30, configurable: true } });
  fireEvent.load(img);
}
async function press (name: string) {
  await drawn();
  fireEvent.click(screen.getByRole('button', { name }));
}

async function open (files: File[]) {
  render(<Root />);
  fireEvent.click(screen.getByLabelText('A'));
  fireEvent.change(screen.getByLabelText(/Choose pictures/), { target: { files } });
  await screen.findByTestId('label-position');
}

async function exported () {
  fireEvent.click(screen.getByRole('button', { name: 'Export the labels' }));
  const text = await new Promise<string>((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.readAsText(blobs[blobs.length - 1]);
  });
  return { text, json: JSON.parse(text) };
}

describe('labels', () => {
  const [a, b, c] = ['a', 'b', 'c'].map((x) => x.repeat(64));

  it('exports the opened pictures only, codes and counts', () => {
    const out = labelExport('B', [b, a], { [a]: { answer: 'yes' }, [b]: { answer: 'no', reason: 'cut' }, [c]: { answer: 'yes' } });
    expect(out.counts).toEqual({ pictures: 2, labelled: 2, yes: 1, no: 1, reasons: { cut: 1, blurred: 0, dark: 0, covered: 0, 'not-a-chart': 0, other: 0 } });
    expect(out.labels).toEqual([{ sha256: a, answer: 'yes' }, { sha256: b, answer: 'no', reason: 'cut' }]);
  });

  it('keeps each labeller’s labels apart and drops what is not a label', () => {
    expect(saveLabels('A', { [a]: { answer: 'yes' } })).toBe(true);
    expect(loadLabels('B')).toEqual({});
    window.localStorage.setItem('hds-reader-trainer.labels.A', JSON.stringify({ [a]: { answer: 'no', reason: 'free text' }, name: { answer: 'yes' }, [b]: { answer: 'yes', extra: 1 } }));
    expect(loadLabels('A')).toEqual({ [b]: { answer: 'yes' } });
  });
});

describe('label screen', () => {
  it('labels pictures one by one, and exports no name and no picture; nothing is requested', async () => {
    await open([file(1), file(2), file(3)]);
    expect(screen.getByTestId('label-position')).toHaveTextContent('Picture 1 of 3 (0 labelled)');
    await press('Yes');
    expect(screen.getByTestId('label-position')).toHaveTextContent('Picture 2 of 3 (1 labelled)');
    await press('No: blurred');
    await press('No: not a chart');
    expect(screen.getByText('Every picture has a label.')).toBeInTheDocument();

    const { text, json } = await exported();
    const shas = (await Promise.all([1, 2, 3].map((n) => sha256Hex(bytesOf(n))))).sort();
    expect(json.labels).toEqual([
      { sha256: shas[0], answer: 'yes', width: 40, height: 30 },
      { sha256: shas[1], answer: 'no', reason: 'blurred', width: 40, height: 30 },
      { sha256: shas[2], answer: 'no', reason: 'not-a-chart', width: 40, height: 30 }
    ]);
    expect(text).not.toContain('secret-name');
    expect(document.body.innerHTML).not.toContain('secret-name');
    expect(JSON.stringify({ ...window.localStorage })).not.toContain('secret-name');
    expect(fetched).not.toHaveBeenCalled();
  });

  it('changes an answer, and starts again at the first picture without one', async () => {
    await open([file(1), file(2)]);
    await press('No: dark');
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(screen.getByRole('button', { name: 'No: dark' })).toHaveAttribute('aria-pressed', 'true');
    await press('Yes');
    expect(Object.values(loadLabels('A'))).toEqual([{ answer: 'yes', width: 40, height: 30 }]);
    fireEvent.change(screen.getByLabelText(/Choose pictures/), { target: { files: [file(1), file(2)] } });
    await waitFor(() => expect(screen.getByTestId('label-position')).toHaveTextContent('Picture 2 of 2 (1 labelled)'));
    fireEvent.click(screen.getByLabelText('B'));
    expect(screen.getByTestId('label-position')).toHaveTextContent('Picture 1 of 2 (0 labelled)');
  });

  it('takes no answer before the picture is seen', async () => {
    await open([file(1)]);
    expect(screen.getByRole('button', { name: 'Yes' })).toBeDisabled();
    await drawn();
    expect(screen.getByRole('button', { name: 'Yes' })).toBeEnabled();
  });

  it('carries on from an export, an answer already here staying; refuses another labeller\'s', async () => {
    await open([file(1), file(2)]);
    await press('Yes');
    const { json } = await exported();
    const other = (await Promise.all([1, 2].map((n) => sha256Hex(bytesOf(n))))).find((x) => x !== json.labels[0].sha256)!;
    const give = (data: unknown) => fireEvent.change(screen.getByLabelText(/carry on from an export/), { target: { files: [new File([JSON.stringify(data)], 'x.json')] } });
    give({ ...json, labeller: 'B' });
    expect(await screen.findByText('Not an export of labeller A.')).toBeInTheDocument();
    expect(Object.keys(loadLabels('A'))).toHaveLength(1);
    give({ ...json, labels: [{ ...json.labels[0], answer: 'no', reason: 'dark' }, { sha256: other, answer: 'no', reason: 'cut', name: 'secret-name' }, { sha256: 'x', answer: 'yes' }] });
    expect(await screen.findByText('2 labels taken up again.')).toBeInTheDocument();
    expect(loadLabels('A')).toEqual({ [json.labels[0].sha256]: { answer: 'yes', width: 40, height: 30 }, [other]: { answer: 'no', reason: 'cut' } });
    expect(labelsOfExport(null, 'A')).toBeNull();
  });

  it('leaves out other files and the same picture twice, and says so', async () => {
    await open([file(1), file(1, 'copy.png'), new File(['x'], 'notes.txt', { type: 'text/plain' })]);
    expect(screen.getByTestId('label-position')).toHaveTextContent('Picture 1 of 1');
    expect(screen.getByTestId('label-left')).toHaveTextContent('1 other files, 0 unreadable, 1 already there');
  });

  it('releases each picture it showed, and says when one cannot be shown', async () => {
    await open([file(1), file(2)]);
    const region = screen.getByRole('region', { name: 'Picture to label' });
    fireEvent.error(await within(region).findByRole('presentation'));
    expect(screen.getByRole('alert')).toHaveTextContent('cannot be shown');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
  });

  it('is at #label only', () => {
    window.location.hash = '';
    render(<Root />);
    expect(screen.getByRole('heading', { name: 'HDS Reader trainer' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Label pictures' })).toHaveAttribute('href', '#label');
  });
});
