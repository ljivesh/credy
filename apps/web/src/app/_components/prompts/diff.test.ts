import { describe, expect, it } from 'vitest';
import { diffLines } from './diff';

const kinds = (before: string, after: string) =>
  diffLines(before, after).map((line) => `${line.kind[0]} ${line.text}`);

describe('diffLines', () => {
  it('marks nothing when the texts are the same', () => {
    expect(kinds('a\nb', 'a\nb')).toEqual(['s a', 's b']);
  });

  it('marks a changed line as removed then added', () => {
    expect(kinds('a\nb\nc', 'a\nB\nc')).toEqual(['s a', 'r b', 'a B', 's c']);
  });

  it('marks lines added at the end and removed from the start', () => {
    expect(kinds('a\nb', 'b\nc')).toEqual(['r a', 's b', 'a c']);
  });

  it('handles an empty side', () => {
    expect(kinds('', 'a')).toEqual(['r ', 'a a']);
  });
});
