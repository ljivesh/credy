'use client';
import { Button } from '@/app/_components/ui/button';
import { Skeleton } from '@/app/_components/ui/skeleton';

export default function ProfileSettingsSkeleton() {
  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Skeleton className="mb-1 h-8 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Button disabled className="w-full sm:w-auto">
          Save Changes
        </Button>
      </div>

      <div className="space-y-6">
        {/* Name fields */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <Skeleton className="h-5 w-24 sm:w-1/2" />
          <div className="grid w-full grid-cols-1 gap-4 sm:w-1/2 sm:grid-cols-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </div>

        {/* Email field */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="w-full sm:w-1/2">
            <Skeleton className="mb-2 h-5 w-32" />
            <Skeleton className="h-4 w-40" />
          </div>
          <Skeleton className="h-12 w-full sm:w-1/2" />
        </div>

        {/* Password field */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <Skeleton className="h-5 w-44 sm:w-1/2" />
          <Skeleton className="h-12 w-full sm:w-1/2" />
        </div>

        {/* Profile photo */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="w-full sm:w-1/2">
            <Skeleton className="mb-2 h-5 w-28" />
            <Skeleton className="h-4 w-48" />
          </div>
          <div className="w-full sm:w-1/2">
            <div className="relative inline-block">
              <Skeleton className="h-20 w-20 rounded-full" />
              <div className="absolute -right-1 bottom-2 z-50 rounded-full bg-white p-1 shadow-md">
                <Skeleton className="h-4 w-4 rounded-full" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
