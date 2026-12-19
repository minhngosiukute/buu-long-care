import { useState } from 'react';

interface LogoProps {
  src?: string;
  alt: string;
  className?: string;
  sizeClass?: string;
}

/**
 * Logo Hội Nam Y mặc định — nền trong suốt hoàn toàn, KHÔNG có khung vuông màu xanh.
 */
export function DefaultNamYLogo({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg
      width="120"
      height="120"
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Logo Hội Nam Y"
    >
      {/* Vòng tròn mảnh tinh tế, nền trong suốt */}
      <circle cx="60" cy="60" r="54" stroke="#0F6B5D" strokeWidth="2.4" />
      <circle cx="60" cy="60" r="47" stroke="#B47B2B" strokeWidth="1" strokeDasharray="3 2.5" />

      {/* Đài sen Nam Y cách điệu */}
      <path
        d="M60 22C66 32 71 42 71 54C71 65 65 72 60 76C55 72 49 65 49 54C49 42 54 32 60 22Z"
        stroke="#0F6B5D"
        strokeWidth="2.2"
        fill="#0F6B5D"
        fillOpacity="0.1"
      />
      <path
        d="M60 76C48 72 34 65 28 52C38 51 47 55 54 63"
        stroke="#0F6B5D"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M60 76C72 72 86 65 92 52C82 51 73 55 66 63"
        stroke="#0F6B5D"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Lá thảo dược & chữ thập y tế nhỏ thanh thoát */}
      <path d="M60 40V58" stroke="#B47B2B" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M51 49H69" stroke="#B47B2B" strokeWidth="2.2" strokeLinecap="round" />

      {/* Cuống lá / gợn sóng dưới */}
      <path
        d="M36 81C45 86 52 88 60 88C68 88 75 86 84 81"
        stroke="#B47B2B"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <text
        x="60"
        y="100"
        textAnchor="middle"
        fill="#0F6B5D"
        fontSize="10.5"
        fontWeight="700"
        fontFamily="'Be Vietnam Pro', sans-serif"
        letterSpacing="1.2"
      >
        NAM Y
      </text>
    </svg>
  );
}

/**
 * Logo đơn vị Phòng CSSK - Chùa Bửu Long mặc định — nền trong suốt thanh nhã.
 */
export function DefaultBuuLongLogo({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg
      width="120"
      height="120"
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Logo Phòng Chăm sóc Sức khỏe Chùa Bửu Long"
    >
      <circle cx="60" cy="60" r="54" stroke="#B47B2B" strokeWidth="2.4" />
      <circle cx="60" cy="60" r="47" stroke="#0F6B5D" strokeWidth="1" />

      {/* Bảo tháp / mái chùa thanh thoát cách điệu */}
      <path d="M60 20L64 31H56L60 20Z" fill="#B47B2B" />
      <path d="M52 34H68L72 43H48L52 34Z" stroke="#B47B2B" strokeWidth="1.9" fill="#B47B2B" fillOpacity="0.12" />
      <path d="M44 46H76L80 56H40L44 46Z" stroke="#0F6B5D" strokeWidth="1.9" fill="#0F6B5D" fillOpacity="0.08" />

      {/* Đóa sen nâng đỡ */}
      <path
        d="M60 60C64 66 66 72 60 80C54 72 56 66 60 60Z"
        fill="#0F6B5D"
        fillOpacity="0.2"
        stroke="#0F6B5D"
        strokeWidth="1.8"
      />
      <path
        d="M60 80C49 78 39 73 34 64C43 63 51 67 56 74"
        stroke="#B47B2B"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M60 80C71 78 81 73 86 64C77 63 69 67 64 74"
        stroke="#B47B2B"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text
        x="60"
        y="99"
        textAnchor="middle"
        fill="#8A5A1A"
        fontSize="9.2"
        fontWeight="700"
        fontFamily="'Be Vietnam Pro', sans-serif"
        letterSpacing="0.8"
      >
        BỬU LONG
      </text>
    </svg>
  );
}

/**
 * Hiển thị Logo trái (Hội Nam Y) — luôn giữ nền trong suốt, KHÔNG bao khung vuông xanh.
 */
export function LeftOrgLogo({ src, alt, className = 'w-14 h-14' }: LogoProps) {
  const [errored, setErrored] = useState(false);
  if (src && !errored) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setErrored(true)}
        className={`${className} object-contain bg-transparent`}
      />
    );
  }
  return <DefaultNamYLogo className={className} />;
}

/**
 * Hiển thị Logo phải (Đơn vị) — nền trong suốt thanh nhã.
 */
export function RightOrgLogo({ src, alt, className = 'w-14 h-14' }: LogoProps) {
  const [errored, setErrored] = useState(false);
  if (src && !errored) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setErrored(true)}
        className={`${className} object-contain bg-transparent`}
      />
    );
  }
  return <DefaultBuuLongLogo className={className} />;
}
