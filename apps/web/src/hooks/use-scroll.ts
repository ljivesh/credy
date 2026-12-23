import { useCallback, useEffect, useState } from 'react';

export default function useScroll(threshold: number) {
  const [scrolled, setScrolled] = useState(false);

  const onScroll = useCallback(() => {
    if (typeof window !== 'undefined') {
      setScrolled(window.scrollY > threshold);
    }
  }, [threshold]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    window.addEventListener('scroll', onScroll);
    // Call onScroll only after mount to prevent hydration mismatch
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [onScroll]);

  return scrolled;
}
