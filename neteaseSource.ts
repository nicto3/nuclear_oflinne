import { httpHost } from '../httpHost';
import { parseLrc } from './lrclibProvider';
import {
  BROWSER_USER_AGENT,
  lrcToPlain,
  type LyricsCandidate,
  type LyricsSource,
} from './lyricsTypes';

const NETEASE_URL = 'https://music.163.com/api';
const HEADERS = {
  'User-Agent': BROWSER_USER_AGENT,
  Referer: 'https://music.163.com/',
};
const SEARCH_LIMIT = 8;
const CREDIT_LINE =
  /^(作词|作曲|编曲|制作人|混音|母带|录音|监制|Lyrics\s*by|Music\s*by|Composed\s*by|Arranged\s*by|Produced\s*by)\s*[:：]/i;

type NeteaseSong = {
  id: number;
  name: string;
  duration?: number;
  dt?: number;
  artists?: { name: string }[];
  ar?: { name: string }[];
};

type NeteaseSearchResponse = {
  result?: { songs?: NeteaseSong[] };
};

type NeteaseLyricResponse = {
  lrc?: { lyric?: string };
  pureMusic?: boolean;
};

const lyricUrls = (ref: string): string[] => {
  const id = encodeURIComponent(ref);
  return [
    `${NETEASE_URL}/song/lyric?id=${id}&lv=-1&tv=-1`,
    // Some tracks only answer the "pc" flavour of the endpoint.
    `${NETEASE_URL}/song/lyric?os=pc&id=${id}&lv=1&kv=1&tv=-1`,
  ];
};

const getJson = async <T>(url: string): Promise<T | undefined> => {
  const response = await httpHost.fetch(url, { headers: HEADERS });
  if (response.status >= 400) {
    throw new Error(`NetEase responded with ${response.status}`);
  }
  try {
    return JSON.parse(response.body) as T;
  } catch {
    return undefined;
  }
};

export const cleanNeteaseLrc = (lrc: string): string =>
  lrc
    .split(/\r?\n/)
    .filter((line) => {
      const text = line.replace(/^(\[[^\]]*\])+/, '').trim();
      return !CREDIT_LINE.test(text);
    })
    .join('\n');

// NetEase sometimes returns lyrics without timestamps. Those must not be
// passed on as "synced", or the result looks empty.
export const lyricsFromNeteaseLrc = (
  lrc: string,
): { synced?: string; plain?: string } => {
  const cleaned = cleanNeteaseLrc(lrc);
  if (parseLrc(cleaned).length > 0) {
    return { synced: cleaned };
  }
  const plain = lrcToPlain(cleaned);
  return plain ? { plain } : {};
};

export const neteaseSource: LyricsSource = {
  id: 'netease',
  name: 'NetEase',

  search: async ({ query }) => {
    const params = new URLSearchParams({
      s: query,
      type: '1',
      limit: String(SEARCH_LIMIT),
      offset: '0',
    });
    const data = await getJson<NeteaseSearchResponse>(
      `${NETEASE_URL}/search/get?${params.toString()}`,
    );
    return (data?.result?.songs ?? []).map((song): LyricsCandidate => ({
      id: `netease:${song.id}`,
      source: 'netease',
      sourceName: 'NetEase',
      artist: (song.artists ?? song.ar ?? [])
        .map((artist) => artist.name)
        .join(', '),
      title: song.name,
      durationSec:
        Math.round((song.duration ?? song.dt ?? 0) / 1000) || undefined,
      ref: String(song.id),
    }));
  },

  load: async (candidate) => {
    if (candidate.synced || candidate.plain || !candidate.ref) {
      return candidate;
    }
    let pureMusic = false;
    let lastError: unknown;
    let answered = false;

    for (const url of lyricUrls(candidate.ref)) {
      try {
        const data = await getJson<NeteaseLyricResponse>(url);
        answered = true;
        pureMusic = pureMusic || data?.pureMusic === true;
        const found = lyricsFromNeteaseLrc(data?.lrc?.lyric ?? '');
        if (found.synced || found.plain) {
          return { ...candidate, ...found };
        }
      } catch (error) {
        lastError = error;
      }
    }

    if (!answered && lastError) {
      throw lastError;
    }
    return pureMusic ? { ...candidate, instrumental: true } : candidate;
  },
};
