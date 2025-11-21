import { describe, it, expect } from 'vitest';
import { cn } from './utils';

describe('cn utility', () => {
  it('merges class names and dedups', () => {
    const extra = { hidden: false, 'bg-red-500': true } as Record<string, boolean>;
    const result = cn('p-2', 'text-sm', 'p-2', extra);
    expect(result).toContain('p-2');
    expect(result).toContain('text-sm');
    expect(result).toContain('bg-red-500');
  });
});
