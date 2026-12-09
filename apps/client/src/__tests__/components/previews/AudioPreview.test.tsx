import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import type { FileEntry } from '@/lib/tauri-api';
import { WAVEFORM_MAX_BYTES } from '@/lib/preview-factory';

const playerProps = vi.fn();
vi.mock('@chris/ui/audio', () => ({
  AudioPlayer: (props: Record<string, unknown>) => {
    playerProps(props);
    return <div data-testid="audio-player" />;
  },
}));

vi.mock('@/lib/transport', () => ({
  convertAssetUrl: (path: string) => `asset://localhost/${path}`,
}));

import AudioPreview from '@/components/previews/AudioPreview';

// Every `new Audio()` the preview makes (its metadata probe), so tests can fire its events.
const probes: HTMLAudioElement[] = [];
const RealAudio = globalThis.Audio;
const fetchMock = vi.fn();

const file = (over: Partial<FileEntry> = {}): FileEntry => ({
  name: 'song.flac',
  path: '/music/song.flac',
  size: 5 * 1024 * 1024,
  is_dir: false,
  modified: Date.now(),
  file_type: 'audio',
  ...over,
});

describe('AudioPreview', () => {
  beforeEach(() => {
    playerProps.mockClear();
    probes.length = 0;
    globalThis.Audio = class extends RealAudio {
      constructor() {
        super();
        probes.push(this);
      }
    } as typeof Audio;
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({ ok: true, status: 200, blob: async () => new Blob(['x']) });
    vi.stubGlobal('fetch', fetchMock);
    URL.createObjectURL = vi.fn(() => 'blob:audio-1');
    URL.revokeObjectURL = vi.fn();
    HTMLMediaElement.prototype.load = vi.fn(); // jsdom doesn't implement it
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('fetches the file from the asset URL and plays it from a blob URL with the waveform', async () => {
    render(<AudioPreview file={file()} />);
    await screen.findByTestId('audio-player');
    expect(fetchMock).toHaveBeenCalledWith('asset://localhost//music/song.flac');
    expect(playerProps).toHaveBeenLastCalledWith(
      expect.objectContaining({ src: 'blob:audio-1', variant: 'waveform' }),
    );
  });

  it('shows only the player (no file name or details)', async () => {
    render(<AudioPreview file={file()} />);
    await screen.findByTestId('audio-player');
    const props = playerProps.mock.lastCall?.[0];
    expect(props.title).toBeUndefined();
    expect(props.subtitle).toBeUndefined();
  });

  it('uses bars without decoding for very large files', async () => {
    render(<AudioPreview file={file({ size: WAVEFORM_MAX_BYTES + 1 })} />);
    await screen.findByTestId('audio-player');
    expect(playerProps).toHaveBeenLastCalledWith(expect.objectContaining({ variant: 'bars' }));
    expect(playerProps.mock.lastCall?.[0].real).toBeFalsy();
  });

  it('calls onLoad once the metadata has loaded', async () => {
    const onLoad = vi.fn();
    render(<AudioPreview file={file()} onLoad={onLoad} />);
    await waitFor(() => expect(probes).toHaveLength(1));
    act(() => {
      probes[0].dispatchEvent(new Event('loadedmetadata'));
    });
    expect(onLoad).toHaveBeenCalledTimes(1);
  });

  it('calls onError and shows the error state when the format cannot be played', async () => {
    const onError = vi.fn();
    render(<AudioPreview file={file()} onError={onError} />);
    await waitFor(() => expect(probes).toHaveLength(1));
    act(() => {
      probes[0].dispatchEvent(new Event('error'));
    });
    expect(onError).toHaveBeenCalledWith(expect.any(Error));
    expect(screen.queryByTestId('audio-player')).not.toBeInTheDocument();
    expect(screen.getByText('cannotPreview')).toBeInTheDocument();
  });

  it('calls onError when the file cannot be read', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 403, blob: async () => new Blob() });
    const onError = vi.fn();
    render(<AudioPreview file={file()} onError={onError} />);
    await screen.findByText('cannotPreview');
    expect(onError).toHaveBeenCalledWith(expect.any(Error));
  });

  it('releases the blob URL when the file changes', async () => {
    const { rerender } = render(<AudioPreview file={file()} />);
    await screen.findByTestId('audio-player');
    rerender(<AudioPreview file={file({ name: 'b.mp3', path: '/music/b.mp3' })} />);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:audio-1');
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('asset://localhost//music/b.mp3'));
  });
});
