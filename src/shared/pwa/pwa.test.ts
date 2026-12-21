import { describe, expect, it } from 'vitest';

import { isIosDevice, isStandaloneDisplayMode, shouldRegisterServiceWorker } from './pwa';

describe('shouldRegisterServiceWorker', () => {
  const base = {
    env: 'production',
    protocol: 'https:',
    hostname: 'physiq.app',
    hasServiceWorker: true,
  };

  it('registers in production over HTTPS', () => {
    expect(shouldRegisterServiceWorker(base)).toBe(true);
  });

  it('registers in production on localhost for local PWA checks', () => {
    expect(shouldRegisterServiceWorker({ ...base, protocol: 'http:' })).toBe(false);
    expect(shouldRegisterServiceWorker({ ...base, protocol: 'http:', hostname: 'localhost' })).toBe(
      true,
    );
    expect(shouldRegisterServiceWorker({ ...base, protocol: 'http:', hostname: '127.0.0.1' })).toBe(
      true,
    );
  });

  it('never registers during development or without browser support', () => {
    expect(shouldRegisterServiceWorker({ ...base, env: 'development' })).toBe(false);
    expect(shouldRegisterServiceWorker({ ...base, hasServiceWorker: false })).toBe(false);
    expect(
      shouldRegisterServiceWorker({ ...base, protocol: 'http:', hostname: 'physiq.app' }),
    ).toBe(false);
  });
});

describe('isIosDevice', () => {
  it('detects iPhone, iPad, and iPod', () => {
    expect(isIosDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe(true);
    expect(isIosDevice('Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)')).toBe(true);
  });

  it('detects iPadOS Safari reporting a desktop user agent', () => {
    expect(isIosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true);
    expect(isIosDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false);
  });

  it('returns false for Android and desktop browsers', () => {
    expect(isIosDevice('Mozilla/5.0 (Linux; Android 14)')).toBe(false);
    expect(isIosDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe(false);
  });
});

describe('isStandaloneDisplayMode', () => {
  it('accepts the media query or navigator.standalone', () => {
    expect(isStandaloneDisplayMode(true, false)).toBe(true);
    expect(isStandaloneDisplayMode(false, true)).toBe(true);
    expect(isStandaloneDisplayMode(false, false)).toBe(false);
  });
});
