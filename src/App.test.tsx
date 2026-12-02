import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

const KEY = 'test-app-key-not-a-real-one';

function storedValues (): string[] {
  const out: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (k != null) out.push(window.localStorage.getItem(k) ?? '');
  }
  return out;
}

describe('settings: app key', () => {
  it('is held in memory only by default, also on a host where it may be remembered', () => {
    render(<App hostname='reader-trainer.backloop.dev' />);
    fireEvent.change(screen.getByLabelText('App key'), { target: { value: KEY } });
    expect(screen.getByLabelText('Remember on this device')).not.toBeChecked();
    expect(storedValues().some((v) => v.includes(KEY))).toBe(false);
  });

  it.each(['reader-trainer.backloop.dev', 'demo-reader-trainer.datasafe.dev'])('is remembered on %s when asked, and forgotten when unticked', (hostname) => {
    render(<App hostname={hostname} />);
    fireEvent.change(screen.getByLabelText('App key'), { target: { value: KEY } });
    fireEvent.click(screen.getByLabelText('Remember on this device'));
    expect(window.localStorage.getItem('hds-reader-trainer.appKey')).toBe(KEY);
    fireEvent.click(screen.getByLabelText('Remember on this device'));
    expect(storedValues().some((v) => v.includes(KEY))).toBe(false);
  });

  it('cannot be remembered on another host, and a key stored there is dropped', () => {
    window.localStorage.setItem('hds-reader-trainer.appKey', KEY);
    render(<App hostname='healthdatasafe.github.io' />);
    expect(screen.queryByLabelText('Remember on this device')).toBeNull();
    expect(screen.getByLabelText('App key')).toHaveValue('');
    expect(storedValues().some((v) => v.includes(KEY))).toBe(false);
  });
});

describe('settings: language', () => {
  it('switches the texts to French', () => {
    render(<App hostname='reader-trainer.backloop.dev' />);
    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'fr' } });
    expect(screen.getByRole('heading', { name: 'Réglages' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Langue'), { target: { value: 'en' } });
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
  });
});

describe('document intake', () => {
  // jsdom has no object URLs
  const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
  });
  afterEach(() => {
    URL.createObjectURL = original.create;
    URL.revokeObjectURL = original.revoke;
  });

  it('accepts an image, keeps it in memory and shows its preview', async () => {
    render(<App hostname='reader-trainer.backloop.dev' />);
    const file = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'synthetic-chart.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Choose a file (PNG, JPEG or PDF)'), { target: { files: [file] } });
    expect(await screen.findByTestId('intake-loaded')).toHaveTextContent('synthetic-chart.png');
    expect(screen.getByRole('img', { name: 'synthetic-chart.png' })).toHaveAttribute('src', 'blob:preview');
  });

  it('refuses another kind of file', async () => {
    render(<App hostname='reader-trainer.backloop.dev' />);
    const file = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(screen.getByLabelText('Choose a file (PNG, JPEG or PDF)'), { target: { files: [file] } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Only PNG, JPEG or PDF files.');
    expect(screen.queryByTestId('intake-loaded')).toBeNull();
  });
});
