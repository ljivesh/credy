import * as ProgressPrimitive from '@radix-ui/react-progress';
import * as React from 'react';

import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from './tooltip';

type ProgressSegment = {
  value: number;
  color?: string;
  start?: number; // Start position as percentage
  roundedLeft?: boolean; // Whether to round the left edge
  roundedRight?: boolean; // Whether to round the right edge
  tooltip?: string; // Tooltip content for this segment
};

type Props = React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> & {
  segments: ProgressSegment[];
};

const Progress = React.forwardRef<
  React.ElementRef<typeof ProgressPrimitive.Root>,
  Props
>(({ className, segments, ...props }, ref) => {
  // Don't sort segments when start positions are provided
  const hasStartPositions = segments.some((s) => s.start !== undefined);
  const processedSegments = hasStartPositions
    ? segments
    : segments.sort((a, b) => a.value - b.value);

  return (
    <TooltipProvider delayDuration={0}>
      <ProgressPrimitive.Root
        ref={ref}
        className={cn(
          'relative h-2 w-full overflow-hidden rounded-full bg-slate-200',
          className
        )}
        {...props}
      >
        {processedSegments.map((segment, index) => {
          // Calculate rounded corners based on position
          const isAtStart = segment.start === 0;
          const isAtEnd =
            segment.start !== undefined && segment.value !== undefined
              ? segment.start + segment.value >= 99.9 // Account for floating point
              : false;

          const roundedClasses = cn(
            segment.roundedLeft !== undefined
              ? segment.roundedLeft
                ? 'rounded-l-full'
                : ''
              : isAtStart
                ? 'rounded-l-full'
                : '',
            segment.roundedRight !== undefined
              ? segment.roundedRight
                ? 'rounded-r-full'
                : ''
              : isAtEnd
                ? 'rounded-r-full'
                : ''
          );

          const segmentElement = (
            <ProgressPrimitive.Indicator
              key={index}
              className={cn(
                'absolute top-0 h-full transition-all',
                'hover:shadow-sm hover:brightness-110',
                roundedClasses,
                segment.color ? segment.color : 'bg-primary'
              )}
              style={{
                width: `${segment.value}%`,
                left: segment.start !== undefined ? `${segment.start}%` : '0%',
                zIndex: hasStartPositions
                  ? 1
                  : processedSegments.length - index,
              }}
            />
          );

          // If tooltip is provided, wrap the segment in a Tooltip
          if (segment.tooltip) {
            return (
              <Tooltip key={index}>
                <TooltipTrigger asChild>{segmentElement}</TooltipTrigger>
                <TooltipContent className="border-border bg-muted text-foreground">
                  <p>{segment.tooltip}</p>
                </TooltipContent>
              </Tooltip>
            );
          }

          return segmentElement;
        })}
      </ProgressPrimitive.Root>
    </TooltipProvider>
  );
});

Progress.displayName = 'Progress';

export { Progress };
