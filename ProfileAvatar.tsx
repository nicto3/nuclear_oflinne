import { motion } from 'motion/react';
import { type FC } from 'react';

import { cn } from '@nuclearplayer/ui';

import {
  getAccent,
  getInitial,
  getPreset,
  withAlpha,
  type AvatarShape,
  type Profile,
} from '../services/profile/profileModel';

const SHAPE_CLASSES: Record<AvatarShape, string> = {
  circle: 'rounded-full',
  squircle: 'rounded-[30%]',
  square: 'rounded-md',
};

type ProfileAvatarProps = {
  profile: Profile;
  size?: number;
  glow?: boolean;
  interactive?: boolean;
  className?: string;
};

export const ProfileAvatar: FC<ProfileAvatarProps> = ({
  profile,
  size = 32,
  glow = false,
  interactive = false,
  className,
}) => {
  const accent = getAccent(profile);
  const preset = getPreset(profile.presetId);

  return (
    <motion.div
      data-testid="profile-avatar"
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden font-bold text-white select-none',
        SHAPE_CLASSES[profile.shape],
        className,
      )}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.42,
        background: `linear-gradient(135deg, ${preset.from}, ${preset.to})`,
        boxShadow: glow
          ? `0 0 0 2px ${accent}, 0 0 ${Math.round(size / 3)}px ${withAlpha(accent, 0.55)}`
          : `0 0 0 1.5px ${withAlpha(accent, 0.8)}`,
      }}
      whileHover={interactive ? { scale: 1.08 } : undefined}
      whileTap={interactive ? { scale: 0.94 } : undefined}
      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
    >
      {profile.avatarDataUrl ? (
        <img
          src={profile.avatarDataUrl}
          alt=""
          draggable={false}
          className="h-full w-full object-cover"
        />
      ) : (
        <span>{getInitial(profile.name)}</span>
      )}
    </motion.div>
  );
};
