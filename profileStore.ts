import { LazyStore } from '@tauri-apps/plugin-store';
import { create } from 'zustand';

import {
  createDefaultProfile,
  DEFAULT_INTEGRATIONS,
  normalizeIntegrations,
  normalizeProfile,
  type Profile,
  type ProfileIntegrations,
} from '../services/profile/profileModel';

// Оба файла лежат в app data рядом с offline.json, поэтому переживают
// обновление и переустановку приложения (если не ставить галочку
// «удалить данные» в деинсталляторе).
const store = new LazyStore('profile.json');
const backupStore = new LazyStore('profile.backup.json');

const BACKUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

type ProfileState = {
  loaded: boolean;
  profile: Profile;
  // Настройки интеграций хранятся отдельно от профиля и в экспорт не попадают.
  integrations: ProfileIntegrations;

  loadFromDisk: () => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  replaceProfile: (profile: Profile) => Promise<void>;
  resetProfile: () => Promise<void>;
  updateIntegrations: (patch: Partial<ProfileIntegrations>) => Promise<void>;
};

const saveToDisk = async (): Promise<void> => {
  await store.set('profile', useProfileStore.getState().profile);
  await store.save();
};

// Раз в сутки перед работой кладём копию профиля рядом: если основной файл
// кто-то сломает, остаётся вчерашняя версия.
const backupIfDue = async (profile: Profile): Promise<void> => {
  const lastBackup = await backupStore.get<string>('savedAtIso');
  const lastTime = lastBackup ? Date.parse(lastBackup) : 0;
  if (Date.now() - lastTime < BACKUP_INTERVAL_MS) {
    return;
  }
  await backupStore.set('profile', profile);
  await backupStore.set('savedAtIso', new Date().toISOString());
  await backupStore.save();
};

export const useProfileStore = create<ProfileState>((set, get) => ({
  loaded: false,
  profile: createDefaultProfile(),
  integrations: { ...DEFAULT_INTEGRATIONS },

  loadFromDisk: async () => {
    const savedIntegrations = await store.get<unknown>('integrations');
    const saved = await store.get<unknown>('profile');
    let profile = saved ? normalizeProfile(saved) : null;
    if (!profile) {
      const backup = await backupStore.get<unknown>('profile');
      profile = backup ? normalizeProfile(backup) : createDefaultProfile();
    }
    set({
      profile,
      integrations: normalizeIntegrations(savedIntegrations),
      loaded: true,
    });
    if (saved) {
      await backupIfDue(profile).catch(() => undefined);
    }
  },

  updateProfile: async (patch) => {
    set({ profile: normalizeProfile({ ...get().profile, ...patch }) });
    await saveToDisk();
  },

  replaceProfile: async (profile) => {
    set({ profile: normalizeProfile(profile) });
    await saveToDisk();
  },

  resetProfile: async () => {
    set({ profile: createDefaultProfile() });
    await saveToDisk();
  },

  updateIntegrations: async (patch) => {
    set({
      integrations: normalizeIntegrations({ ...get().integrations, ...patch }),
    });
    await store.set('integrations', get().integrations);
    await store.save();
  },
}));

export const initializeProfileStore = async (): Promise<void> => {
  await useProfileStore.getState().loadFromDisk();
};
