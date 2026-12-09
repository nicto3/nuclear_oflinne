export const PROFILE_FILE_TYPE = 'nuclear-offline-profile';
export const PROFILE_FILE_VERSION = 1;

export const NAME_MAX_LENGTH = 24;
export const STATUS_MAX_LENGTH = 60;
const AVATAR_MAX_DATA_URL_LENGTH = 600_000;

export type AvatarShape = 'circle' | 'squircle' | 'square';
export const AVATAR_SHAPES: AvatarShape[] = ['circle', 'squircle', 'square'];

export const PROFILE_PRESETS = [
  { id: 'neon', accent: '#22c55e', from: '#052e16', to: '#16a34a' },
  { id: 'ember', accent: '#f97316', from: '#431407', to: '#ea580c' },
  { id: 'lagoon', accent: '#06b6d4', from: '#083344', to: '#0891b2' },
  { id: 'violet', accent: '#a855f7', from: '#2e1065', to: '#7e22ce' },
  { id: 'mono', accent: '#e5e5e5', from: '#0a0a0a', to: '#525252' },
  { id: 'sunset', accent: '#f43f5e', from: '#4c0519', to: '#fb923c' },
] as const;

export type ProfilePreset = (typeof PROFILE_PRESETS)[number];
export type ProfilePresetId = ProfilePreset['id'];

export type Profile = {
  name: string;
  status: string;
  avatarDataUrl?: string;
  presetId: ProfilePresetId;
  accentOverride?: string;
  shape: AvatarShape;
  createdAtIso: string;
};

export type ProfileIntegrations = {
  discordArtwork: boolean;
  mediaSession: boolean;
};

export const DEFAULT_INTEGRATIONS: ProfileIntegrations = {
  discordArtwork: true,
  mediaSession: true,
};

export const normalizeIntegrations = (raw: unknown): ProfileIntegrations => {
  if (typeof raw !== 'object' || raw === null) {
    return { ...DEFAULT_INTEGRATIONS };
  }
  const source = raw as Record<string, unknown>;
  return {
    discordArtwork:
      typeof source.discordArtwork === 'boolean'
        ? source.discordArtwork
        : DEFAULT_INTEGRATIONS.discordArtwork,
    mediaSession:
      typeof source.mediaSession === 'boolean'
        ? source.mediaSession
        : DEFAULT_INTEGRATIONS.mediaSession,
  };
};

export type ProfileFile = {
  type: typeof PROFILE_FILE_TYPE;
  version: number;
  exportedAtIso: string;
  profile: Profile;
};

export type ProfileFileErrorCode = 'invalid' | 'newer';

export class ProfileFileError extends Error {
  readonly code: ProfileFileErrorCode;

  constructor(code: ProfileFileErrorCode) {
    super(`Profile file error: ${code}`);
    this.code = code;
  }
}

export const createDefaultProfile = (): Profile => ({
  name: '',
  status: '',
  presetId: 'neon',
  shape: 'circle',
  createdAtIso: new Date().toISOString(),
});

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export const getPreset = (id: string): ProfilePreset =>
  PROFILE_PRESETS.find((preset) => preset.id === id) ?? PROFILE_PRESETS[0];

export const getAccent = (profile: Profile): string =>
  profile.accentOverride ?? getPreset(profile.presetId).accent;

export const withAlpha = (hex: string, alpha: number): string => {
  if (!HEX_COLOR.test(hex)) {
    return hex;
  }
  const value = Math.round(Math.min(1, Math.max(0, alpha)) * 255);
  return `${hex}${value.toString(16).padStart(2, '0')}`;
};

export const getInitial = (name: string): string => {
  const first = Array.from(name.trim())[0];
  return first ? first.toUpperCase() : '♪';
};

const asString = (value: unknown, maxLength: number): string =>
  typeof value === 'string' ? value.slice(0, maxLength) : '';

// Defensive: профиль приходит из файла на диске или из импорта, поэтому
// никому не доверяем и всегда возвращаем валидный объект.
export const normalizeProfile = (raw: unknown): Profile => {
  const base = createDefaultProfile();
  if (typeof raw !== 'object' || raw === null) {
    return base;
  }
  const source = raw as Record<string, unknown>;

  const presetId =
    typeof source.presetId === 'string'
      ? getPreset(source.presetId).id
      : base.presetId;
  const shape = AVATAR_SHAPES.includes(source.shape as AvatarShape)
    ? (source.shape as AvatarShape)
    : base.shape;
  const accentOverride =
    typeof source.accentOverride === 'string' &&
    HEX_COLOR.test(source.accentOverride)
      ? source.accentOverride
      : undefined;
  const avatarDataUrl =
    typeof source.avatarDataUrl === 'string' &&
    source.avatarDataUrl.startsWith('data:image/') &&
    source.avatarDataUrl.length <= AVATAR_MAX_DATA_URL_LENGTH
      ? source.avatarDataUrl
      : undefined;
  const createdAtIso =
    typeof source.createdAtIso === 'string' &&
    !Number.isNaN(Date.parse(source.createdAtIso))
      ? source.createdAtIso
      : base.createdAtIso;

  return {
    name: asString(source.name, NAME_MAX_LENGTH),
    status: asString(source.status, STATUS_MAX_LENGTH),
    avatarDataUrl,
    presetId,
    accentOverride,
    shape,
    createdAtIso,
  };
};

export const buildProfileFile = (profile: Profile): ProfileFile => ({
  type: PROFILE_FILE_TYPE,
  version: PROFILE_FILE_VERSION,
  exportedAtIso: new Date().toISOString(),
  profile,
});

export const parseProfileFile = (text: string): Profile => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ProfileFileError('invalid');
  }
  if (typeof parsed !== 'object' || parsed === null) {
    throw new ProfileFileError('invalid');
  }
  const file = parsed as Partial<ProfileFile>;
  if (file.type !== PROFILE_FILE_TYPE || typeof file.version !== 'number') {
    throw new ProfileFileError('invalid');
  }
  if (file.version > PROFILE_FILE_VERSION) {
    throw new ProfileFileError('newer');
  }
  return normalizeProfile(file.profile);
};
