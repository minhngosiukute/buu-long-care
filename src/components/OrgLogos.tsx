import { useEffect, useState } from 'react';

export const DEFAULT_LEFT_LOGO_URL =
  'https://lh3.googleusercontent.com/d/1oqgIJq6bi-2wcL69Sm2DqYp15i843Vwx';
export const DEFAULT_RIGHT_LOGO_URL =
  'https://lh3.googleusercontent.com/d/18mK6yeggR01r6rbGKOO9J9u3P6yJc7sW';

interface LogoProps {
  src?: string;
  alt: string;
  className?: string;
}

/**
 * Hiển thị Logo trái (Hội Nam Y) bằng thẻ <img> trực tiếp, nền trong suốt, giữ nguyên tỷ lệ.
 */
export function LeftOrgLogo({ src, alt, className = 'h-14 w-14' }: LogoProps) {
  const customSrc = src?.trim() || '';
  const [fallbackToDefault, setFallbackToDefault] = useState(false);

  useEffect(() => {
    setFallbackToDefault(false);
  }, [customSrc]);

  const activeSrc =
    customSrc && !fallbackToDefault ? customSrc : DEFAULT_LEFT_LOGO_URL;

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      decoding="async"
      onError={() => {
        if (activeSrc !== DEFAULT_LEFT_LOGO_URL) {
          setFallbackToDefault(true);
        }
      }}
      className={`${className} bg-transparent object-contain`}
    />
  );
}

/**
 * Hiển thị Logo phải (Đơn vị - Chùa Bửu Long) bằng thẻ <img> trực tiếp, nền trong suốt, giữ nguyên tỷ lệ.
 */
export function RightOrgLogo({ src, alt, className = 'h-14 w-14' }: LogoProps) {
  const customSrc = src?.trim() || '';
  const [fallbackToDefault, setFallbackToDefault] = useState(false);

  useEffect(() => {
    setFallbackToDefault(false);
  }, [customSrc]);

  const activeSrc =
    customSrc && !fallbackToDefault ? customSrc : DEFAULT_RIGHT_LOGO_URL;

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      decoding="async"
      onError={() => {
        if (activeSrc !== DEFAULT_RIGHT_LOGO_URL) {
          setFallbackToDefault(true);
        }
      }}
      className={`${className} bg-transparent object-contain`}
    />
  );
}
