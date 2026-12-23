'use client';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

const ThemedImage = ({
  lightSrc,
  darkSrc,
  alt,
  width,
  height,
  className,
}: {
  lightSrc: string;
  darkSrc: string;
  alt: string;
  width?: number;
  height: number;
  className?: string;
}) => {
  const { resolvedTheme, theme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // For SSR and initial render - we know app's defaultTheme is "dark" from root layout
  // We use this as an initial value to prevent the flash
  const defaultImageSrc = darkSrc;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Get the correct image src based on current state
  const src = mounted
    ? resolvedTheme === 'dark'
      ? darkSrc
      : lightSrc
    : defaultImageSrc;

  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      className={className}
    />
  );
};

export default ThemedImage;
