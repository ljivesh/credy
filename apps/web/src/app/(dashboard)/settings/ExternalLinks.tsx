'use client';

import { Comment01Icon, Route02Icon } from 'hugeicons-react';
import { Button } from '@/app/_components/ui/button';
import { FEEDBACK_PAGE_LINK, ROADMAP_PAGE_LINK } from '@/config/constants';

export function ExternalLinks() {
  return (
    <div className="hidden items-center gap-4 md:flex">
      <Button
        variant="outline"
        onClick={() => window.open(ROADMAP_PAGE_LINK, '_blank')}
      >
        <Route02Icon className="h-5 w-5" />
        <span>Roadmap</span>
      </Button>
      <Button
        variant="outline"
        onClick={() => window.open(FEEDBACK_PAGE_LINK, '_blank')}
      >
        <Comment01Icon className="h-5 w-5" />
        <span>Feedback</span>
      </Button>
    </div>
  );
}
