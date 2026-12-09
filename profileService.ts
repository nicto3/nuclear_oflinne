import { open, save } from '@tauri-apps/plugin-dialog';
import { readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';

import {
  buildProfileFile,
  parseProfileFile,
  type Profile,
} from './profileModel';

const FILE_FILTERS = [{ name: 'Nuclear profile', extensions: ['json'] }];
const AVATAR_SIZE = 256;

const loadImage = (file: File): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Unsupported image format'));
    };
    image.src = url;
  });

// Квадратная обрезка по центру до 256x256: аватарка в профиле остаётся лёгкой
// (десятки КБ), поэтому спокойно живёт в profile.json и в экспорте.
export const readAvatarFile = async (
  file: File,
  size = AVATAR_SIZE,
): Promise<string> => {
  const image = await loadImage(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Could not process the image');
  }
  context.drawImage(
    image,
    (image.width - side) / 2,
    (image.height - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size,
  );
  const webp = canvas.toDataURL('image/webp', 0.9);
  return webp.startsWith('data:image/webp')
    ? webp
    : canvas.toDataURL('image/jpeg', 0.9);
};

const fileSafe = (value: string): string =>
  value
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .slice(0, 24);

export const exportProfileToFile = async (
  profile: Profile,
): Promise<boolean> => {
  const suffix = fileSafe(profile.name);
  const path = await save({
    defaultPath: suffix
      ? `nuclear-profile-${suffix}.json`
      : 'nuclear-profile.json',
    filters: FILE_FILTERS,
  });
  if (!path) {
    return false;
  }
  await writeTextFile(path, JSON.stringify(buildProfileFile(profile), null, 2));
  return true;
};

export const importProfileFromFile = async (): Promise<Profile | null> => {
  const selected = await open({
    multiple: false,
    directory: false,
    filters: FILE_FILTERS,
  });
  if (typeof selected !== 'string') {
    return null;
  }
  return parseProfileFile(await readTextFile(selected));
};
