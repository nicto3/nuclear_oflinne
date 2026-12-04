import { render } from '@testing-library/react';
import Hls from 'hls.js';

import { Sound } from '../Sound';
import { AudioSource } from '../types';
import { setupAudioContextMock } from './test-utils';

const fileSource: AudioSource = {
  url: 'http://127.0.0.1:9100/offline/track-c1.mp3',
  protocol: 'http',
};
const hlsSource: AudioSource = {
  url: 'https://example.com/stream.m3u8',
  protocol: 'hls',
};

describe('returning to a previously played source', () => {
  it('reloads a plain file after another protocol took over the element', () => {
    const { restore } = setupAudioContextMock();
    vi.spyOn(Hls, 'isSupported').mockReturnValue(true);

    const { rerender } = render(<Sound src={fileSource} status="playing" />);
    const audio = document.querySelector('audio') as HTMLAudioElement;
    expect(audio.src).toContain('track-c1.mp3');

    rerender(<Sound src={hlsSource} status="playing" />);
    audio.removeAttribute('src');

    rerender(<Sound src={fileSource} status="playing" />);
    expect(audio.src).toContain('track-c1.mp3');

    vi.restoreAllMocks();
    restore();
  });

  it('reloads the same HLS stream after a plain file played in between', () => {
    const { restore } = setupAudioContextMock();
    vi.spyOn(Hls, 'isSupported').mockReturnValue(false);
    vi.spyOn(HTMLAudioElement.prototype, 'canPlayType').mockImplementation(
      (type: string) =>
        type === 'application/vnd.apple.mpegurl' ? 'probably' : '',
    );

    const { rerender } = render(<Sound src={hlsSource} status="playing" />);
    const audio = document.querySelector('audio') as HTMLAudioElement;
    expect(audio.src).toContain('stream.m3u8');

    rerender(<Sound src={fileSource} status="playing" />);
    audio.removeAttribute('src');

    rerender(<Sound src={hlsSource} status="playing" />);
    expect(audio.src).toContain('stream.m3u8');

    vi.restoreAllMocks();
    restore();
  });
});
