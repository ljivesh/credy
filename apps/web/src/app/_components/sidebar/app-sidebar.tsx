'use client';

import { isAdmin } from '@credy/schemas';
import {
  AiChat02Icon,
  BankIcon,
  BrushIcon,
  Calculator01Icon,
  FolderLibraryIcon,
  Home02Icon,
  type HugeiconsIcon,
  Settings02Icon,
  TestTube01Icon,
} from 'hugeicons-react';
import type React from 'react';
import { useEffect, useState } from 'react';
import { NavMain } from '@/app/_components/sidebar/nav-main';
import { NavUser } from '@/app/_components/sidebar/nav-user';
import { UtilityBtns } from '@/app/_components/sidebar/utility-btns';
import BlurFade from '@/app/_components/ui/blur-fade';
import { Separator } from '@/app/_components/ui/separator';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  useSidebar,
} from '@/app/_components/ui/sidebar';
import { APP_NAME } from '@/config/constants';
import { useClientSession } from '@/hooks/use-auth-session';
import { isValidUrl, titleCase } from '@/lib/utils';

// Navigation data
const navGroup2 = [
  {
    title: 'Dashboard',
    url: '/dashboard',
    icon: Home02Icon as HugeiconsIcon,
    isActive: true,
    items: [],
  },
  {
    title: 'Calculator',
    url: '/calculator',
    icon: Calculator01Icon as HugeiconsIcon,
    items: [],
  },
  {
    title: 'Scenarios',
    url: '/scenarios',
    icon: FolderLibraryIcon as HugeiconsIcon,
    items: [],
  },
  {
    title: 'Assistant',
    url: '/assistant',
    icon: AiChat02Icon as HugeiconsIcon,
    items: [],
  },
  {
    title: 'Research',
    url: '/research',
    icon: TestTube01Icon as HugeiconsIcon,
    items: [
      {
        title: 'Find Story',
        url: '/research/story',
      },
      {
        title: 'Moodboard',
        url: '/research/moodboard',
        count: 3,
      },
    ],
  },
  {
    title: 'Customers',
    url: '/write',
    icon: BrushIcon as HugeiconsIcon,
    items: [],
  },
];

// Shown to admins only. The pages are guarded on the server as well
// (src/app/(dashboard)/admin/layout.tsx).
const navAdmin = [
  {
    title: 'Lenders',
    url: '/admin/lenders',
    icon: BankIcon as HugeiconsIcon,
    items: [],
  },
];

const navGroup3 = [
  {
    title: 'Settings',
    url: '/settings',
    icon: Settings02Icon as HugeiconsIcon,
    items: [],
  },
];

export function AppSidebar(props: React.ComponentProps<typeof Sidebar>) {
  const { open, isMobile } = useSidebar();
  const { user: sessionUser } = useClientSession();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const userProfile = sessionUser
    ? {
        name: titleCase(sessionUser.name) || 'John Doe',
        email: sessionUser.email || 'john.doe@example.com',
        avatar:
          sessionUser.image && isValidUrl(sessionUser.image)
            ? sessionUser.image
            : `https://ui-avatars.com/api/?name=${
                titleCase(sessionUser.name) ?? 'John Doe'
              }`,
      }
    : null;

  return (
    <Sidebar collapsible="icon" variant="floating" {...props}>
      <SidebarHeader className="mt-3 p-2">
        <div className="mx-auto flex items-center justify-between">
          {isMobile || open ? (
            <span className="ml-2 font-bold text-2xl tracking-tight">
              {APP_NAME}
            </span>
          ) : (
            <span className="mb-4 flex size-8 items-center justify-center rounded-lg bg-primary font-bold text-primary-foreground">
              {APP_NAME[0]}
            </span>
          )}
        </div>
        {mounted && <Separator className="my-2" />}
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={navGroup2} label="Overview" />
        {isAdmin(sessionUser) && <NavMain items={navAdmin} label="Admin" />}
        <NavMain items={navGroup3} label="Settings" />
      </SidebarContent>
      {/* The footer depends on the client session, so it renders after mount */}
      {mounted && (
        <SidebarFooter className="flex flex-col gap-2">
          {userProfile && (
            <BlurFade>
              <UtilityBtns className="mb-4 flex-wrap justify-center px-1" />
              <NavUser user={userProfile} />
            </BlurFade>
          )}
        </SidebarFooter>
      )}
      <SidebarRail />
    </Sidebar>
  );
}
