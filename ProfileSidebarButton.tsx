import { type FC } from 'react';

import { useTranslation } from '@nuclearplayer/i18n';
import { cn, Tooltip } from '@nuclearplayer/ui';

import { useProfileStore } from '../stores/profileStore';
import { useSettingsModalStore } from '../stores/settingsModalStore';
import { ProfileAvatar } from './ProfileAvatar';

type ProfileSidebarButtonProps = {
  isCompact: boolean;
};

export const ProfileSidebarButton: FC<ProfileSidebarButtonProps> = ({
  isCompact,
}) => {
  const { t } = useTranslation('profile');
  const profile = useProfileStore((state) => state.profile);
  const openSettings = useSettingsModalStore((state) => state.open);
  const name = profile.name.trim();

  return (
    <Tooltip content={name} side="right" disabled={!isCompact || !name}>
      <div
        role="button"
        tabIndex={0}
        aria-label={t('openProfile')}
        data-testid="sidebar-profile-button"
        onClick={() => openSettings('profile')}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openSettings('profile');
          }
        }}
        className="hover:bg-foreground/10 flex w-full cursor-pointer items-center overflow-hidden rounded-md border-(length:--border-width) border-transparent py-1 outline-none transition-colors"
      >
        <div className="flex size-8 shrink-0 items-center justify-center">
          <ProfileAvatar profile={profile} size={28} interactive />
        </div>
        {name && (
          <span
            className={cn(
              'ml-0.5 truncate text-sm font-semibold whitespace-nowrap transition-opacity duration-150',
              isCompact ? 'opacity-0' : 'opacity-100',
            )}
          >
            {name}
          </span>
        )}
      </div>
    </Tooltip>
  );
};
