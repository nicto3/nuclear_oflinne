import { formatArtistNames, pickArtwork } from '@nuclearplayer/model';

import { useProfileStore } from '../stores/profileStore';
import { useQueueStore } from '../stores/queueStore';
import { useSoundStore } from '../stores/soundStore';

// Отдаём Windows (и другим системам) информацию о текущем треке через
// Media Session API: её читают плашка громкости, Wallpaper Engine и т.п.
// Обработчики кнопок (play/next) намеренно не регистрируем: медиаклавиши
// уже обрабатывает GlobalShortcuts, иначе нажатие сработало бы дважды.

const isSupported = () =>
  typeof navigator !== 'undefined' &&
  'mediaSession' in navigator &&
  typeof MediaMetadata !== 'undefined';

const usableArtwork = (url: string | undefined): string | undefined =>
  url && (url.startsWith('https://') || url.startsWith('data:image/'))
    ? url
    : undefined;

let publishedItemId: string | undefined;

const clear = () => {
  publishedItemId = undefined;
  navigator.mediaSession.metadata = null;
  navigator.mediaSession.playbackState = 'none';
};

const publish = () => {
  if (!isSupported()) {
    return;
  }
  if (!useProfileStore.getState().integrations.mediaSession) {
    clear();
    return;
  }

  const item = useQueueStore.getState().getCurrentItem();
  const { status } = useSoundStore.getState();
  if (!item || status === 'stopped') {
    clear();
    return;
  }

  if (item.id !== publishedItemId) {
    publishedItemId = item.id;
    const artworkUrl = usableArtwork(
      pickArtwork(item.track.artwork, 'cover', 512)?.url,
    );
    navigator.mediaSession.metadata = new MediaMetadata({
      title: item.track.title,
      artist: formatArtistNames(item.track.artists),
      album: item.track.album?.title ?? '',
      artwork: artworkUrl ? [{ src: artworkUrl, sizes: '512x512' }] : [],
    });
  }
  navigator.mediaSession.playbackState =
    status === 'playing' ? 'playing' : 'paused';
};

export const initMediaSession = () => {
  if (!isSupported()) {
    return;
  }

  let previousItemId: string | undefined;
  useQueueStore.subscribe((state) => {
    const currentId = state.getCurrentItem()?.id;
    if (currentId !== previousItemId) {
      previousItemId = currentId;
      publish();
    }
  });

  let previousStatus = useSoundStore.getState().status;
  useSoundStore.subscribe((state) => {
    if (state.status !== previousStatus) {
      previousStatus = state.status;
      publish();
    }
  });

  let previousEnabled = useProfileStore.getState().integrations.mediaSession;
  useProfileStore.subscribe((state) => {
    if (state.integrations.mediaSession !== previousEnabled) {
      previousEnabled = state.integrations.mediaSession;
      publish();
    }
  });

  publish();
};
