import { TestBed } from '@angular/core/testing';
import { CameraService } from './camera.service';
import { SettingsService, VideoResolution } from './settings.service';

/** A stand-in camera that answers each getUserMedia call with the next picture size in the list. */
function fakeCamera(...sizes: [number, number][]) {
  const requests: MediaTrackConstraints[] = [];
  const stopped: boolean[] = [];
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      enumerateDevices: async () => [],
      getUserMedia: async ({ video }: { video: MediaTrackConstraints }) => {
        const index = requests.push(video) - 1;
        const [width, height] = sizes[index];
        const track = { getSettings: () => ({ width, height }), stop: () => (stopped[index] = true) };
        return { getTracks: () => [track], getVideoTracks: () => [track] } as unknown as MediaStream;
      },
    },
  });
  return { requests, stopped };
}

describe('CameraService resolution', () => {
  function open(videoResolution: VideoResolution, frameRate: number) {
    TestBed.inject(SettingsService).update({ videoResolution, frameRate });
    return TestBed.inject(CameraService).start(undefined, false);
  }

  afterEach(() => localStorage.clear());

  it('asks the camera for the chosen size', async () => {
    const camera = fakeCamera([3840, 2160]);
    await open('4k', 30);
    expect(camera.requests).toHaveLength(1);
    expect(camera.requests[0]).toMatchObject({ width: { ideal: 3840 }, height: { ideal: 2160 } });
  });

  it('at 720p takes any size that can do 50+ fps', async () => {
    const camera = fakeCamera([640, 480]);
    await open('720p', 60);
    expect(camera.requests).toHaveLength(1);
  });

  it('above 720p prefers the resolution when the 50+ fps format is smaller', async () => {
    const camera = fakeCamera([1920, 1080], [3840, 2160]);
    const stream = await open('4k', 60);
    expect(camera.stopped[0]).toBe(true);
    expect(camera.requests[1].frameRate).toEqual({ ideal: 60 });
    expect(stream.getVideoTracks()[0].getSettings().width).toBe(3840);
  });

  it('keeps a big enough 50+ fps format on a phone held upright', async () => {
    const camera = fakeCamera([1080, 1920]);
    await open('1080p', 60);
    expect(camera.requests).toHaveLength(1);
  });
});
