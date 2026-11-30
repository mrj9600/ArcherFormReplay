import { EncodedPacket } from 'mediabunny';
import { BufferedPacket, avcLevel, selectClipRange, targetBitrate } from './frame-recorder';

function packet(epochMs: number, isKey: boolean): BufferedPacket {
  return { packet: new EncodedPacket(new Uint8Array(1), isKey ? 'key' : 'delta', epochMs / 1000, 0.033), isKey, epochMs };
}

describe('selectClipRange', () => {
  // Keyframes at 0, 400, 800; a frame every ~100ms in between.
  const packets = [0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000].map((t) => packet(t, t % 400 === 0));

  it('starts on the last keyframe at or before the window start and ends on the last frame at or before the window end', () => {
    expect(selectClipRange(packets, 550, 950)).toEqual({ startIndex: 4, endIndex: 9 });
  });

  it('starts at the first keyframe when the window starts before any buffered footage', () => {
    expect(selectClipRange(packets, -500, 300)).toEqual({ startIndex: 0, endIndex: 3 });
  });

  it('returns null when nothing is buffered or nothing falls in the window', () => {
    expect(selectClipRange([], 0, 100)).toBeNull();
    expect(selectClipRange(packets.slice(1), 0, 50)).toBeNull();
  });
});

describe('avcLevel', () => {
  it('stays at level 4.2 up to 1080p60, in either orientation', () => {
    expect(avcLevel(1280, 720, 30)).toBe('2A');
    expect(avcLevel(1920, 1080, 60)).toBe('2A');
    expect(avcLevel(1080, 1920, 60)).toBe('2A');
  });

  it('raises the level for 4K', () => {
    expect(avcLevel(3840, 2160, 30)).toBe('33');
    expect(avcLevel(2160, 3840, 30.00003)).toBe('33');
    expect(avcLevel(3840, 2160, 60)).toBe('34');
  });
});

describe('targetBitrate', () => {
  it('keeps the 720p rate and gives higher resolutions more bits per pixel, up to a cap', () => {
    expect(targetBitrate(1280, 720, 30)).toBe(2_666_667);
    expect(targetBitrate(1920, 1080, 30)).toBe(10_000_000);
    expect(targetBitrate(3840, 2160, 30)).toBe(40_000_000);
    expect(targetBitrate(3840, 2160, 60)).toBe(50_000_000);
  });
});
