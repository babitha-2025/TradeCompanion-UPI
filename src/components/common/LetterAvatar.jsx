import React from 'react';
import { getAvatarColor, getInitials, getSingleInitial } from '../../utils/formatters';

/**
 * Strictly circular colored letter-initial avatar — ZERO profile photos anywhere.
 */
export default function LetterAvatar({
  name = '?',
  size = 'md',
  singleLetter = true,
  className = '',
}) {
  const letter = singleLetter ? getSingleInitial(name) : getInitials(name);
  const { bg, text } = getAvatarColor(name || letter);

  const sizeMap = {
    xs: 'w-7 h-7 text-xs',
    sm: 'w-9 h-9 text-sm',
    md: 'w-12 h-12 text-lg',
    lg: 'w-14 h-14 text-xl',
    xl: 'w-16 h-16 text-2xl',
  };

  return (
    <div
      className={`rounded-full flex items-center justify-center font-semibold select-none shrink-0 ${sizeMap[size] || sizeMap.md} ${className}`}
      style={{ backgroundColor: bg, color: text }}
      aria-label={name}
    >
      {letter}
    </div>
  );
}
