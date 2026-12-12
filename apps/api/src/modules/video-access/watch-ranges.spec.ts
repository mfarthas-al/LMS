import { maxGain, mergeRanges, percentWatched, readRanges, totalSeconds } from './watch-ranges';

describe('watch ranges', () => {
  it('merges overlapping and touching parts', () => {
    expect(mergeRanges([[0, 10]], [[5, 20], [20, 30], [40, 50]], null)).toEqual([
      [0, 30],
      [40, 50],
    ]);
  });

  it('counts a part watched twice only once', () => {
    const once = mergeRanges([], [[0, 60]], 600);
    const twice = mergeRanges(once, [[0, 60]], 600);
    expect(totalSeconds(twice)).toBe(60);
  });

  it('clamps to the video length and drops empty or backwards parts', () => {
    expect(mergeRanges([], [[-5, 3], [590, 700], [10, 10], [30, 20]], 600)).toEqual([
      [0, 3],
      [590, 600],
    ]);
  });

  it('reads stored JSON defensively', () => {
    expect(readRanges('nope')).toEqual([]);
    expect(readRanges([[0, 5], ['a', 2], [9, 3], [1]])).toEqual([[0, 5]]);
  });

  it('allows at most twice real time plus slack', () => {
    expect(maxGain(5000)).toBe(13);
    expect(maxGain(-100)).toBe(3);
  });

  it('works out a whole-number percentage', () => {
    expect(percentWatched(540, 600)).toBe(90);
    expect(percentWatched(700, 600)).toBe(100);
    expect(percentWatched(100, null)).toBe(0);
  });
});
