import React from 'react';

interface BrandFlowerIconProps {
  className?: string;
  size?: number;
}

export const BrandFlowerIcon: React.FC<BrandFlowerIconProps> = ({
  className = 'w-5 h-5 text-[#E5989B]',
  size = 20,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* 8-Petal Blossom matching screenshots */}
      <circle cx="12" cy="5" r="2.8" opacity="0.95" />
      <circle cx="17" cy="7" r="2.8" opacity="0.95" />
      <circle cx="19" cy="12" r="2.8" opacity="0.95" />
      <circle cx="17" cy="17" r="2.8" opacity="0.95" />
      <circle cx="12" cy="19" r="2.8" opacity="0.95" />
      <circle cx="7" cy="17" r="2.8" opacity="0.95" />
      <circle cx="5" cy="12" r="2.8" opacity="0.95" />
      <circle cx="7" cy="7" r="2.8" opacity="0.95" />
      <circle cx="12" cy="12" r="2.6" fill="#FDFBF7" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" opacity="0.75" />
    </svg>
  );
};
