'use client';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/app/_components/ui/tabs-modified';
import { DashboardSquareSettingIcon, UserAccountIcon } from 'hugeicons-react';
import { Suspense } from 'react';
import { ExternalLinks } from './ExternalLinks';
import { GeneralSettingsFormSkeleton } from './general/Skeleton';
import GeneralSettings from './general/page';
import DeleteAccount from './profile/DeleteAccount';
import ProfileSettingsSkeleton from './profile/Skeleton';
import ProfileSettings from './profile/page';

export default function Settings() {
  return (
    <div className="container p-2">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h2 className="font-bold text-3xl tracking-tight">Settings</h2>
          <p className="mt-2 text-muted-foreground">
            Manage settings and preferences.
          </p>
        </div>

        <ExternalLinks />
      </div>

      <Tabs defaultValue="general" className="space-y-4">
        <TabsList>
          <TabsTrigger value="general">
            <DashboardSquareSettingIcon className="h-5 w-5" />
            General
          </TabsTrigger>

          <TabsTrigger value="profile">
            <UserAccountIcon className="h-5 w-5" />
            Profile
          </TabsTrigger>
        </TabsList>

        <TabsContent value="general">
          <div className="rounded-2xl border-2 border-accent p-6">
            <Suspense fallback={<GeneralSettingsFormSkeleton />}>
              <GeneralSettings />
            </Suspense>
          </div>
        </TabsContent>

        <TabsContent value="profile">
          <div className="rounded-2xl border-2 border-accent p-6">
            <Suspense fallback={<ProfileSettingsSkeleton />}>
              <ProfileSettings />
            </Suspense>
          </div>

          <div className="mt-4 rounded-2xl border-2 border-accent p-6">
            <Suspense fallback={<ProfileSettingsSkeleton />}>
              <DeleteAccount />
            </Suspense>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
