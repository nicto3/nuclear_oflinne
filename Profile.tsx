import {
  DownloadIcon,
  ImageIcon,
  RotateCcwIcon,
  Trash2Icon,
  UploadIcon,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FC,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';

import { useTranslation } from '@nuclearplayer/i18n';
import {
  Button,
  cn,
  Input,
  ScrollableArea,
  Toggle,
  ViewShell,
} from '@nuclearplayer/ui';

import { ProfileAvatar } from '../../components/ProfileAvatar';
import {
  AVATAR_SHAPES,
  getAccent,
  getPreset,
  NAME_MAX_LENGTH,
  PROFILE_PRESETS,
  ProfileFileError,
  STATUS_MAX_LENGTH,
  withAlpha,
} from '../../services/profile/profileModel';
import {
  exportProfileToFile,
  importProfileFromFile,
  readAvatarFile,
} from '../../services/profile/profileService';
import { useProfileStore } from '../../stores/profileStore';
import { setSetting, useSettingsStore } from '../../stores/settingsStore';

const DISCORD_ENABLED_SETTING = 'core.integrations.discord.enabled';

const Section: FC<{ title: string; children: ReactNode }> = ({
  title,
  children,
}) => (
  <section className="flex flex-col gap-3">
    <h2 className="text-lg font-bold">{title}</h2>
    {children}
  </section>
);

const ToggleRow: FC<{
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  testId: string;
}> = ({ title, description, checked, disabled, onChange, testId }) => (
  <div
    className={cn(
      'surface-muted border-border flex items-center justify-between gap-4 rounded-md border-(length:--border-width) px-4 py-3',
      disabled && 'opacity-50',
    )}
  >
    <div className="flex min-w-0 flex-col">
      <span className="text-sm font-bold">{title}</span>
      <span className="text-xs opacity-70">{description}</span>
    </div>
    <Toggle
      checked={checked}
      disabled={disabled}
      label={title}
      onChange={onChange}
      data-testid={testId}
    />
  </div>
);

export const Profile: FC = () => {
  const { t } = useTranslation('profile');
  const profile = useProfileStore((state) => state.profile);
  const integrations = useProfileStore((state) => state.integrations);
  const { updateProfile, replaceProfile, resetProfile, updateIntegrations } =
    useProfileStore();
  const discordEnabled = useSettingsStore(
    (state) => state.getValue(DISCORD_ENABLED_SETTING) === true,
  );

  const [name, setName] = useState(profile.name);
  const [status, setStatus] = useState(profile.status);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Импорт и сброс меняют профиль снаружи: подтягиваем поля ввода.
  useEffect(() => {
    setName(profile.name);
    setStatus(profile.status);
  }, [profile.name, profile.status]);

  const accent = getAccent(profile);
  const preset = getPreset(profile.presetId);
  const displayName = profile.name.trim() || t('defaultName');

  const commitText = () => {
    const next = { name: name.trim(), status: status.trim() };
    if (next.name !== profile.name || next.status !== profile.status) {
      void updateProfile(next);
    }
  };

  const handleAvatarFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    try {
      await updateProfile({ avatarDataUrl: await readAvatarFile(file) });
    } catch {
      toast.error(t('toast.avatarFailed'));
    }
  };

  const handleExport = async () => {
    try {
      if (await exportProfileToFile(profile)) {
        toast.success(t('toast.exported'));
      }
    } catch {
      toast.error(t('toast.exportFailed'));
    }
  };

  const handleImport = async () => {
    try {
      const imported = await importProfileFromFile();
      if (imported) {
        await replaceProfile(imported);
        toast.success(t('toast.imported'));
      }
    } catch (error) {
      toast.error(
        error instanceof ProfileFileError && error.code === 'newer'
          ? t('toast.importNewer')
          : t('toast.importFailed'),
      );
    }
  };

  const handleReset = async () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    await resetProfile();
  };

  return (
    <ViewShell title={t('title')}>
      <div className="flex w-full flex-col items-center overflow-hidden">
        <ScrollableArea className="max-w-[696px] min-w-[300px] flex-1 overflow-hidden">
          <div className="flex flex-col gap-8 px-2 pb-10">
            <div
              data-testid="profile-hero"
              className="border-border overflow-hidden rounded-md border-(length:--border-width)"
            >
              <motion.div
                key={profile.presetId}
                className="h-28"
                style={{
                  backgroundImage: `linear-gradient(120deg, ${preset.from}, ${accent}, ${preset.to}, ${preset.from})`,
                  backgroundSize: '300% 300%',
                }}
                initial={{ opacity: 0.4, backgroundPosition: '0% 50%' }}
                animate={{
                  opacity: 1,
                  backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'],
                }}
                transition={{
                  opacity: { duration: 0.4 },
                  backgroundPosition: {
                    duration: 14,
                    repeat: Infinity,
                    ease: 'linear',
                  },
                }}
              />
              <div className="surface-muted flex items-end gap-4 px-5 pb-4">
                <div className="-mt-10">
                  <ProfileAvatar profile={profile} size={88} glow />
                </div>
                <div className="flex min-w-0 flex-col pt-3">
                  <span className="truncate text-2xl font-bold">
                    {displayName}
                  </span>
                  <span className="truncate text-sm opacity-70">
                    {profile.status || t('hero.local')}
                  </span>
                </div>
              </div>
            </div>

            <Section title={t('about.title')}>
              <label className="flex flex-col gap-1 text-sm">
                <span className="opacity-70">{t('about.name')}</span>
                <Input
                  value={name}
                  maxLength={NAME_MAX_LENGTH}
                  placeholder={t('defaultName')}
                  onChange={(event) => setName(event.target.value)}
                  onBlur={commitText}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.currentTarget.blur();
                    }
                  }}
                  data-testid="profile-name-input"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="opacity-70">{t('about.status')}</span>
                <Input
                  value={status}
                  maxLength={STATUS_MAX_LENGTH}
                  placeholder={t('about.statusPlaceholder')}
                  onChange={(event) => setStatus(event.target.value)}
                  onBlur={commitText}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.currentTarget.blur();
                    }
                  }}
                  data-testid="profile-status-input"
                />
              </label>
            </Section>

            <Section title={t('avatar.title')}>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarFile}
                  data-testid="profile-avatar-input"
                />
                <Button
                  variant="tertiary"
                  size="xs"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImageIcon size={16} className="mr-1" />
                  {t('avatar.choose')}
                </Button>
                {profile.avatarDataUrl && (
                  <Button
                    variant="tertiary"
                    size="xs"
                    onClick={() =>
                      void updateProfile({ avatarDataUrl: undefined })
                    }
                  >
                    {t('avatar.remove')}
                  </Button>
                )}
              </div>
              <div className="flex flex-wrap gap-3">
                {AVATAR_SHAPES.map((shape) => (
                  <button
                    key={shape}
                    type="button"
                    onClick={() => void updateProfile({ shape })}
                    aria-pressed={profile.shape === shape}
                    data-testid={`profile-shape-${shape}`}
                    className={cn(
                      'surface-muted flex cursor-pointer items-center gap-2 rounded-md border-(length:--border-width) px-3 py-2 text-sm transition-colors',
                      profile.shape === shape
                        ? 'border-border font-bold'
                        : 'border-transparent opacity-70 hover:opacity-100',
                    )}
                    style={
                      profile.shape === shape
                        ? { borderColor: accent }
                        : undefined
                    }
                  >
                    <ProfileAvatar
                      profile={{ ...profile, shape, avatarDataUrl: undefined }}
                      size={24}
                    />
                    {t(`avatar.shape.${shape}`)}
                  </button>
                ))}
              </div>
            </Section>

            <Section title={t('appearance.title')}>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {PROFILE_PRESETS.map((item) => {
                  const selected = item.id === profile.presetId;
                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      onClick={() =>
                        void updateProfile({
                          presetId: item.id,
                          accentOverride: undefined,
                        })
                      }
                      aria-pressed={selected}
                      data-testid={`profile-preset-${item.id}`}
                      className="border-border surface-muted flex cursor-pointer flex-col gap-2 overflow-hidden rounded-md border-(length:--border-width) p-2 text-left text-sm"
                      style={
                        selected
                          ? {
                              borderColor: item.accent,
                              boxShadow: `0 0 14px ${withAlpha(item.accent, 0.45)}`,
                            }
                          : undefined
                      }
                    >
                      <span
                        className="h-10 w-full rounded"
                        style={{
                          backgroundImage: `linear-gradient(120deg, ${item.from}, ${item.accent}, ${item.to})`,
                        }}
                      />
                      <span className={selected ? 'font-bold' : undefined}>
                        {t(`presets.${item.id}`)}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-sm">
                <label className="flex items-center gap-2">
                  <span className="opacity-70">{t('appearance.accent')}</span>
                  <input
                    type="color"
                    value={accent}
                    onChange={(event) =>
                      void updateProfile({ accentOverride: event.target.value })
                    }
                    className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent p-0"
                    data-testid="profile-accent-input"
                  />
                </label>
                {profile.accentOverride && (
                  <Button
                    variant="tertiary"
                    size="xs"
                    onClick={() =>
                      void updateProfile({ accentOverride: undefined })
                    }
                  >
                    <RotateCcwIcon size={14} className="mr-1" />
                    {t('appearance.resetAccent')}
                  </Button>
                )}
              </div>
            </Section>

            <Section title={t('integrations.title')}>
              <ToggleRow
                title={t('integrations.discord.title')}
                description={t('integrations.discord.description')}
                checked={discordEnabled}
                onChange={(value) =>
                  void setSetting(DISCORD_ENABLED_SETTING, value)
                }
                testId="profile-discord-toggle"
              />
              <ToggleRow
                title={t('integrations.artwork.title')}
                description={t('integrations.artwork.description')}
                checked={integrations.discordArtwork}
                disabled={!discordEnabled}
                onChange={(value) =>
                  void updateIntegrations({ discordArtwork: value })
                }
                testId="profile-discord-artwork-toggle"
              />
              <ToggleRow
                title={t('integrations.media.title')}
                description={t('integrations.media.description')}
                checked={integrations.mediaSession}
                onChange={(value) =>
                  void updateIntegrations({ mediaSession: value })
                }
                testId="profile-media-session-toggle"
              />
            </Section>

            <Section title={t('data.title')}>
              <p className="text-sm opacity-70">{t('data.description')}</p>
              <div className="flex flex-wrap gap-3">
                <Button variant="tertiary" size="xs" onClick={handleExport}>
                  <DownloadIcon size={16} className="mr-1" />
                  {t('data.export')}
                </Button>
                <Button variant="tertiary" size="xs" onClick={handleImport}>
                  <UploadIcon size={16} className="mr-1" />
                  {t('data.import')}
                </Button>
                <Button
                  variant="tertiary"
                  size="xs"
                  onClick={handleReset}
                  onBlur={() => setConfirmReset(false)}
                  data-testid="profile-reset"
                >
                  <Trash2Icon size={16} className="mr-1" />
                  {confirmReset ? t('data.resetConfirm') : t('data.reset')}
                </Button>
              </div>
            </Section>
          </div>
        </ScrollableArea>
      </div>
    </ViewShell>
  );
};
