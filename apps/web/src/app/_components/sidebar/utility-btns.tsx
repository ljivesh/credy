import {
  APP_NAME,
  EMAIL_REPLY_TO,
  FEEDBACK_PAGE_LINK,
  ROADMAP_PAGE_LINK,
} from '@/config/constants';
import { cn } from '@/lib/utils';
import {
  Comment01Icon,
  CustomerSupportIcon,
  Moon02Icon,
  Route02Icon,
  Sun03Icon,
} from 'hugeicons-react';
import { useTheme } from 'next-themes';
import { Button } from '../ui/button';
import { useSidebar } from '../ui/sidebar';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '../ui/tooltip';

export interface UtilityBtnsProps {
  className?: string;
}

export function UtilityBtns({ className }: UtilityBtnsProps) {
  const { theme, setTheme } = useTheme();
  const { open } = useSidebar();
  const isDarkMode = theme === 'dark';
  const hasFeedbackLink = Boolean(FEEDBACK_PAGE_LINK);
  const hasRoadmapLink = Boolean(ROADMAP_PAGE_LINK);

  const handleFeedback = () => {
    if (hasFeedbackLink) {
      window.open(FEEDBACK_PAGE_LINK, '_blank');
    }
  };

  const handleRoadmap = () => {
    if (hasRoadmapLink) {
      window.open(ROADMAP_PAGE_LINK, '_blank');
    }
  };

  const handleHelp = () => {
    const subject = `${APP_NAME}: support required on an issue`;
    const mailtoLink = `mailto:${EMAIL_REPLY_TO}?subject=${encodeURIComponent(subject)}`;
    window.open(mailtoLink, '_blank');
  };

  const handleThemeToggle = () => {
    setTheme(isDarkMode ? 'light' : 'dark');
  };

  return (
    <TooltipProvider delayDuration={50}>
      <div className={cn('flex items-center justify-center gap-4', className)}>
        {open && (
          <div className="relative p-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-block">
                  <Button
                    onClick={handleFeedback}
                    variant="ghost"
                    size="sm"
                    className={cn(
                      'h-8 w-8 rounded-full p-0',
                      !hasFeedbackLink && 'opacity-50 cursor-not-allowed'
                    )}
                    disabled={!hasFeedbackLink}
                    aria-label="Send feedback"
                  >
                    <Comment01Icon
                      className={cn(
                        'h-5 w-5 text-muted-foreground',
                        hasFeedbackLink &&
                          'hover:text-primary transition-colors duration-200'
                      )}
                    />
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent side="top">
                {hasFeedbackLink ? 'Send feedback' : 'Feedback'}
              </TooltipContent>
            </Tooltip>
          </div>
        )}

        {open && (
          <div className="relative p-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-block">
                  <Button
                    onClick={handleRoadmap}
                    variant="ghost"
                    size="sm"
                    className={cn(
                      'h-8 w-8 rounded-full p-0',
                      !hasRoadmapLink && 'opacity-50 cursor-not-allowed'
                    )}
                    disabled={!hasRoadmapLink}
                    aria-label="View roadmap"
                  >
                    <Route02Icon
                      className={cn(
                        'h-5 w-5 text-muted-foreground',
                        hasRoadmapLink &&
                          'hover:text-primary transition-colors duration-200'
                      )}
                    />
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent side="top">
                {hasRoadmapLink ? 'View roadmap' : 'Roadmap'}
              </TooltipContent>
            </Tooltip>
          </div>
        )}

        {open && (
          <div className="relative p-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-block">
                  <Button
                    onClick={handleHelp}
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 rounded-full p-0"
                    aria-label="Get help"
                  >
                    <CustomerSupportIcon className="h-5 w-5 text-muted-foreground hover:text-primary transition-colors duration-200" />
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent side="top">Get support</TooltipContent>
            </Tooltip>
          </div>
        )}

        <div className="relative p-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-block">
                <Button
                  onClick={handleThemeToggle}
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 rounded-full p-0"
                  aria-label="Toggle theme"
                >
                  {isDarkMode ? (
                    <Sun03Icon className="h-5 w-5 text-muted-foreground hover:text-primary transition-colors duration-200" />
                  ) : (
                    <Moon02Icon className="h-5 w-5 text-muted-foreground hover:text-primary transition-colors duration-200" />
                  )}
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent side="top">
              {isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </TooltipProvider>
  );
}
