// import { useState, useEffect } from "react";
// import { apiFetch } from "@/lib/api";
// import { Link, useRouterState } from "@/lib/router-compat";
// import * as LucideIcons from "lucide-react";
// import { ChevronDown, Loader2 } from "lucide-react";
// import {
//   Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
//   SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarHeader, useSidebar,
// } from "@/components/ui/sidebar";

// // ⭐ Backend ke exact response ke saath match karo
// type NavChild = {
//   key: string;
//   title: string;
//   icon: string;
//   url: string;
//   children: NavChild[];
// };

// type Branding = {
//   workspace_name: string | null;
//   logo: string | null;
// };

// type NavItem = {
//   key: string;
//   title: string;
//   icon: string;
//   url: string;
//   parent_key: string | null;
//   category: string;
//   sort_order: number;
//   children: NavItem[];
// };

// type NavGroup = {
//   key: string;
//   label: string;
//   icon: string;
//   items: NavItem[];
// };

// type MyModulesResponse = {
//   modules: NavGroup[];
// };

// export function AppSidebar() {
//   const { state } = useSidebar();
//   const collapsed = state === "collapsed";
//   const pathname = useRouterState({ select: (s) => s.location.pathname });

//   const [groups, setGroups] = useState<NavGroup[]>([]);
//   const [isLoading, setIsLoading] = useState(true);
//   const [openItems, setOpenItems] = useState<Set<string>>(new Set());
//   const [branding, setBranding] = useState<Branding>({ workspace_name: null, logo: null });

//   useEffect(() => {
//     let mounted = true;
//     apiFetch<Branding>("/api/v1/onboarding/my-branding")
//       .then((res) => { if (mounted && res) setBranding(res); })
//       .catch((err) => console.error("Failed to load branding:", err));
//     return () => { mounted = false; };
//   }, []);

//   useEffect(() => {
//     let mounted = true;
//     apiFetch<MyModulesResponse>("/api/v1/tenants/my-modules")
//       .then((res) => {
//         if (mounted) {
//           console.log("🔍 Sidebar API:", res);
//           setGroups(res?.modules || []);
//           setIsLoading(false);
//         }
//       })
//       .catch((err) => {
//         console.error("Failed to load sidebar:", err);
//         if (mounted) setIsLoading(false);
//       });
//     return () => { mounted = false; };
//   }, []);

//   // Auto-open active items
//   useEffect(() => {
//     if (!groups?.length) return;
//     const newOpen = new Set(openItems);
//     let changed = false;

//     groups.forEach(g => {
//       (g?.items || []).forEach(item => {
//         if ((item?.children || []).some(c => c.url === pathname)) {
//           if (!newOpen.has(item.key)) {
//             newOpen.add(item.key);
//             changed = true;
//           }
//         }
//       });
//     });
//     if (changed) setOpenItems(newOpen);
//   }, [pathname, groups]);

//   const toggleItem = (key: string) => {
//     setOpenItems(prev => {
//       const next = new Set(prev);
//       if (next.has(key)) next.delete(key);
//       else next.add(key);
//       return next;
//     });
//   };

//   const getIcon = (name: string) => (LucideIcons as any)[name] || LucideIcons.Circle;

//   // ⭐ Recursive render
//   const renderModule = (mod: NavItem, depth = 0): React.ReactNode => {
//     if (!mod) return null;

//     const Icon = getIcon(mod.icon || "Circle");
//     const hasChildren = (mod.children || []).length > 0;
//     const isOpen = openItems.has(mod.key);
//     const isActive = pathname === mod.url;

//     return (
//       <div key={mod.key} className={depth > 0 ? "ml-4 mt-1 border-l border-white/10 pl-2" : ""}>
//         <SidebarMenuItem>
//           {hasChildren ? (
//             <SidebarMenuButton
//               onClick={() => toggleItem(mod.key)}
//               className="h-10 w-full justify-between gap-3 rounded-lg px-3 text-[14px] text-slate-300 hover:bg-white/10"
//             >
//               <span className="flex items-center gap-3">
//                 <Icon className="h-4 w-4 shrink-0" />
//                 <span>{mod.title}</span>
//               </span>
//               <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
//             </SidebarMenuButton>
//           ) : (
//             <SidebarMenuButton
//               asChild
//               isActive={isActive}
//               className="h-10 gap-3 rounded-lg px-3 text-[14px] text-slate-300 hover:bg-white/10 data-[active=true]:bg-blue-600 data-[active=true]:text-white"
//             >
//               <Link to={mod.url || "#"}>
//                 <Icon className="h-4 w-4 shrink-0" />
//                 <span>{mod.title}</span>
//               </Link>
//             </SidebarMenuButton>
//           )}
//         </SidebarMenuItem>

//         {hasChildren && isOpen && (
//           <div className="mt-1 space-y-0.5">
//             {(mod.children || []).map(child => renderModule(child, depth + 1))}
//           </div>
//         )}
//       </div>
//     );
//   };

//   return (
//     <Sidebar
//       collapsible="icon"
//       className="**:data-[sidebar=sidebar]:bg-[linear-gradient(180deg,#0b1b45_0%,#07112b_100%)]"
//     >
//       <SidebarHeader className="border-b border-white/10 px-2 py-3">
//         <div className="flex items-center gap-3 px-1">
//           <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10">
//             <img
//               src={branding.logo || "/logo.png"}
//               alt="Logo"
//               width={32}
//               height={32}
//               className="h-8 w-8 rounded-lg object-contain"
//               onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/logo.png"; }}
//             />
//           </div>
//           {!collapsed && (
//             <div className="flex flex-col leading-tight min-w-0">
//               <span className="truncate text-[17px] font-bold text-white">
//                 {branding.workspace_name || "DigiCRM AI"}
//               </span>
//               <span className="text-[11px] uppercase tracking-[0.18em] text-slate-400">Enterprise</span>
//             </div>
//           )}
//         </div>
//       </SidebarHeader>

//       <SidebarContent className="px-2 py-2 scrollbar-thin">
//         {isLoading ? (
//           <div className="flex items-center gap-2 p-4 text-sm text-slate-400">
//             <Loader2 className="h-4 w-4 animate-spin" />
//             Loading menu...
//           </div>
//         ) : (groups || []).length === 0 ? (
//           <div className="p-4 text-sm text-slate-400">No modules found</div>
//         ) : (
//           (groups || []).map((group) => {
//             if (!group) return null;

//             const GroupIcon = getIcon(group.icon || "Layers");

//             return (
//               <SidebarGroup key={group.key} className="py-1.5">
//                 <div className="px-3 py-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
//                   <GroupIcon className="h-3 w-3" />
//                   {group.label}
//                 </div>
//                 <SidebarGroupContent>
//                   <SidebarMenu className="gap-0.5">
//                     {(group.items || []).map((item) => renderModule(item, 0))}
//                   </SidebarMenu>
//                 </SidebarGroupContent>
//               </SidebarGroup>
//             );
//           })
//         )}
//       </SidebarContent>
//     </Sidebar>
//   );
// }


///my code

// import { useState, useEffect } from "react";
// import { apiFetch } from "@/lib/api";
// import { Link, useRouterState } from "@/lib/router-compat";
// import * as LucideIcons from "lucide-react";
// import { ChevronDown, Loader2 } from "lucide-react";
// import {
//   Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
//   SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarHeader, useSidebar,
// } from "@/components/ui/sidebar";

// // ⭐ Backend ke exact response ke saath match karo
// type NavChild = {
//   key: string;
//   title: string;
//   icon: string;
//   url: string;
//   children: NavChild[];
// };

// type NavItem = {
//   key: string;
//   title: string;
//   icon: string;
//   url: string;
//   parent_key: string | null;
//   category: string;
//   sort_order: number;
//   children: NavItem[];
// };

// type NavGroup = {
//   key: string;
//   label: string;
//   icon: string;
//   items: NavItem[];
// };

// type MyModulesResponse = {
//   modules: NavGroup[];
// };

// export function AppSidebar() {
//   const { state } = useSidebar();
//   const collapsed = state === "collapsed";
//   const pathname = useRouterState({ select: (s) => s.location.pathname });

//   const [groups, setGroups] = useState<NavGroup[]>([]);
//   const [isLoading, setIsLoading] = useState(true);
//   const [openItems, setOpenItems] = useState<Set<string>>(new Set());

//   // API call
//   useEffect(() => {
//     let mounted = true;
//     apiFetch<MyModulesResponse>("/api/v1/tenants/my-modules")
//       .then((res) => {
//         if (mounted) {
//           console.log("🔍 Sidebar API:", res);
//           setGroups(res?.modules || []);
//           setIsLoading(false);
//         }
//       })
//       .catch((err) => {
//         console.error("Failed to load sidebar:", err);
//         if (mounted) setIsLoading(false);
//       });
//     return () => { mounted = false; };
//   }, []);

//   // Auto-open active items
//   useEffect(() => {
//     if (!groups?.length) return;
//     const newOpen = new Set(openItems);
//     let changed = false;

//     groups.forEach(g => {
//       (g?.items || []).forEach(item => {
//         if ((item?.children || []).some(c => c.url === pathname)) {
//           if (!newOpen.has(item.key)) {
//             newOpen.add(item.key);
//             changed = true;
//           }
//         }
//       });
//     });
//     if (changed) setOpenItems(newOpen);
//   }, [pathname, groups]);

//   const toggleItem = (key: string) => {
//     setOpenItems(prev => {
//       const next = new Set(prev);
//       if (next.has(key)) next.delete(key);
//       else next.add(key);
//       return next;
//     });
//   };

//   const getIcon = (name: string) => (LucideIcons as any)[name] || LucideIcons.Circle;

//   // ⭐ Recursive render
//   const renderModule = (mod: NavItem, depth = 0): React.ReactNode => {
//     if (!mod) return null;

//     const Icon = getIcon(mod.icon || "Circle");
//     const hasChildren = (mod.children || []).length > 0;
//     const isOpen = openItems.has(mod.key);
//     const isActive = pathname === mod.url;

//     return (
//       <div key={mod.key} className={depth > 0 ? "ml-4 mt-1 border-l border-white/10 pl-2" : ""}>
//         <SidebarMenuItem>
//           {hasChildren ? (
//             <SidebarMenuButton
//               onClick={() => toggleItem(mod.key)}
//               className="h-10 w-full justify-between gap-3 rounded-lg px-3 text-[14px] text-slate-300 hover:bg-white/10"
//             >
//               <span className="flex items-center gap-3">
//                 <Icon className="h-4 w-4 shrink-0" />
//                 <span>{mod.title}</span>
//               </span>
//               <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
//             </SidebarMenuButton>
//           ) : (
//             <SidebarMenuButton
//               asChild
//               isActive={isActive}
//               className="h-10 gap-3 rounded-lg px-3 text-[14px] text-slate-300 hover:bg-white/10 data-[active=true]:bg-blue-600 data-[active=true]:text-white"
//             >
//               <Link to={mod.url || "#"}>
//                 <Icon className="h-4 w-4 shrink-0" />
//                 <span>{mod.title}</span>
//               </Link>
//             </SidebarMenuButton>
//           )}
//         </SidebarMenuItem>

//         {hasChildren && isOpen && (
//           <div className="mt-1 space-y-0.5">
//             {(mod.children || []).map(child => renderModule(child, depth + 1))}
//           </div>
//         )}
//       </div>
//     );
//   };

//   return (
//     <Sidebar
//       collapsible="icon"
//       className="**:data-[sidebar=sidebar]:bg-[linear-gradient(180deg,#0b1b45_0%,#07112b_100%)]"
//     >
//       <SidebarHeader className="border-b border-white/10 px-2 py-3">
//         <div className="flex items-center gap-3 px-1">
//           <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10">
//             <img src="/logo.png" alt="Logo" width={32} height={32} className="h-8 w-8 rounded-lg" />
//           </div>
//           {!collapsed && (
//             <div className="flex flex-col leading-tight">
//               <span className="text-[17px] font-bold text-white">DigiCRM AI</span>
//               <span className="text-[11px] uppercase tracking-[0.18em] text-slate-400">Enterprise</span>
//             </div>
//           )}
//         </div>
//       </SidebarHeader>

//       <SidebarContent className="px-2 py-2 scrollbar-thin">
//         {isLoading ? (
//           <div className="flex items-center gap-2 p-4 text-sm text-slate-400">
//             <Loader2 className="h-4 w-4 animate-spin" />
//             Loading menu...
//           </div>
//         ) : (groups || []).length === 0 ? (
//           <div className="p-4 text-sm text-slate-400">No modules found</div>
//         ) : (
//           (groups || []).map((group) => {
//             if (!group) return null;

//             const GroupIcon = getIcon(group.icon || "Layers");

//             return (
//               <SidebarGroup key={group.key} className="py-1.5">
//                 <div className="px-3 py-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
//                   <GroupIcon className="h-3 w-3" />
//                   {group.label}
//                 </div>
//                 <SidebarGroupContent>
//                   <SidebarMenu className="gap-0.5">
//                     {(group.items || []).map((item) => renderModule(item, 0))}
//                   </SidebarMenu>
//                 </SidebarGroupContent>
//               </SidebarGroup>
//             );
//           })
//         )}
//       </SidebarContent>
//     </Sidebar>
//   );
// }













import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import { Link, useRouterState } from "@/lib/router-compat";
import { useAuth } from "@/hooks/use-auth";
import * as LucideIcons from "lucide-react";
import { ChevronDown, Loader2 } from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarHeader, useSidebar,
} from "@/components/ui/sidebar";

// ⭐ Backend ke exact response ke saath match karo
type NavChild = {
  key: string;
  title: string;
  icon: string;
  url: string;
  children: NavChild[];
};

type Branding = {
  workspace_name: string | null;
  logo: string | null;
};

type NavItem = {
  key: string;
  title: string;
  icon: string;
  url: string;
  parent_key: string | null;
  category: string;
  sort_order: number;
  children: NavItem[];
};

type NavGroup = {
  key: string;
  label: string;
  icon: string;
  items: NavItem[];
};

type MyModulesResponse = {
  modules: NavGroup[];
};

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // Added: get current user's role
  const { isSuperAdmin, isAdmin } = useAuth();

  const [groups, setGroups] = useState<NavGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [openItems, setOpenItems] = useState<Set<string>>(new Set());
  const [branding, setBranding] = useState<Branding>({ workspace_name: null, logo: null });

  useEffect(() => {
    let mounted = true;
    apiFetch<Branding>("/api/v1/onboarding/my-branding")
      .then((res) => { if (mounted && res) setBranding(res); })
      .catch((err) => console.error("Failed to load branding:", err));
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    apiFetch<MyModulesResponse>("/api/v1/tenants/my-modules")
      .then((res) => {
        if (mounted) {
          console.log("🔍 Sidebar API:", res);
          setGroups(res?.modules || []);
          setIsLoading(false);
        }
      })
      .catch((err) => {
        console.error("Failed to load sidebar:", err);
        if (mounted) setIsLoading(false);
      });
    return () => { mounted = false; };
  }, []);

  // Auto-open active items
  useEffect(() => {
    if (!groups?.length) return;
    const newOpen = new Set(openItems);
    let changed = false;

    groups.forEach(g => {
      (g?.items || []).forEach(item => {
        if ((item?.children || []).some(c => c.url === pathname)) {
          if (!newOpen.has(item.key)) {
            newOpen.add(item.key);
            changed = true;
          }
        }
      });
    });
    if (changed) setOpenItems(newOpen);
  }, [pathname, groups]);

  const toggleItem = (key: string) => {
    setOpenItems(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const getIcon = (name: string) => (LucideIcons as any)[name] || LucideIcons.Circle;

  // ⭐ Recursive render
  const renderModule = (mod: NavItem, depth = 0): React.ReactNode => {
    if (!mod) return null;

    const Icon = getIcon(mod.icon || "Circle");
    const hasChildren = (mod.children || []).length > 0;
    const isOpen = openItems.has(mod.key);
    const isActive = pathname === mod.url;

    return (
      <div key={mod.key} className={depth > 0 ? "ml-4 mt-1 border-l border-white/10 pl-2" : ""}>
        <SidebarMenuItem>
          {hasChildren ? (
            <SidebarMenuButton
              onClick={() => toggleItem(mod.key)}
              className={`h-10 w-full justify-between gap-3 rounded-lg px-3 text-[14px] text-slate-300 hover:bg-white/10 hover:text-white ${isOpen ? "bg-white/10 text-white" : ""}`}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4 shrink-0" />
                <span>{mod.title}</span>
              </span>
              <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} />
            </SidebarMenuButton>
          ) : (
            <SidebarMenuButton
              asChild
              isActive={isActive}
              className="h-10 gap-3 rounded-lg px-3 text-[14px] text-slate-300 hover:bg-white/10 hover:text-white data-[active=true]:bg-blue-600 data-[active=true]:text-white data-[active=true]:font-medium"
            >
              <Link to={mod.url || "#"}>
                <Icon className="h-4 w-4 shrink-0" />
                <span>{mod.title}</span>
              </Link>
            </SidebarMenuButton>
          )}
        </SidebarMenuItem>

        {hasChildren && isOpen && (
          <div className="mt-1 space-y-0.5">
            {(mod.children || []).map(child => renderModule(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  // Added: CMS navigation for Super Admin only
  const cmsGroup: NavGroup = {
    key: "cms",
    label: "CMS",
    icon: "PanelsTopLeft",
    items: [
      {
        key: "cms_blogs",
        title: "Blogs",
        icon: "FileText",
        url: "/settings-cms/blogs",
        parent_key: "cms",
        category: "cms",
        sort_order: 1,
        children: [],
      },
      {
        key: "cms_seo",
        title: "SEO",
        icon: "Search",
        url: "/settings-cms/seo",
        parent_key: "cms",
        category: "cms",
        sort_order: 2,
        children: [],
      },
    ],
  };

  // Added: Student form builder for Super Admin only
  const studentAdminGroup: NavGroup = {
    key: "student_admin",
    label: "Students",
    icon: "GraduationCap",
    items: [
      {
        key: "student_form_builder",
        title: "Student Forms",
        icon: "ClipboardList",
        url: "/settings-student-forms",
        parent_key: "student_admin",
        category: "students",
        sort_order: 1,
        children: [],
      },
    ],
  };

  // Modules: super admin manages the global catalog, tenant admin activates modules + orders menu
  const moduleAdminGroup: NavGroup = {
    key: "module_admin",
    label: "Modules",
    icon: "Boxes",
    items: [
      {
        key: "module_manager",
        title: "Modules",
        icon: "Boxes",
        url: "/settings-modules",
        parent_key: "module_admin",
        category: "modules",
        sort_order: 1,
        children: [],
      },
    ],
  };


  return (
    <Sidebar
      collapsible="icon"
      className="**:data-[sidebar=sidebar]:bg-[linear-gradient(180deg,#0b1b45_0%,#07112b_100%)]"
    >
      <SidebarHeader className="border-b border-white/10 px-2 py-3">
        <div className="flex items-center gap-3 px-1">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/5 ring-1 ring-white/10">
            <img
              src={branding.logo || "/logo.png"}
              alt="Logo"
              width={32}
              height={32}
              className="h-8 w-8 rounded-lg object-contain"
              onError={(e) => { (e.currentTarget as HTMLImageElement).src = "/logo.png"; }}
            />
          </div>
          {!collapsed && (
            <div className="flex flex-col leading-tight min-w-0">
              <span className="truncate text-[17px] font-bold text-white">
                {branding.workspace_name || "DigiCRM AI"}
              </span>
              <span className="text-[11px] uppercase tracking-[0.18em] text-slate-400">Enterprise</span>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2 py-2 scrollbar-thin">
        {isLoading ? (
          <div className="flex items-center gap-2 p-4 text-sm text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading menu...
          </div>
        ) : (groups || []).length === 0 && !isSuperAdmin && !isAdmin ? (
          <div className="p-4 text-sm text-slate-400">No modules found</div>
        ) : (
          <>
            {(groups || []).map((group) => {
              if (!group) return null;

              const GroupIcon = getIcon(group.icon || "Layers");

              return (
                <SidebarGroup key={group.key} className="py-1.5">
                  <div className="px-3 py-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <GroupIcon className="h-3 w-3" />
                    {group.label}
                  </div>
                  <SidebarGroupContent>
                    <SidebarMenu className="gap-0.5">
                      {(group.items || []).map((item) => renderModule(item, 0))}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              );
            })}

            {isSuperAdmin && (
              <SidebarGroup className="py-1.5">
                <div className="px-3 py-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <LucideIcons.PanelsTopLeft className="h-3 w-3" />
                  CMS
                </div>
                <SidebarGroupContent>
                  <SidebarMenu className="gap-0.5">
                    {cmsGroup.items.map((item) => renderModule(item, 0))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )}

            {isSuperAdmin && (
              <SidebarGroup className="py-1.5">
                <div className="px-3 py-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <LucideIcons.GraduationCap className="h-3 w-3" />
                  Students
                </div>
                <SidebarGroupContent>
                  <SidebarMenu className="gap-0.5">
                    {studentAdminGroup.items.map((item) => renderModule(item, 0))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )}

            {isAdmin && (
              <SidebarGroup className="py-1.5">
                <div className="px-3 py-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <LucideIcons.Boxes className="h-3 w-3" />
                  Modules
                </div>
                <SidebarGroupContent>
                  <SidebarMenu className="gap-0.5">
                    {moduleAdminGroup.items.map((item) => renderModule(item, 0))}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            )}
          </>
        )}
      </SidebarContent>
    </Sidebar>
  );
}