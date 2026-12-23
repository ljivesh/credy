import { Moon02Icon, Sun03Icon } from 'hugeicons-react';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';
import { Button } from '../ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui/tooltip';

export interface UtilityBtnsProps {
  className?: string;
}

/** The sidebar's footer buttons. For now only the light / dark switch. */
export function UtilityBtns({ className }: UtilityBtnsProps) {
  const { theme, setTheme } = useTheme();
  const isDarkMode = theme === 'dark';

  return (
    <TooltipProvider delayDuration={50}>
      <div className={cn('flex items-center justify-center gap-4', className)}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              onClick={() => setTheme(isDarkMode ? 'light' : 'dark')}
              variant="ghost"
              size="sm"
              className="h-8 w-8 rounded-full p-0"
              aria-label={
                isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'
              }
            >
              {isDarkMode ? (
                <Sun03Icon className="h-5 w-5 text-muted-foreground transition-colors duration-200 hover:text-primary" />
              ) : (
                <Moon02Icon className="h-5 w-5 text-muted-foreground transition-colors duration-200 hover:text-primary" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">
            {isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          </TooltipContent>
        </Tooltip>
      </div>
    </TooltipProvider>
  );
}
