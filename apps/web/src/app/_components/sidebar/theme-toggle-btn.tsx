'use client';
import { Button } from '@/app/_components/ui/button';
import { Moon02Icon, Sun01Icon } from 'hugeicons-react';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

//this is hidden on collapsed sidebar
export function ModeToggle() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // Update mounted state once component mounts
  useEffect(() => {
    setMounted(true);
  }, []);

  const toggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  // Default to dark theme icons during SSR
  if (!mounted) {
    return (
      <Button variant="ghost" size="icon">
        <Moon02Icon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0" />
        <Sun01Icon className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100" />
        <span className="sr-only">Toggle theme</span>
      </Button>
    );
  }

  return (
    <Button variant="ghost" size="icon" onClick={toggleTheme}>
      <Moon02Icon className="h-[1.2rem] w-[1.2rem] rotate-0 scale-100 transition-all dark:rotate-90 dark:scale-0" />
      <Sun01Icon className="absolute h-[1.2rem] w-[1.2rem] rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
      <span className="sr-only">Toggle theme</span>
    </Button>
  );
}
