import { describe, expect, it } from 'vitest';
import { canRememberKey, isValidEndpoint, loadSettings, normalizeEndpoint, rememberKey, saveSettings } from './settingsStore';

describe('settingsStore', () => {
  it('accepts an https endpoint or a same-origin path, nothing else', () => {
    expect(isValidEndpoint('https://demo-reader-s.datasafe.dev')).toBe(true);
    expect(isValidEndpoint('/reader')).toBe(true);
    expect(isValidEndpoint('http://demo-reader-s.datasafe.dev')).toBe(false);
    expect(isValidEndpoint('//evil.example')).toBe(false);
    expect(isValidEndpoint('https://user:pass@demo-reader-s.datasafe.dev')).toBe(false);
    expect(isValidEndpoint('https://demo-reader-s.datasafe.dev/?key=x')).toBe(false);
    expect(normalizeEndpoint(' https://demo-reader-s.datasafe.dev/ ')).toBe('https://demo-reader-s.datasafe.dev');
  });

  it('allows remembering the key on backloop.dev and the dedicated hostname only', () => {
    expect(canRememberKey('reader-trainer.backloop.dev')).toBe(true);
    expect(canRememberKey('demo-reader-trainer.datasafe.dev')).toBe(true);
    expect(canRememberKey('healthdatasafe.github.io')).toBe(false);
    expect(canRememberKey('backloop.dev.example.com')).toBe(false);
    expect(rememberKey('k', 'localhost')).toBe(false);
    expect(window.localStorage.length).toBe(0);
  });

  it('saves the settings without the key', () => {
    saveSettings({ endpoint: '/reader', language: 'fr', mode: 'replay' });
    expect(loadSettings()).toEqual({ endpoint: '/reader', language: 'fr', mode: 'replay' });
  });
});
