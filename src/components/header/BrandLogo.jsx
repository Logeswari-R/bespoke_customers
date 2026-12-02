import React from 'react'

export default function BrandLogo({
  onClick,
  className = '',
  variant = 'default',
  size = 'default',
}) {
  const isDark = variant === 'dark'
  const logoSrc = isDark ? '/logo_dark.png' : '/logo.png'

  const sizeClasses =
    {
      sm: 'h-7 sm:h-8',
      default: 'h-8 sm:h-9 md:h-10',
      lg: 'h-10 sm:h-12',
    }[size] || 'h-8 sm:h-9 md:h-10'

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center cursor-pointer transition-transform hover:scale-[1.02] active:scale-[0.98] select-none ${className}`}
      aria-label="Bespoke"
    >
      <img
        src={logoSrc}
        alt="Bespoke"
        className={`${sizeClasses} w-auto object-contain shrink-0`}
      />
    </button>
  )
}
