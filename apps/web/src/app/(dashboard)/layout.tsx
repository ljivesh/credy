import { SidebarWrapper } from '@/app/_components/sidebar/sidebar-wrapper';
import { Separator } from '@/app/_components/ui/separator';
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/app/_components/ui/sidebar';
import { auth } from '@/lib/auth';
import { headers } from 'next/headers';
import AuthPopup from '../_components/auth/auth-popup';
import { AppBreadcrumbs } from '../_components/navigation/breadcrumbs';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  //get the user session data to know if the user is logged in
  const sessionData = await auth.api.getSession({
    headers: await headers(),
  });

  return (
    <>
      {/* Only render AuthPopup when necessary */}
      {!sessionData && <AuthPopup />}

      <SidebarProvider>
        <SidebarWrapper />
        <SidebarInset>
          <header className="flex h-16 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-[[data-collapsible=icon]]/sidebar-wrapper:h-12">
            <div className="flex items-center gap-2 px-4">
              <SidebarTrigger className="-ml-1" />
              <Separator orientation="vertical" className="mr-2 h-4" />
              <AppBreadcrumbs />
            </div>
          </header>
          <div className="container p-4">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </>
  );
}
