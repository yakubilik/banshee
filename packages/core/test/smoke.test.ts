import { VERSION } from '../src/index';
import { describe, expect, it } from 'vitest';

describe('@banshee/core', () => {
  it('exports VERSION constant', () => {
    expect(VERSION).toBe('0.1.0');
  });
});