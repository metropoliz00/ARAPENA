import { useEffect, useState } from 'react';

interface BrandMarkProps {
  className?: string;
  logo?: string;
  alt?: string;
  white?: boolean;
}

export function BrandMark({
  className = 'w-7 h-7',
  logo,
  alt = 'Logo Aplikasi',
  white = false,
}: BrandMarkProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [logo]);

  const activeLogo = logo || '/assets/aistudio/image_fcb86d55.png';
  const isDefaultLogo = !logo;
  const applyWhiteFilter = white || isDefaultLogo || activeLogo === '/assets/aistudio/image_fcb86d55.png';

  if (activeLogo && !imgError) {
    return (
      <img
        src={activeLogo}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        style={applyWhiteFilter ? { filter: 'brightness(0) invert(1)' } : undefined}
        className={`${className} object-contain`}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      className={`${className} ${white ? 'text-white' : 'text-slate-700'}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M21 12V7H3v5" />
      <path d="M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7" />
      <path d="M7 15h2" />
      <path d="M11 15h6" />
    </svg>
  );
}
