'use client';

import { ArrowRight01Icon, type HugeiconsIcon } from 'hugeicons-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/app/_components/ui/collapsible';
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubItem,
} from '@/app/_components/ui/sidebar';

export function NavMain({
  items,
  label,
}: {
  items: {
    title: string;
    url: string;
    icon?: HugeiconsIcon;
    isActive?: boolean;
    count?: number;
    items?: {
      title: string;
      url: string;
      count?: number;
    }[];
  }[];
  label?: string;
}) {
  const pathname = usePathname();
  const [activeItem, setActiveItem] = useState<string>(pathname);

  useEffect(() => {
    setActiveItem(pathname);
  }, [pathname]);

  return (
    <>
      <SidebarGroup>
        <SidebarGroupLabel className="font-bold text-sidebar-primary-foreground/70 text-xs">
          {label || 'Overview'}
        </SidebarGroupLabel>
        <SidebarMenu className="text-sidebar-primary-foreground">
          {items.map((item) =>
            item.items?.length ? (
              <Collapsible key={item.title} className="group/collapsible">
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton
                      tooltip={item.title}
                      className="text-sidebar-primary-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    >
                      {item.icon && <item.icon size={20} />}
                      <span className="ml-1 font-medium text-sm">
                        {item.title}
                      </span>
                      {item.count && item.count > 0 && (
                        <span className="mr-2 ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-orange-500 font-bold text-[10px] text-white">
                          {item.count}
                        </span>
                      )}
                      <ArrowRight01Icon className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {item.items.map((subItem) => (
                        <SidebarMenuSubItem key={subItem.title}>
                          <SidebarMenuButton
                            asChild
                            tooltip={subItem.title}
                            isActive={activeItem === subItem.url}
                            onClick={() => setActiveItem(subItem.url)}
                            className="text-sidebar-primary-foreground hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground"
                          >
                            <Link href={subItem.url}>
                              <span className="font-medium text-sm">
                                {subItem.title}
                              </span>
                              {subItem.count && subItem.count > 0 && (
                                <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-orange-500 font-bold text-[10px] text-white">
                                  {subItem.count}
                                </span>
                              )}
                            </Link>
                          </SidebarMenuButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
            ) : (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  asChild
                  isActive={activeItem === item.url}
                  tooltip={item.title}
                  onClick={() => setActiveItem(item.url)}
                  className="text-sidebar-primary-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground"
                >
                  <Link href={item.url}>
                    {item.icon && <item.icon size={20} />}
                    <span className="ml-1 font-medium text-sm">
                      {item.title}
                    </span>
                    {item.count && item.count > 0 && (
                      <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-orange-500 font-bold text-[10px] text-white">
                        {item.count}
                      </span>
                    )}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )
          )}
        </SidebarMenu>
      </SidebarGroup>
    </>
  );
}
