import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeSvgProps {
  value: string;
  size?: number;
  darkColor?: string;
  lightColor?: string;
  className?: string;
  label?: string;
}

export function QrCodeSvg({
  value,
  size = 128,
  darkColor = '#0B2E78',
  lightColor = '#FAF7F0',
  className = '',
  label,
}: QrCodeSvgProps) {
  const [svgMarkup, setSvgMarkup] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toString(value, {
      type: 'svg',
      margin: 1,
      width: size,
      color: {
        dark: darkColor,
        light: lightColor,
      },
    })
      .then((svg) => {
        if (active) {
          setSvgMarkup(svg);
        }
      })
      .catch(() => {
        if (active) {
          setSvgMarkup('');
        }
      });

    return () => {
      active = false;
    };
  }, [value, size, darkColor, lightColor]);

  return (
    <div
      role="img"
      aria-label={label ?? `QR Code untuk ${value}`}
      style={{ width: size, height: size }}
      className={`inline-flex items-center justify-center overflow-hidden rounded-lg bg-[#FAF7F0] ${className}`}
      dangerouslySetInnerHTML={svgMarkup ? { __html: svgMarkup } : undefined}
    />
  );
}
