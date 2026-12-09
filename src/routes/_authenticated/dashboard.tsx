// import { defineRoute } from "@/lib/router-compat";
// import { useQuery } from "@/lib/react-data-client";
// import { apiFetch } from "@/lib/api";

// import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
// import { Button } from "@/components/ui/button";

// import {
//   Users,
//   DollarSign,
//   TrendingUp,
//   Target,
//   Trophy,
//   XCircle,
//   CheckSquare,
//   ArrowUpRight,
//   ArrowDownRight,
//   GripVertical,
//   EyeOff,
//   Eye,
//   RotateCcw,
//   Search,
//   Settings2,
//   LayoutDashboard,
//   BarChart3,
//   PieChart as PieChartIcon,
//   Filter,
//   Activity,
//   Workflow,
//   Medal,
// } from "lucide-react";

// import {
//   BarChart,
//   Bar,
//   PieChart,
//   Pie,
//   Cell,
//   AreaChart,
//   Area,
//   XAxis,
//   YAxis,
//   CartesianGrid,
//   Tooltip,
//   ResponsiveContainer,
//   Legend,
// } from "recharts";

// import { useEffect, useMemo, useState } from "react";

// import { useRealtimeTable } from "@/lib/use-realtime-table";

// import {
//   DndContext,
//   closestCenter,
//   KeyboardSensor,
//   PointerSensor,
//   useSensor,
//   useSensors,
//   type DragEndEvent,
// } from "@dnd-kit/core";

// import {
//   SortableContext,
//   arrayMove,
//   sortableKeyboardCoordinates,
//   useSortable,
//   horizontalListSortingStrategy,
// } from "@dnd-kit/sortable";

// import { CSS } from "@dnd-kit/utilities";

// import { GlobalSearch } from "@/components/global-search";
// import { Link } from "@/lib/router-compat";
// import { toast } from "sonner";

// export const Route = defineRoute("/_authenticated/dashboard")({
//   head: () => ({
//     meta: [{ title: "Dashboard — DigiCRM AI" }],
//   }),
//   component: Dashboard,
// });

// /* =========================================================
//    TYPES
// ========================================================= */

// type KpiData = {
//   totalLeads: number;
//   qualified: number;
//   openDeals: number;
//   won: number;
//   lost: number;
//   revenue: number;
//   pipelineValue: number;
//   avgDealSize: number;
//   conversionRate: number;
//   tasksToday: number;
//   upcomingMeetings: number;
// };

// type RevenueItem = {
//   label: string;
//   revenue: number;
//   deals?: number;
// };

// type SourceItem = {
//   name: string;
//   value: number;
// };

// type FunnelItem = {
//   stage: string;
//   value: number;
// };

// type ActivityItem = {
//   id: string | number;
//   action?: string;
//   description?: string;
//   entity_type?: string;
//   created_at?: string;
//   actor_id?: string | number;
// };

// type PipelineItem = {
//   stage: string;
//   count: number;
//   value: number;
// };

// type PerformerItem = {
//   name: string;
//   revenue: number;
//   deals?: number;
//   source?: string;
//   lead_count?: number;
// };

// type DashboardStatsResponse = {
//   total_leads?: number;
//   qualified?: number;
//   open_deals?: number;
//   won?: number;
//   lost?: number;
//   revenue?: number;
//   pipeline_value?: number;
//   avg_deal_size?: number;
//   conversion_rate?: number;
//   tasks_today?: number;
// };

// /* =========================================================
//    API HELPERS
// ========================================================= */

// function numberValue(value: unknown): number {
//   const n = Number(value);
//   return Number.isFinite(n) ? n : 0;
// }

// function stringValue(value: unknown, fallback = ""): string {
//   if (value === null || value === undefined) return fallback;
//   return String(value);
// }

// function extractArray<T = any>(response: any): T[] {
//   if (Array.isArray(response)) return response;
//   if (Array.isArray(response?.data)) return response.data;
//   if (Array.isArray(response?.results)) return response.results;
//   if (Array.isArray(response?.items)) return response.items;
//   return [];
// }

// /* =========================================================
//    FETCHERS
// ========================================================= */

// async function fetchKpis(): Promise<KpiData> {
//   const data = await apiFetch<DashboardStatsResponse>("/api/v1/dashboard/stats");

//   return {
//     totalLeads: numberValue(data.total_leads),
//     qualified: numberValue(data.qualified),
//     openDeals: numberValue(data.open_deals),
//     won: numberValue(data.won),
//     lost: numberValue(data.lost),
//     revenue: numberValue(data.revenue),
//     pipelineValue: numberValue(data.pipeline_value),
//     avgDealSize: numberValue(data.avg_deal_size),
//     conversionRate: numberValue(data.conversion_rate),
//     tasksToday: numberValue(data.tasks_today),
//     // Backend stats endpoint currently doesn't return meetings.
//     upcomingMeetings: 0,
//   };
// }

// async function fetchMonthlyRevenue(): Promise<RevenueItem[]> {
//   const response = await apiFetch<any>("/api/v1/dashboard/revenue-chart");
//   const rows = extractArray<any>(response);

//   return rows.map((item, index) => ({
//     label: stringValue(
//       item.label ?? item.month ?? item.month_name ?? item.period ?? item.name,
//       `Month ${index + 1}`
//     ),
//     revenue: numberValue(
//       item.revenue ?? item.amount ?? item.value ?? item.total_revenue
//     ),
//     deals:
//       item.deals !== undefined
//         ? numberValue(item.deals)
//         : item.deal_count !== undefined
//           ? numberValue(item.deal_count)
//           : undefined,
//   }));
// }

// async function fetchSources(): Promise<SourceItem[]> {
//   const response = await apiFetch<any>("/api/v1/dashboard/lead-sources");
//   const rows = extractArray<any>(response);

//   return rows.map((item) => ({
//     name: stringValue(item.name ?? item.source ?? item.label, "Unknown"),
//     value: numberValue(item.value ?? item.count ?? item.lead_count ?? item.total),
//   }));
// }

// async function fetchFunnel(): Promise<FunnelItem[]> {
//   const response = await apiFetch<any>("/api/v1/dashboard/funnel");

//   // Backend returns: { stages: [{ name, label, count }], total_leads, conversion_rate }
//   const rows: any[] = Array.isArray(response?.stages)
//     ? response.stages
//     : extractArray<any>(response);

//   return rows.map((item) => ({
//     stage: stringValue(item.label ?? item.stage ?? item.name, "Unknown"),
//     value: numberValue(item.count ?? item.value ?? item.lead_count ?? item.total),
//   }));
// }

// async function fetchRecentActivities(): Promise<ActivityItem[]> {
//   const response = await apiFetch<any>("/api/v1/dashboard/recent-activity");
//   const rows = extractArray<any>(response);

//   return rows.map((item, index) => ({
//     id: item.id ?? index,
//     action: item.action,
//     description:
//       item.description ?? item.message ?? item.activity ?? item.action,
//     entity_type: item.entity_type,
//     created_at: item.created_at ?? item.timestamp ?? item.date,
//     actor_id: item.actor_id,
//   }));
// }

// async function fetchPipeline(): Promise<PipelineItem[]> {
//   const response = await apiFetch<any>("/api/v1/dashboard/pipeline");
//   const rows = extractArray<any>(response);

//   return rows.map((item) => ({
//     stage: stringValue(
//       item.stage ?? item.pipeline_stage ?? item.name ?? item.label,
//       "Unknown"
//     ),
//     count: numberValue(
//       item.count ?? item.proposal_count ?? item.deal_count ?? item.total
//     ),
//     value: numberValue(
//       item.value ?? item.pipeline_value ?? item.amount ?? item.total_value
//     ),
//   }));
// }

// async function fetchTopPerformers(): Promise<PerformerItem[]> {
//   const response = await apiFetch<any>("/api/v1/dashboard/top-performers");

//   let rows: any[] = [];

//   if (Array.isArray(response)) {
//     rows = response;
//   } else if (Array.isArray(response?.top_owners)) {
//     rows = response.top_owners;
//   } else if (Array.isArray(response?.performers)) {
//     rows = response.performers;
//   } else if (Array.isArray(response?.top_performers)) {
//     rows = response.top_performers;
//   } else if (Array.isArray(response?.owners)) {
//     rows = response.owners;
//   } else {
//     rows = extractArray(response);
//   }

//   return rows.map((item, index) => ({
//     name: stringValue(
//       item.owner ??
//         item.name ??
//         item.owner_name ??
//         item.user_name ??
//         item.full_name ??
//         item.source,
//       `Performer ${index + 1}`
//     ),
//     revenue: numberValue(
//       item.revenue ?? item.total_revenue ?? item.amount ?? item.value
//     ),
//     deals:
//       item.deals !== undefined
//         ? numberValue(item.deals)
//         : item.deal_count !== undefined
//           ? numberValue(item.deal_count)
//           : undefined,
//     source: item.source ?? item.source_name,
//     lead_count:
//       item.lead_count !== undefined
//         ? numberValue(item.lead_count)
//         : item.leads !== undefined
//           ? numberValue(item.leads)
//           : item.count !== undefined
//             ? numberValue(item.count)
//             : undefined,
//   }));
// }

// /* =========================================================
//    DESIGN TOKENS (matches Leads / reference UI)
// ========================================================= */

// const CHART_RAW = [
//   "#3b82f6", // blue
//   "#10b981", // green
//   "#f97316", // orange
//   "#8b5cf6", // purple
//   "#ef4444", // red
// ];

// type Tone = "blue" | "green" | "orange" | "purple" | "red" | "amber" | "cyan";

// /**
//  * Each tone = soft gradient card + coloured border + icon circle.
//  * `solid` icons use a filled circle with a white glyph (like New / Qualified / Lost),
//  * soft icons use a tinted circle (like Total / Contacted / Won).
//  */
// const TONES: Record<
//   Tone,
//   { card: string; soft: string; solid: string; text: string }
// > = {
//   blue: {
//     card: "border-blue-500/20 bg-gradient-to-br from-blue-500/10 via-blue-500/[0.03] to-transparent",
//     soft: "bg-blue-500/15 text-blue-500",
//     solid: "bg-blue-500 text-white",
//     text: "text-blue-500",
//   },
//   green: {
//     card: "border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-emerald-500/[0.03] to-transparent",
//     soft: "bg-emerald-500/15 text-emerald-500",
//     solid: "bg-emerald-500 text-white",
//     text: "text-emerald-500",
//   },
//   orange: {
//     card: "border-orange-500/20 bg-gradient-to-br from-orange-500/10 via-orange-500/[0.03] to-transparent",
//     soft: "bg-orange-500/15 text-orange-500",
//     solid: "bg-orange-500 text-white",
//     text: "text-orange-500",
//   },
//   purple: {
//     card: "border-violet-500/20 bg-gradient-to-br from-violet-500/10 via-violet-500/[0.03] to-transparent",
//     soft: "bg-violet-500/15 text-violet-500",
//     solid: "bg-violet-500 text-white",
//     text: "text-violet-500",
//   },
//   red: {
//     card: "border-red-500/20 bg-gradient-to-br from-red-500/10 via-red-500/[0.03] to-transparent",
//     soft: "bg-red-500/15 text-red-500",
//     solid: "bg-red-500 text-white",
//     text: "text-red-500",
//   },
//   amber: {
//     card: "border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-amber-500/[0.03] to-transparent",
//     soft: "bg-amber-500/15 text-amber-500",
//     solid: "bg-amber-500 text-white",
//     text: "text-amber-500",
//   },
//   cyan: {
//     card: "border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 via-cyan-500/[0.03] to-transparent",
//     soft: "bg-cyan-500/15 text-cyan-500",
//     solid: "bg-cyan-500 text-white",
//     text: "text-cyan-500",
//   },
// };

// const PANEL = "rounded-2xl border border-border/60 bg-card shadow-sm";

// const AVATAR_TONES = [
//   "bg-blue-500/15 text-blue-600 dark:text-blue-400",
//   "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
//   "bg-orange-500/15 text-orange-600 dark:text-orange-400",
//   "bg-violet-500/15 text-violet-600 dark:text-violet-400",
//   "bg-rose-500/15 text-rose-600 dark:text-rose-400",
//   "bg-amber-500/15 text-amber-600 dark:text-amber-400",
// ];

// function avatarTone(name: string) {
//   let h = 0;
//   for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
//   return AVATAR_TONES[h % AVATAR_TONES.length];
// }

// const PIPELINE_TONES: Tone[] = ["blue", "cyan", "purple", "orange", "amber", "green"];

// const tooltipStyle = {
//   background: "var(--popover)",
//   border: "1px solid var(--border)",
//   borderRadius: 12,
//   color: "var(--popover-foreground)",
//   boxShadow: "0 8px 24px -8px rgb(0 0 0 / 0.25)",
// };

// /* =========================================================
//    FORMATTERS
// ========================================================= */

// // function formatCurrency(n: number) {
// //   return new Intl.NumberFormat("en-US", {
// //     style: "currency",
// //     currency: "USD",
// //     maximumFractionDigits: 0,
// //   }).format(n);
// // }

// function formatCurrency(n: number) {
//   if (!Number.isFinite(n)) return "£0";
//   return `£${n.toLocaleString("en-GB", { maximumFractionDigits: 0 })}`;
// }

// function formatStage(stage: string) {
//   return stage.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
// }

// /* =========================================================
//    SECTION HEADER (icon tile + title)
// ========================================================= */

// function SectionTitle({
//   icon: Icon,
//   title,
//   tone = "blue",
// }: {
//   icon: React.ComponentType<{ className?: string }>;
//   title: string;
//   tone?: Tone;
// }) {
//   return (
//     <div className="flex items-center gap-3">
//       <div
//         className={`h-9 w-9 rounded-xl flex items-center justify-center ${TONES[tone].soft}`}
//       >
//         <Icon className="h-4 w-4" />
//       </div>
//       <CardTitle className="text-base font-semibold">{title}</CardTitle>
//     </div>
//   );
// }

// /* =========================================================
//    KPI CARD
// ========================================================= */

// function KpiCard({
//   title,
//   value,
//   hint,
//   icon: Icon,
//   trend,
//   tone = "blue",
//   solid = false,
// }: {
//   title: string;
//   value: string;
//   hint?: string;
//   icon: React.ComponentType<{ className?: string }>;
//   trend?: { dir: "up" | "down"; value: string };
//   tone?: Tone;
//   solid?: boolean;
// }) {
//   const t = TONES[tone];

//   return (
//     <div
//       className={`rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-lg ${t.card}`}
//     >
//       <div className="flex items-center gap-3">
//         <div
//           className={`h-12 w-12 shrink-0 rounded-full flex items-center justify-center ${
//             solid ? t.solid : t.soft
//           }`}
//         >
//           <Icon className="h-5 w-5" />
//         </div>

//         <div className="min-w-0">
//           <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground font-medium">
//             {title}
//           </p>

//           <p
//             className="text-2xl font-bold mt-0.5 truncate"
//             style={{ fontFamily: "var(--font-display)" }}
//           >
//             {value}
//           </p>

//           {hint && (
//             <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>
//           )}
//         </div>
//       </div>

//       {trend && (
//         <div className="mt-3 flex items-center gap-1 text-xs">
//           {trend.dir === "up" ? (
//             <ArrowUpRight className="h-3 w-3 text-emerald-500" />
//           ) : (
//             <ArrowDownRight className="h-3 w-3 text-red-500" />
//           )}
//           <span className={trend.dir === "up" ? "text-emerald-500" : "text-red-500"}>
//             {trend.value}
//           </span>
//           <span className="text-muted-foreground">vs last month</span>
//         </div>
//       )}
//     </div>
//   );
// }

// /* =========================================================
//    KPI WIDGETS
// ========================================================= */

// type KpiSpec = {
//   id: string;
//   title: string;
//   get: (k: KpiData | undefined) => string;
//   icon: any;
//   tone: Tone;
//   solid?: boolean;
//   to?: string;
//   search?: Record<string, string>;
// };

// const KPI_WIDGETS: KpiSpec[] = [
//   {
//     id: "totalLeads",
//     title: "Total Leads",
//     get: (k) => String(k?.totalLeads ?? 0),
//     icon: Users,
//     tone: "blue",
//     to: "/leads",
//   },
//   {
//     id: "qualified",
//     title: "Qualified",
//     get: (k) => String(k?.qualified ?? 0),
//     icon: Target,
//     tone: "purple",
//     solid: true,
//     to: "/leads",
//     search: { status: "qualified" },
//   },
//   {
//     id: "openDeals",
//     title: "Open Deals",
//     get: (k) => String(k?.openDeals ?? 0),
//     icon: TrendingUp,
//     tone: "orange",
//     to: "/pipeline",
//   },
//   {
//     id: "won",
//     title: "Won",
//     get: (k) => String(k?.won ?? 0),
//     icon: Trophy,
//     tone: "green",
//     to: "/leads",
//     search: { status: "won" },
//   },
//   {
//     id: "lost",
//     title: "Lost",
//     get: (k) => String(k?.lost ?? 0),
//     icon: XCircle,
//     tone: "red",
//     solid: true,
//     to: "/leads",
//     search: { status: "lost" },
//   },
//   {
//     id: "revenue",
//     title: "Revenue",
//     get: (k) => formatCurrency(k?.revenue ?? 0),
//     icon: DollarSign,
//     tone: "green",
//     solid: true,
//   },
//   {
//     id: "pipelineValue",
//     title: "Pipeline Value",
//     get: (k) => formatCurrency(k?.pipelineValue ?? 0),
//     icon: TrendingUp,
//     tone: "cyan",
//     to: "/pipeline",
//   },
//   {
//     id: "avgDealSize",
//     title: "Avg Deal Size",
//     get: (k) => formatCurrency(k?.avgDealSize ?? 0),
//     icon: DollarSign,
//     tone: "amber",
//   },
//   {
//     id: "conversionRate",
//     title: "Conversion",
//     get: (k) => `${(k?.conversionRate ?? 0).toFixed(1)}%`,
//     icon: Target,
//     tone: "purple",
//   },
//   {
//     id: "tasksToday",
//     title: "Tasks Today",
//     get: (k) => String(k?.tasksToday ?? 0),
//     icon: CheckSquare,
//     tone: "orange",
//     solid: true,
//     to: "/tasks",
//     search: { filter: "today" },
//   },
// ];

// /* =========================================================
//    SORTABLE KPI
// ========================================================= */

// function SortableKpi({
//   spec,
//   kpi,
//   hidden,
//   onHide,
//   editing,
// }: {
//   spec: KpiSpec;
//   kpi: KpiData | undefined;
//   hidden: boolean;
//   onHide: () => void;
//   editing: boolean;
// }) {
//   const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
//     useSortable({ id: spec.id });

//   const style = {
//     transform: CSS.Transform.toString(transform),
//     transition,
//     opacity: isDragging ? 0.5 : 1,
//   };

//   if (hidden) return null;

//   const card = (
//     <KpiCard
//       title={spec.title}
//       value={spec.get(kpi)}
//       icon={spec.icon}
//       tone={spec.tone}
//       solid={spec.solid}
//     />
//   );

//   return (
//     <div
//       ref={setNodeRef}
//       style={style}
//       className={`relative ${editing ? "ring-2 ring-primary/30 rounded-2xl" : ""}`}
//     >
//       {editing && (
//         <div className="absolute top-2 right-2 z-10 flex gap-1">
//           <button
//             {...attributes}
//             {...listeners}
//             className="h-7 w-7 rounded-lg bg-background border shadow-sm flex items-center justify-center cursor-grab active:cursor-grabbing"
//             title="Drag to reorder"
//           >
//             <GripVertical className="h-3.5 w-3.5" />
//           </button>

//           <button
//             onClick={onHide}
//             className="h-7 w-7 rounded-lg bg-background border shadow-sm flex items-center justify-center hover:bg-destructive hover:text-destructive-foreground"
//             title="Hide widget"
//           >
//             <EyeOff className="h-3.5 w-3.5" />
//           </button>
//         </div>
//       )}

//       {spec.to && !editing ? (
//         <Link
//           to={spec.to}
//           search={spec.search as never}
//           className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl"
//         >
//           {card}
//         </Link>
//       ) : (
//         card
//       )}
//     </div>
//   );
// }

// /* =========================================================
//    DASHBOARD LAYOUT PERSISTENCE (localStorage)
// ========================================================= */

// const DASHBOARD_LAYOUT_KEY = "dashboard_layout";

// type StoredLayout = {
//   order: string[];
//   hidden: string[];
// };

// function loadStoredLayout(): StoredLayout | null {
//   try {
//     const raw = localStorage.getItem(DASHBOARD_LAYOUT_KEY);
//     if (!raw) return null;

//     const parsed = JSON.parse(raw);

//     return {
//       order: Array.isArray(parsed?.order) ? parsed.order : [],
//       hidden: Array.isArray(parsed?.hidden) ? parsed.hidden : [],
//     };
//   } catch (error) {
//     console.error("Failed to read dashboard layout:", error);
//     return null;
//   }
// }

// function storeLayout(order: string[], hidden: string[]) {
//   try {
//     localStorage.setItem(DASHBOARD_LAYOUT_KEY, JSON.stringify({ order, hidden }));
//   } catch (error) {
//     console.error("Failed to save dashboard layout:", error);
//   }
// }

// /* =========================================================
//    DASHBOARD
// ========================================================= */

// function Dashboard() {
//   const [editing, setEditing] = useState(false);
//   const [searchOpen, setSearchOpen] = useState(false);
//   const [order, setOrder] = useState<string[]>(KPI_WIDGETS.map((w) => w.id));
//   const [hidden, setHidden] = useState<string[]>([]);
//   const [signupTenant, setSignupTenant] = useState<any>(null);

//   /* ---------------- API QUERIES ---------------- */

//   const { data: kpi, isError: kpiError } = useQuery({
//     queryKey: ["dashboard-stats"],
//     queryFn: fetchKpis,
//   });

//   const { data: monthly = [], isLoading: monthlyLoading } = useQuery({
//     queryKey: ["dashboard-revenue"],
//     queryFn: fetchMonthlyRevenue,
//   });

//   const { data: sources = [], isLoading: sourcesLoading } = useQuery({
//     queryKey: ["dashboard-lead-sources"],
//     queryFn: fetchSources,
//   });

//   const { data: funnel = [], isLoading: funnelLoading } = useQuery({
//     queryKey: ["dashboard-funnel"],
//     queryFn: fetchFunnel,
//   });

//   const { data: activities = [], isLoading: activitiesLoading } = useQuery({
//     queryKey: ["dashboard-activities"],
//     queryFn: fetchRecentActivities,
//   });

//   const { data: pipeline = [], isLoading: pipelineLoading } = useQuery({
//     queryKey: ["dashboard-pipeline"],
//     queryFn: fetchPipeline,
//   });

//   const { data: performers = [], isLoading: performersLoading } = useQuery({
//     queryKey: ["dashboard-top-performers"],
//     queryFn: fetchTopPerformers,
//   });

//   /* ---------------- REALTIME ---------------- */

//   useRealtimeTable("leads", [
//     ["dashboard-stats"],
//     ["dashboard-funnel"],
//     ["dashboard-lead-sources"],
//     ["dashboard-revenue"],
//     ["dashboard-pipeline"],
//   ]);

//   useRealtimeTable("tasks", [["dashboard-stats"]]);
//   useRealtimeTable("meetings", [["dashboard-stats"]]);
//   useRealtimeTable("it_tickets", [["dashboard-stats"]]);
//   useRealtimeTable("activities", [["dashboard-activities"]]);

//   /* ---------------- SIGNUP TENANT ---------------- */

//   useEffect(() => {
//     const storedTenant = sessionStorage.getItem("signup_tenant");

//     if (storedTenant) {
//       try {
//         setSignupTenant(JSON.parse(storedTenant));
//       } catch (error) {
//         console.error("Failed to read signup tenant:", error);
//       }
//     }
//   }, []);

//   /* ---------------- LOAD SAVED LAYOUT ---------------- */

//   useEffect(() => {
//     const stored = loadStoredLayout();

//     if (!stored) return;

//     if (stored.order.length > 0) {
//       setOrder(
//         stored.order
//           .filter((id) => KPI_WIDGETS.some((w) => w.id === id))
//           .concat(
//             KPI_WIDGETS.map((w) => w.id).filter((id) => !stored.order.includes(id))
//           )
//       );
//     }

//     setHidden(stored.hidden);
//   }, []);

//   const saveLayout = (nextOrder: string[], nextHidden: string[]) => {
//     storeLayout(nextOrder, nextHidden);
//   };

//   /* ---------------- DRAG / DROP ---------------- */

//   const sensors = useSensors(
//     useSensor(PointerSensor),
//     useSensor(KeyboardSensor, {
//       coordinateGetter: sortableKeyboardCoordinates,
//     })
//   );

//   const onDragEnd = (e: DragEndEvent) => {
//     const { active, over } = e;

//     if (!over || active.id === over.id) return;

//     const oldIndex = order.indexOf(String(active.id));
//     const newIndex = order.indexOf(String(over.id));

//     const next = arrayMove(order, oldIndex, newIndex);

//     setOrder(next);
//     saveLayout(next, hidden);
//   };

//   const hideWidget = (id: string) => {
//     const next = [...hidden, id];
//     setHidden(next);
//     saveLayout(order, next);
//   };

//   const showAll = () => {
//     setHidden([]);
//     saveLayout(order, []);
//   };

//   const resetLayout = () => {
//     const def = KPI_WIDGETS.map((w) => w.id);
//     setOrder(def);
//     setHidden([]);
//     saveLayout(def, []);
//   };

//   const orderedSpecs = useMemo(
//     () =>
//       order
//         .map((id) => KPI_WIDGETS.find((w) => w.id === id))
//         .filter(Boolean) as KpiSpec[],
//     [order]
//   );

//   /* ---------------- RENDER ---------------- */

//   return (
//     <div className="space-y-6">
//       {/* ================= HEADER ================= */}

//       <div className="flex items-start justify-between flex-wrap gap-4">
//         <div className="flex items-center gap-4">
//           <div className="h-14 w-14 rounded-2xl bg-blue-500/10 text-blue-500 border border-blue-500/20 flex items-center justify-center">
//             <LayoutDashboard className="h-6 w-6" />
//           </div>

//           <div>
//             <div className="flex items-center gap-3">
//               <h1
//                 className="text-3xl font-bold leading-tight"
//                 style={{ fontFamily: "var(--font-display)" }}
//               >
//                 Dashboard
//               </h1>

//               <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
//                 <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
//                 Live
//               </span>
//             </div>

//             <p className="text-muted-foreground text-sm mt-1">
//               Real-time overview of all CRM pipelines and performance.
//             </p>
//           </div>
//         </div>

//         <div className="flex items-center gap-2 flex-wrap">
//           <Button
//             variant="outline"
//             onClick={() => setSearchOpen(true)}
//             className="gap-2 rounded-xl"
//           >
//             <Search className="h-4 w-4" />
//             <span className="hidden sm:inline">Search</span>
//             <kbd className="hidden md:inline text-[10px] px-1.5 py-0.5 rounded border bg-muted">
//               ⌘K
//             </kbd>
//           </Button>

          

//           {editing && hidden.length > 0 && (
//             <Button
//               variant="outline"
//               onClick={showAll}
//               className="gap-2 rounded-xl border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
//             >
//               <Eye className="h-4 w-4" />
//               Show all ({hidden.length})
//             </Button>
//           )}

//           {editing && (
//             <Button
//               variant="outline"
//               onClick={resetLayout}
//               className="gap-2 rounded-xl border-violet-500/40 text-violet-600 dark:text-violet-400 hover:bg-violet-500/10"
//             >
//               <RotateCcw className="h-4 w-4" />
//               Reset
//             </Button>
//           )}

//           <Button
//             onClick={() => setEditing(!editing)}
//             className="gap-2 rounded-xl bg-blue-600 text-white hover:bg-blue-500 shadow-md shadow-blue-600/20"
//           >
//             <Settings2 className="h-4 w-4" />
//             {editing ? "Done" : "Customize"}
//           </Button>
//         </div>
//       </div>

//       <GlobalSearch open={searchOpen} onOpenChange={setSearchOpen} />

//       {/* ================= API ERROR ================= */}

//       {kpiError && (
//         <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4">
//           <p className="text-sm text-red-500">
//             Failed to load dashboard statistics. Please check your backend/API
//             connection.
//           </p>
//         </div>
//       )}

//       {/* ================= KPI ROW ================= */}

//       <DndContext
//         sensors={sensors}
//         collisionDetection={closestCenter}
//         onDragEnd={onDragEnd}
//       >
//         <SortableContext items={order} strategy={horizontalListSortingStrategy}>
//           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
//             {orderedSpecs.map((spec) => (
//               <SortableKpi
//                 key={spec.id}
//                 spec={spec}
//                 kpi={kpi}
//                 hidden={hidden.includes(spec.id)}
//                 onHide={() => hideWidget(spec.id)}
//                 editing={editing}
//               />
//             ))}
//           </div>
//         </SortableContext>
//       </DndContext>

//       {/* ================= MONTHLY REVENUE + LEAD SOURCES ================= */}

//       <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
//         <Card className={`lg:col-span-2 ${PANEL}`}>
//           <CardHeader>
//             <SectionTitle icon={BarChart3} title="Monthly Revenue" tone="blue" />
//           </CardHeader>

//           <CardContent>
//             <div className="h-72">
//               {monthlyLoading ? (
//                 <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
//                   Loading revenue...
//                 </div>
//               ) : (
//                 <ResponsiveContainer>
//                   <AreaChart data={monthly}>
//                     <defs>
//                       <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
//                         <stop offset="0%" stopColor={CHART_RAW[0]} stopOpacity={0.45} />
//                         <stop offset="100%" stopColor={CHART_RAW[0]} stopOpacity={0} />
//                       </linearGradient>
//                     </defs>

//                     <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />

//                     <XAxis dataKey="label" fontSize={12} tickLine={false} axisLine={false} />

//                     <YAxis
//                       fontSize={12}
//                       tickLine={false}
//                       axisLine={false}
//                       tickFormatter={(v) => `$${v / 1000}k`}
//                     />

//                     <Tooltip
//                       contentStyle={tooltipStyle}
//                       labelStyle={{ color: "var(--popover-foreground)" }}
//                       itemStyle={{ color: "var(--popover-foreground)" }}
//                       formatter={(v: number) => formatCurrency(v)}
//                     />

//                     <Area
//                       type="monotone"
//                       dataKey="revenue"
//                       stroke={CHART_RAW[0]}
//                       fill="url(#rev)"
//                       strokeWidth={2.5}
//                     />
//                   </AreaChart>
//                 </ResponsiveContainer>
//               )}
//             </div>
//           </CardContent>
//         </Card>

//         <Card className={PANEL}>
//           <CardHeader>
//             <SectionTitle icon={PieChartIcon} title="Lead Sources" tone="purple" />
//           </CardHeader>

//           <CardContent>
//             <div className="h-72">
//               {sourcesLoading ? (
//                 <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
//                   Loading sources...
//                 </div>
//               ) : sources.length === 0 ? (
//                 <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
//                   No lead source data.
//                 </div>
//               ) : (
//                 <ResponsiveContainer>
//                   <PieChart>
//                     <Pie
//                       data={sources}
//                       dataKey="value"
//                       nameKey="name"
//                       cx="50%"
//                       cy="50%"
//                       innerRadius={55}
//                       outerRadius={90}
//                       paddingAngle={3}
//                       stroke="none"
//                     >
//                       {sources.map((_, i) => (
//                         <Cell key={i} fill={CHART_RAW[i % CHART_RAW.length]} />
//                       ))}
//                     </Pie>

//                     <Tooltip
//                       contentStyle={tooltipStyle}
//                       itemStyle={{ color: "var(--popover-foreground)" }}
//                       labelStyle={{ color: "var(--popover-foreground)" }}
//                     />

//                     <Legend
//                       iconType="circle"
//                       wrapperStyle={{ fontSize: 12, color: "var(--foreground)" }}
//                     />
//                   </PieChart>
//                 </ResponsiveContainer>
//               )}
//             </div>
//           </CardContent>
//         </Card>
//       </div>

//       {/* ================= FUNNEL + RECENT ACTIVITY ================= */}

//       <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
//         <Card className={`lg:col-span-2 ${PANEL}`}>
//           <CardHeader>
//             <SectionTitle icon={Filter} title="Sales Funnel" tone="orange" />
//           </CardHeader>

//           <CardContent>
//             <div className="h-72">
//               {funnelLoading ? (
//                 <div className="h-full flex items-center justify-center text-sm text-muted-foreground">
//                   Loading funnel...
//                 </div>
//               ) : (
//                 <ResponsiveContainer>
//                   <BarChart data={funnel}>
//                     <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />

//                     <XAxis
//                       dataKey="stage"
//                       fontSize={12}
//                       tickLine={false}
//                       axisLine={false}
//                       tickFormatter={formatStage}
//                     />

//                     <YAxis fontSize={12} tickLine={false} axisLine={false} />

//                     <Tooltip
//                       cursor={{ fill: "var(--muted)", opacity: 0.4 }}
//                       contentStyle={tooltipStyle}
//                     />

//                     <Bar dataKey="value" radius={[8, 8, 0, 0]}>
//                       {funnel.map((_, i) => (
//                         <Cell key={i} fill={CHART_RAW[i % CHART_RAW.length]} />
//                       ))}
//                     </Bar>
//                   </BarChart>
//                 </ResponsiveContainer>
//               )}
//             </div>
//           </CardContent>
//         </Card>

//         <Card className={PANEL}>
//           <CardHeader>
//             <SectionTitle icon={Activity} title="Recent Activity" tone="green" />
//           </CardHeader>

//           <CardContent>
//             <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
//               {activitiesLoading ? (
//                 <p className="text-sm text-muted-foreground text-center py-8">
//                   Loading activity...
//                 </p>
//               ) : activities.length === 0 ? (
//                 <p className="text-sm text-muted-foreground text-center py-8">
//                   No activity yet.
//                 </p>
//               ) : (
//                 activities.map((a) => (
//                   <div
//                     key={a.id}
//                     className="flex gap-3 text-sm rounded-xl border border-border/50 bg-muted/30 px-3 py-2.5 hover:bg-muted/60 transition-colors"
//                   >
//                     <div className="h-2 w-2 rounded-full bg-blue-500 mt-2 shrink-0" />

//                     <div className="flex-1 min-w-0">
//                       <p className="truncate font-medium">
//                         {a.description || a.action || "Activity"}
//                       </p>

//                       {a.created_at && (
//                         <p className="text-xs text-muted-foreground mt-0.5">
//                           {new Date(a.created_at).toLocaleString()}
//                         </p>
//                       )}
//                     </div>
//                   </div>
//                 ))
//               )}
//             </div>
//           </CardContent>
//         </Card>
//       </div>

//       {/* ================= PIPELINE ================= */}

//       <Card className={PANEL}>
//         <CardHeader className="flex flex-row items-center justify-between">
//           <SectionTitle icon={Workflow} title="Pipeline Overview" tone="cyan" />

//           <Link to="/pipeline">
//             <Button
//               variant="outline"
//               size="sm"
//               className="rounded-xl border-violet-500/40 text-violet-600 dark:text-violet-400 hover:bg-violet-500/10"
//             >
//               View Pipeline
//             </Button>
//           </Link>
//         </CardHeader>

//         <CardContent>
//           {pipelineLoading ? (
//             <div className="py-10 text-center text-sm text-muted-foreground">
//               Loading pipeline...
//             </div>
//           ) : pipeline.length === 0 ? (
//             <div className="py-10 text-center text-sm text-muted-foreground">
//               No pipeline data available.
//             </div>
//           ) : (
//             <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
//               {pipeline.map((item, index) => {
//                 const tone = PIPELINE_TONES[index % PIPELINE_TONES.length];
//                 return (
//                   <div
//                     key={`${item.stage}-${index}`}
//                     className={`rounded-2xl border p-4 ${TONES[tone].card}`}
//                   >
//                     <p className="text-[11px] text-muted-foreground uppercase tracking-[0.14em] font-medium">
//                       {formatStage(item.stage)}
//                     </p>

//                     <p className="text-2xl font-bold mt-2">{item.count}</p>

//                     <p className={`text-xs mt-1 font-medium ${TONES[tone].text}`}>
//                       {formatCurrency(item.value)}
//                     </p>
//                   </div>
//                 );
//               })}
//             </div>
//           )}
//         </CardContent>
//       </Card>

//       {/* ================= TOP PERFORMERS ================= */}

//       <Card className={PANEL}>
//         <CardHeader>
//           <SectionTitle icon={Medal} title="Top Performers" tone="amber" />
//         </CardHeader>

//         <CardContent>
//           {performersLoading ? (
//             <div className="py-10 text-center text-sm text-muted-foreground">
//               Loading top performers...
//             </div>
//           ) : performers.length === 0 ? (
//             <div className="py-10 text-center text-sm text-muted-foreground">
//               No performer data available.
//             </div>
//           ) : (
//             <div className="overflow-x-auto rounded-xl border border-border/60">
//               <div className="min-w-125">
//                 <div className="grid grid-cols-4 gap-4 px-4 py-3 text-xs uppercase tracking-wide text-muted-foreground bg-muted/40 border-b border-border/60">
//                   <span>Performer</span>
//                   <span>Revenue</span>
//                   <span>Deals</span>
//                   <span>Leads</span>
//                 </div>

//                 <div className="divide-y divide-border/60">
//                   {performers.map((performer, index) => (
//                     <div
//                       key={`${performer.name}-${index}`}
//                       className="grid grid-cols-4 gap-4 px-4 py-3.5 items-center hover:bg-muted/30 transition-colors"
//                     >
//                       <div className="flex items-center gap-3 min-w-0">
//                         <div
//                           className={`h-9 w-9 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${avatarTone(
//                             performer.name
//                           )}`}
//                         >
//                           {performer.name.charAt(0).toUpperCase()}
//                         </div>

//                         <div className="min-w-0">
//                           <p className="font-medium text-sm truncate">
//                             {performer.name}
//                           </p>

//                           {performer.source && (
//                             <p className="text-xs text-muted-foreground truncate">
//                               {performer.source}
//                             </p>
//                           )}
//                         </div>
//                       </div>

//                       <p className="text-sm font-semibold">
//                         {formatCurrency(performer.revenue)}
//                       </p>

//                       <p className="text-sm">{performer.deals ?? "—"}</p>

//                       <p className="text-sm">{performer.lead_count ?? "—"}</p>
//                     </div>
//                   ))}
//                 </div>
//               </div>
//             </div>
//           )}
//         </CardContent>
//       </Card>

//       {/* ================= SIGNUP SUCCESS MODAL ================= */}

//       {signupTenant && (
//         <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
//           <div className="w-[90%] max-w-md rounded-2xl border border-border/60 bg-background p-6 shadow-2xl">
//             <div className="mb-5">
//               <h2 className="text-2xl font-bold">Welcome {signupTenant.name}! 🎉</h2>

//               <p className="mt-2 text-sm text-muted-foreground">
//                 Your CRM account has been created successfully.
//               </p>
//             </div>

//             <div className="space-y-2">
//               <label className="text-sm font-medium">Aapka Webhook URL:</label>

//               <div className="flex gap-2">
//                 <input
//                   readOnly
//                   value={signupTenant.webhook_url}
//                   className="flex-1 min-w-0 rounded-xl border bg-muted px-3 py-2 text-sm"
//                 />

//                 <Button
//                   className="rounded-xl bg-blue-600 text-white hover:bg-blue-500"
//                   onClick={() => {
//                     navigator.clipboard.writeText(signupTenant.webhook_url);
//                     toast.success("Webhook URL copied!");
//                   }}
//                 >
//                   Copy
//                 </Button>
//               </div>
//             </div>

//             <div className="mt-6 flex justify-end">
//               <Button
//                 className="rounded-xl bg-blue-600 text-white hover:bg-blue-500"
//                 onClick={() => {
//                   sessionStorage.removeItem("signup_tenant");
//                   setSignupTenant(null);
//                 }}
//               >
//                 Continue to Dashboard
//               </Button>
//             </div>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }








// import { defineRoute } from "@/lib/router-compat";
// import { useQuery } from "@/lib/react-data-client";
// import { apiFetch } from "@/lib/api";

// import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
// import { Button } from "@/components/ui/button";

// import {
//   Users,
//   TrendingUp,
//   Target,
//   FileText,
//   CheckCircle2,
//   Coins,
//   Award,
//   ArrowUpRight,
//   ArrowDownRight,
//   GripVertical,
//   EyeOff,
//   Eye,
//   RotateCcw,
//   Settings2,
//   Handshake,
//   PieChart as PieChartIcon,
//   Filter,
//   Landmark,
//   Sparkles,
//   CheckSquare,
//   ChevronRight,
//   CalendarDays,
//   Lightbulb,
//   Globe,
// } from "lucide-react";

// import {
//   PieChart,
//   Pie,
//   Cell,
//   AreaChart,
//   Area,
//   XAxis,
//   YAxis,
//   CartesianGrid,
//   Tooltip,
//   ResponsiveContainer,
// } from "recharts";

// import { useEffect, useMemo, useState } from "react";

// import { useRealtimeTable } from "@/lib/use-realtime-table";
// import { useCurrency } from "@/hooks/use-currency";

// import {
//   DndContext,
//   closestCenter,
//   KeyboardSensor,
//   PointerSensor,
//   useSensor,
//   useSensors,
//   type DragEndEvent,
// } from "@dnd-kit/core";

// import {
//   SortableContext,
//   arrayMove,
//   sortableKeyboardCoordinates,
//   useSortable,
//   horizontalListSortingStrategy,
// } from "@dnd-kit/sortable";

// import { CSS } from "@dnd-kit/utilities";

// import { Link } from "@/lib/router-compat";
// import { toast } from "sonner";

// export const Route = defineRoute("/_authenticated/dashboard")({
//   head: () => ({
//     meta: [{ title: "Dashboard — DigiCRM AI" }],
//   }),
//   component: Dashboard,
// });

// /* =========================================================
//    TYPES
// ========================================================= */

// type KpiData = {
//   totalLeads: number;
//   qualified: number;
//   openDeals: number;
//   won: number;
//   lost: number;
//   revenue: number;
//   pipelineValue: number;
//   avgDealSize: number;
//   conversionRate: number;
//   tasksToday: number;
//   upcomingMeetings: number;
//   // image-layout fields
//   applications: number;
//   approvalRate: number;
//   disbursed: number;
//   commission: number;
//   leadsChange?: number;
//   applicationsChange?: number;
//   approvedChange?: number;
//   disbursedChange?: number;
//   commissionChange?: number;
// };

// type RevenueItem = {
//   label: string;
//   revenue: number;
//   deals?: number;
// };

// type SourceItem = {
//   name: string;
//   value: number;
// };

// type FunnelItem = {
//   stage: string;
//   value: number;
// };

// type LenderItem = {
//   name: string;
//   value: number;
//   percent?: number;
// };

// type LoanTypeItem = {
//   name: string;
//   value: number;
// };

// type PerformerItem = {
//   name: string;
//   revenue: number;
//   deals?: number;
//   source?: string;
//   lead_count?: number;
//   commission?: number;
// };

// type ApplicationItem = {
//   id: string;
//   applicant: string;
//   loanType: string;
//   amount: number;
//   lender: string;
//   status: string;
//   agent: string;
//   updated?: string;
// };

// type TaskItem = {
//   id: string | number;
//   title: string;
//   badge?: string;
//   due?: string;
//   done: boolean;
// };

// type DashboardStatsResponse = {
//   total_leads?: number;
//   qualified?: number;
//   open_deals?: number;
//   won?: number;
//   lost?: number;
//   revenue?: number;
//   pipeline_value?: number;
//   avg_deal_size?: number;
//   conversion_rate?: number;
//   tasks_today?: number;
//   applications?: number;
//   disbursed?: number;
//   commission_earned?: number;
//   commission?: number;
//   leads_change?: number;
//   applications_change?: number;
//   approved_change?: number;
//   disbursed_change?: number;
//   commission_change?: number;
// };

// type Filters = {
//   days: string;
//   country: string;
//   loanType: string;
// };

// /* =========================================================
//    API HELPERS
// ========================================================= */

// function numberValue(value: unknown): number {
//   const n = Number(value);
//   return Number.isFinite(n) ? n : 0;
// }

// function optNumber(value: unknown): number | undefined {
//   if (value === null || value === undefined || value === "") return undefined;
//   const n = Number(value);
//   return Number.isFinite(n) ? n : undefined;
// }

// function stringValue(value: unknown, fallback = ""): string {
//   if (value === null || value === undefined) return fallback;
//   return String(value);
// }

// function extractArray<T = any>(response: any): T[] {
//   if (Array.isArray(response)) return response;
//   if (Array.isArray(response?.data)) return response.data;
//   if (Array.isArray(response?.results)) return response.results;
//   if (Array.isArray(response?.items)) return response.items;
//   return [];
// }

// function withParams(path: string, f: Filters) {
//   const p = new URLSearchParams();
//   if (f.days) p.set("days", f.days);
//   if (f.country && f.country !== "all") p.set("country", f.country);
//   if (f.loanType && f.loanType !== "all") p.set("loan_type", f.loanType);
//   const q = p.toString();
//   return q ? `${path}?${q}` : path;
// }

// /* =========================================================
//    FETCHERS
// ========================================================= */

// async function fetchKpis(f: Filters): Promise<KpiData> {
//   const data = await apiFetch<DashboardStatsResponse>(
//     withParams("/api/v1/dashboard/stats", f)
//   );

//   const won = numberValue(data.won);
//   const openDeals = numberValue(data.open_deals);
//   const lost = numberValue(data.lost);
//   const conversionRate = numberValue(data.conversion_rate);
//   const applications =
//     data.applications !== undefined
//       ? numberValue(data.applications)
//       : openDeals + won + lost;

//   return {
//     totalLeads: numberValue(data.total_leads),
//     qualified: numberValue(data.qualified),
//     openDeals,
//     won,
//     lost,
//     revenue: numberValue(data.revenue),
//     pipelineValue: numberValue(data.pipeline_value),
//     avgDealSize: numberValue(data.avg_deal_size),
//     conversionRate,
//     tasksToday: numberValue(data.tasks_today),
//     // Backend stats endpoint currently doesn't return meetings.
//     upcomingMeetings: 0,
//     applications,
//     approvalRate: applications > 0 ? (won / applications) * 100 : conversionRate,
//     disbursed:
//       data.disbursed !== undefined
//         ? numberValue(data.disbursed)
//         : numberValue(data.revenue),
//     commission: numberValue(data.commission_earned ?? data.commission),
//     leadsChange: optNumber(data.leads_change),
//     applicationsChange: optNumber(data.applications_change),
//     approvedChange: optNumber(data.approved_change),
//     disbursedChange: optNumber(data.disbursed_change),
//     commissionChange: optNumber(data.commission_change),
//   };
// }

// async function fetchMonthlyRevenue(f: Filters): Promise<RevenueItem[]> {
//   const response = await apiFetch<any>(
//     withParams("/api/v1/dashboard/revenue-chart", f)
//   );
//   const rows = extractArray<any>(response);

//   return rows.map((item, index) => ({
//     label: stringValue(
//       item.label ?? item.month ?? item.month_name ?? item.period ?? item.name,
//       `Month ${index + 1}`
//     ),
//     revenue: numberValue(
//       item.revenue ?? item.amount ?? item.value ?? item.total_revenue
//     ),
//     deals:
//       item.deals !== undefined
//         ? numberValue(item.deals)
//         : item.deal_count !== undefined
//           ? numberValue(item.deal_count)
//           : undefined,
//   }));
// }

// async function fetchSources(f: Filters): Promise<SourceItem[]> {
//   const response = await apiFetch<any>(
//     withParams("/api/v1/dashboard/lead-sources", f)
//   );
//   const rows = extractArray<any>(response);

//   return rows.map((item) => ({
//     name: stringValue(item.name ?? item.source ?? item.label, "Unknown"),
//     value: numberValue(item.value ?? item.count ?? item.lead_count ?? item.total),
//   }));
// }

// async function fetchFunnel(f: Filters): Promise<FunnelItem[]> {
//   const response = await apiFetch<any>(withParams("/api/v1/dashboard/funnel", f));

//   // Backend returns: { stages: [{ name, label, count }], total_leads, conversion_rate }
//   const rows: any[] = Array.isArray(response?.stages)
//     ? response.stages
//     : extractArray<any>(response);

//   return rows.map((item) => ({
//     stage: stringValue(item.label ?? item.stage ?? item.name, "Unknown"),
//     value: numberValue(item.count ?? item.value ?? item.lead_count ?? item.total),
//   }));
// }

// async function fetchTopPerformers(f: Filters): Promise<PerformerItem[]> {
//   const response = await apiFetch<any>(
//     withParams("/api/v1/dashboard/top-performers", f)
//   );

//   let rows: any[] = [];

//   if (Array.isArray(response)) {
//     rows = response;
//   } else if (Array.isArray(response?.top_owners)) {
//     rows = response.top_owners;
//   } else if (Array.isArray(response?.performers)) {
//     rows = response.performers;
//   } else if (Array.isArray(response?.top_performers)) {
//     rows = response.top_performers;
//   } else if (Array.isArray(response?.owners)) {
//     rows = response.owners;
//   } else {
//     rows = extractArray(response);
//   }

//   return rows.map((item, index) => ({
//     name: stringValue(
//       item.owner ??
//         item.name ??
//         item.owner_name ??
//         item.user_name ??
//         item.full_name ??
//         item.source,
//       `Performer ${index + 1}`
//     ),
//     revenue: numberValue(
//       item.revenue ?? item.total_revenue ?? item.amount ?? item.value
//     ),
//     deals:
//       item.deals !== undefined
//         ? numberValue(item.deals)
//         : item.deal_count !== undefined
//           ? numberValue(item.deal_count)
//           : undefined,
//     source: item.source ?? item.source_name,
//     lead_count:
//       item.lead_count !== undefined
//         ? numberValue(item.lead_count)
//         : item.leads !== undefined
//           ? numberValue(item.leads)
//           : item.count !== undefined
//             ? numberValue(item.count)
//             : undefined,
//     commission: optNumber(item.commission ?? item.commission_earned),
//   }));
// }

// /* ---- NEW endpoints (assumed). Empty state shows until backend adds them ---- */

// async function fetchLenders(f: Filters): Promise<LenderItem[]> {
//   const response = await apiFetch<any>(
//     withParams("/api/v1/dashboard/top-lenders", f)
//   );
//   return extractArray<any>(response).map((item) => ({
//     name: stringValue(item.name ?? item.lender ?? item.label, "Unknown"),
//     value: numberValue(
//       item.value ?? item.disbursed ?? item.amount ?? item.revenue ?? item.total
//     ),
//     percent: optNumber(item.percent ?? item.share),
//   }));
// }

// async function fetchLoanTypes(f: Filters): Promise<LoanTypeItem[]> {
//   const response = await apiFetch<any>(
//     withParams("/api/v1/dashboard/loan-types", f)
//   );
//   return extractArray<any>(response).map((item) => ({
//     name: stringValue(item.name ?? item.loan_type ?? item.type ?? item.label, "Other"),
//     value: numberValue(
//       item.value ?? item.disbursed ?? item.amount ?? item.count ?? item.total
//     ),
//   }));
// }

// async function fetchRecentApplications(f: Filters): Promise<ApplicationItem[]> {
//   const response = await apiFetch<any>(
//     withParams("/api/v1/dashboard/recent-applications", f)
//   );
//   return extractArray<any>(response).map((item, index) => ({
//     id: stringValue(item.app_id ?? item.reference ?? item.id, `APP-${index + 1}`),
//     applicant: stringValue(
//       item.applicant ?? item.applicant_name ?? item.customer ?? item.name,
//       "—"
//     ),
//     loanType: stringValue(item.loan_type ?? item.type, "—"),
//     amount: numberValue(item.amount ?? item.loan_amount ?? item.value),
//     lender: stringValue(item.lender ?? item.lender_name, "—"),
//     status: stringValue(item.status, "—"),
//     agent: stringValue(item.dsa ?? item.agent ?? item.owner ?? item.owner_name, "—"),
//     updated: item.updated_at ?? item.created_at ?? item.updated,
//   }));
// }

// async function fetchTasks(f: Filters): Promise<TaskItem[]> {
//   const response = await apiFetch<any>(withParams("/api/v1/dashboard/tasks", f));
//   return extractArray<any>(response).map((item, index) => ({
//     id: item.id ?? index,
//     title: stringValue(item.title ?? item.name ?? item.description, "Task"),
//     badge: item.badge ?? item.label,
//     due: item.due ?? item.due_date ?? item.due_at,
//     done: Boolean(item.done ?? item.completed),
//   }));
// }

// /* =========================================================
//    DESIGN TOKENS (matches Leads / reference UI)
// ========================================================= */

// const CHART_RAW = [
//   "#3b82f6", // blue
//   "#10b981", // green
//   "#f97316", // orange
//   "#8b5cf6", // purple
//   "#ef4444", // red
// ];

// const FUNNEL_COLORS = ["#2563eb", "#14b8a6", "#8b5cf6", "#f97316", "#22c55e", "#ef4444"];
// const DONUT_COLORS = ["#3b82f6", "#14b8a6", "#8b5cf6", "#f97316", "#94a3b8"];

// type Tone = "blue" | "green" | "orange" | "purple" | "red" | "amber" | "cyan";

// /**
//  * Each tone = soft gradient card + coloured border + icon circle.
//  * `solid` icons use a filled circle with a white glyph (like New / Qualified / Lost),
//  * soft icons use a tinted circle (like Total / Contacted / Won).
//  */
// const TONES: Record<
//   Tone,
//   { card: string; soft: string; solid: string; text: string }
// > = {
//   blue: {
//     card: "border-blue-500/20 bg-gradient-to-br from-blue-500/10 via-blue-500/[0.03] to-transparent",
//     soft: "bg-blue-500/15 text-blue-500",
//     solid: "bg-blue-500 text-white",
//     text: "text-blue-500",
//   },
//   green: {
//     card: "border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-emerald-500/[0.03] to-transparent",
//     soft: "bg-emerald-500/15 text-emerald-500",
//     solid: "bg-emerald-500 text-white",
//     text: "text-emerald-500",
//   },
//   orange: {
//     card: "border-orange-500/20 bg-gradient-to-br from-orange-500/10 via-orange-500/[0.03] to-transparent",
//     soft: "bg-orange-500/15 text-orange-500",
//     solid: "bg-orange-500 text-white",
//     text: "text-orange-500",
//   },
//   purple: {
//     card: "border-violet-500/20 bg-gradient-to-br from-violet-500/10 via-violet-500/[0.03] to-transparent",
//     soft: "bg-violet-500/15 text-violet-500",
//     solid: "bg-violet-500 text-white",
//     text: "text-violet-500",
//   },
//   red: {
//     card: "border-red-500/20 bg-gradient-to-br from-red-500/10 via-red-500/[0.03] to-transparent",
//     soft: "bg-red-500/15 text-red-500",
//     solid: "bg-red-500 text-white",
//     text: "text-red-500",
//   },
//   amber: {
//     card: "border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-amber-500/[0.03] to-transparent",
//     soft: "bg-amber-500/15 text-amber-500",
//     solid: "bg-amber-500 text-white",
//     text: "text-amber-500",
//   },
//   cyan: {
//     card: "border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 via-cyan-500/[0.03] to-transparent",
//     soft: "bg-cyan-500/15 text-cyan-500",
//     solid: "bg-cyan-500 text-white",
//     text: "text-cyan-500",
//   },
// };

// const PANEL = "rounded-2xl border border-border/60 bg-card shadow-sm";

// const AVATAR_TONES = [
//   "bg-blue-500/15 text-blue-600 dark:text-blue-400",
//   "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
//   "bg-orange-500/15 text-orange-600 dark:text-orange-400",
//   "bg-violet-500/15 text-violet-600 dark:text-violet-400",
//   "bg-rose-500/15 text-rose-600 dark:text-rose-400",
//   "bg-amber-500/15 text-amber-600 dark:text-amber-400",
// ];

// function avatarTone(name: string) {
//   let h = 0;
//   for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
//   return AVATAR_TONES[h % AVATAR_TONES.length];
// }

// function initials(name: string) {
//   const parts = name.trim().split(/\s+/).filter(Boolean);
//   if (parts.length === 0) return "?";
//   if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
//   return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
// }

// const tooltipStyle = {
//   background: "var(--popover)",
//   border: "1px solid var(--border)",
//   borderRadius: 12,
//   color: "var(--popover-foreground)",
//   boxShadow: "0 8px 24px -8px rgb(0 0 0 / 0.25)",
// };

// const SELECT_CLASS =
//   "h-10 rounded-xl border border-border/60 bg-card px-3 text-sm font-medium shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";

// /* =========================================================
//    FORMATTERS
// ========================================================= */

// // Currency formatting comes from useCurrency() (tenant currency: £, ₹, ...)
// type Money = {
//   format: (n: number | string | null | undefined) => string;
//   compact: (n: number | string | null | undefined) => string;
// };

// function formatStage(stage: string) {
//   return stage.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
// }

// function timeAgo(value?: string) {
//   if (!value) return "—";
//   const t = new Date(value).getTime();
//   if (!Number.isFinite(t)) return "—";
//   const m = Math.floor((Date.now() - t) / 60000);
//   if (m < 1) return "just now";
//   if (m < 60) return `${m} min ago`;
//   const h = Math.floor(m / 60);
//   if (h < 24) return `${h} hrs ago`;
//   return `${Math.floor(h / 24)} days ago`;
// }

// function statusClass(status: string) {
//   const s = status.toLowerCase();
//   if (s.includes("approv") || s.includes("disburs"))
//     return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400";
//   if (s.includes("review")) return "bg-blue-500/15 text-blue-600 dark:text-blue-400";
//   if (s.includes("document")) return "bg-amber-500/15 text-amber-600 dark:text-amber-400";
//   if (s.includes("progress")) return "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400";
//   if (s.includes("reject") || s.includes("declin") || s.includes("lost"))
//     return "bg-red-500/15 text-red-600 dark:text-red-400";
//   return "bg-muted text-muted-foreground";
// }

// /* =========================================================
//    UK FLAG (inline SVG, emoji flags don't render on Windows)
// ========================================================= */

// function UkFlag({ className }: { className?: string }) {
//   return (
//     <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
//       <clipPath id="uk-flag-clip">
//         <rect width="60" height="40" rx="5" />
//       </clipPath>
//       <g clipPath="url(#uk-flag-clip)">
//         <rect width="60" height="40" fill="#012169" />
//         <path d="M0,0 L60,40 M60,0 L0,40" stroke="#fff" strokeWidth="8" />
//         <path d="M0,0 L60,40 M60,0 L0,40" stroke="#C8102E" strokeWidth="3" />
//         <path d="M30,0 V40 M0,20 H60" stroke="#fff" strokeWidth="13" />
//         <path d="M30,0 V40 M0,20 H60" stroke="#C8102E" strokeWidth="7" />
//       </g>
//     </svg>
//   );
// }

// /* =========================================================
//    SECTION HEADER (icon tile + title)
// ========================================================= */

// function SectionTitle({
//   icon: Icon,
//   title,
//   subtitle,
//   tone = "blue",
// }: {
//   icon: React.ComponentType<{ className?: string }>;
//   title: string;
//   subtitle?: string;
//   tone?: Tone;
// }) {
//   return (
//     <div className="flex items-center gap-3">
//       <div
//         className={`h-9 w-9 rounded-xl flex items-center justify-center ${TONES[tone].soft}`}
//       >
//         <Icon className="h-4 w-4" />
//       </div>
//       <CardTitle className="text-base font-semibold">
//         {title}
//         {subtitle && (
//           <span className="ml-1.5 text-sm font-normal text-muted-foreground">
//             {subtitle}
//           </span>
//         )}
//       </CardTitle>
//     </div>
//   );
// }

// function ViewAll({ to }: { to: string }) {
//   return (
//     <Link to={to} className="text-xs font-medium text-blue-500 hover:underline">
//       View All
//     </Link>
//   );
// }

// function EmptyState({ text }: { text: string }) {
//   return (
//     <div className="h-full min-h-32 flex items-center justify-center text-sm text-muted-foreground text-center py-8">
//       {text}
//     </div>
//   );
// }

// /* =========================================================
//    KPI CARD
// ========================================================= */

// function KpiCard({
//   title,
//   value,
//   hint,
//   icon: Icon,
//   change,
//   tone = "blue",
//   solid = false,
// }: {
//   title: string;
//   value: string;
//   hint?: string;
//   icon: React.ComponentType<{ className?: string }>;
//   change?: number;
//   tone?: Tone;
//   solid?: boolean;
// }) {
//   const t = TONES[tone];
//   const up = (change ?? 0) >= 0;

//   return (
//     <div
//       className={`rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-lg ${t.card}`}
//     >
//       <div className="flex items-center gap-3">
//         <div
//           className={`h-12 w-12 shrink-0 rounded-xl flex items-center justify-center ${
//             solid ? t.solid : t.soft
//           }`}
//         >
//           <Icon className="h-5 w-5" />
//         </div>

//         <div className="min-w-0 flex-1">
//           <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground font-medium">
//             {title}
//           </p>

//           <div className="mt-0.5 flex items-center justify-between gap-2">
//             <p
//               className="text-2xl font-bold truncate"
//               style={{ fontFamily: "var(--font-display)" }}
//             >
//               {value}
//             </p>

//             {change !== undefined && (
//               <span
//                 className={`flex items-center gap-0.5 text-xs font-medium shrink-0 ${
//                   up ? "text-emerald-500" : "text-red-500"
//                 }`}
//               >
//                 {up ? (
//                   <ArrowUpRight className="h-3 w-3" />
//                 ) : (
//                   <ArrowDownRight className="h-3 w-3" />
//                 )}
//                 {Math.abs(change).toFixed(1)}%
//               </span>
//             )}
//           </div>

//           {hint && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
//         </div>
//       </div>
//     </div>
//   );
// }

// /* =========================================================
//    KPI WIDGETS
// ========================================================= */

// type KpiSpec = {
//   id: string;
//   title: string;
//   get: (k: KpiData | undefined, m: Money) => string;
//   hint?: (k: KpiData | undefined) => string;
//   change?: (k: KpiData | undefined) => number | undefined;
//   icon: any;
//   tone: Tone;
//   solid?: boolean;
//   to?: string;
//   search?: Record<string, string>;
// };

// const KPI_WIDGETS: KpiSpec[] = [
//   {
//     id: "totalLeads",
//     title: "Total Leads",
//     get: (k) => String(k?.totalLeads ?? 0),
//     change: (k) => k?.leadsChange,
//     icon: Users,
//     tone: "blue",
//     to: "/leads",
//   },
//   {
//     id: "applications",
//     title: "Applications",
//     get: (k) => String(k?.applications ?? 0),
//     change: (k) => k?.applicationsChange,
//     icon: FileText,
//     tone: "cyan",
//     to: "/pipeline",
//   },
//   {
//     id: "approved",
//     title: "Approved",
//     get: (k) => String(k?.won ?? 0),
//     hint: (k) => `Approval Rate: ${(k?.approvalRate ?? 0).toFixed(1)}%`,
//     change: (k) => k?.approvedChange,
//     icon: CheckCircle2,
//     tone: "green",
//     to: "/leads",
//     search: { status: "won" },
//   },
//   {
//     id: "disbursed",
//     title: "Disbursed",
//     get: (k, m) => m.compact(k?.disbursed ?? 0),
//     change: (k) => k?.disbursedChange,
//     icon: Coins,
//     tone: "orange",
//     solid: true,
//   },
//   {
//     id: "commission",
//     title: "Commission Earned",
//     get: (k, m) => m.format(k?.commission ?? 0),
//     change: (k) => k?.commissionChange,
//     icon: Award,
//     tone: "purple",
//   },
// ];

// /* =========================================================
//    SORTABLE KPI
// ========================================================= */

// function SortableKpi({
//   spec,
//   kpi,
//   hidden,
//   onHide,
//   editing,
//   money,
// }: {
//   spec: KpiSpec;
//   kpi: KpiData | undefined;
//   hidden: boolean;
//   onHide: () => void;
//   editing: boolean;
//   money: Money;
// }) {
//   const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
//     useSortable({ id: spec.id });

//   const style = {
//     transform: CSS.Transform.toString(transform),
//     transition,
//     opacity: isDragging ? 0.5 : 1,
//   };

//   if (hidden) return null;

//   const card = (
//     <KpiCard
//       title={spec.title}
//       value={spec.get(kpi, money)}
//       hint={spec.hint?.(kpi)}
//       change={spec.change?.(kpi)}
//       icon={spec.icon}
//       tone={spec.tone}
//       solid={spec.solid}
//     />
//   );

//   return (
//     <div
//       ref={setNodeRef}
//       style={style}
//       className={`relative ${editing ? "ring-2 ring-primary/30 rounded-2xl" : ""}`}
//     >
//       {editing && (
//         <div className="absolute top-2 right-2 z-10 flex gap-1">
//           <button
//             {...attributes}
//             {...listeners}
//             className="h-7 w-7 rounded-lg bg-background border shadow-sm flex items-center justify-center cursor-grab active:cursor-grabbing"
//             title="Drag to reorder"
//           >
//             <GripVertical className="h-3.5 w-3.5" />
//           </button>

//           <button
//             onClick={onHide}
//             className="h-7 w-7 rounded-lg bg-background border shadow-sm flex items-center justify-center hover:bg-destructive hover:text-destructive-foreground"
//             title="Hide widget"
//           >
//             <EyeOff className="h-3.5 w-3.5" />
//           </button>
//         </div>
//       )}

//       {spec.to && !editing ? (
//         <Link
//           to={spec.to}
//           search={spec.search as never}
//           className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl"
//         >
//           {card}
//         </Link>
//       ) : (
//         card
//       )}
//     </div>
//   );
// }

// /* =========================================================
//    FUNNEL (stacked trapezoids + legend)
// ========================================================= */

// function SalesFunnel({ data }: { data: FunnelItem[] }) {
//   const rows = data.slice(0, 6);
//   const max = Math.max(...rows.map((r) => r.value), 1);
//   const first = rows[0]?.value || 0;

//   return (
//     <div className="flex items-center gap-4">
//       <div className="flex-1 min-w-0 flex flex-col items-center gap-1.5">
//         {rows.map((r, i) => {
//           const width = Math.max(34, (r.value / max) * 100);
//           return (
//             <div
//               key={`${r.stage}-${i}`}
//               className="h-9 flex items-center justify-center text-sm font-semibold text-white"
//               style={{
//                 width: `${width}%`,
//                 background: FUNNEL_COLORS[i % FUNNEL_COLORS.length],
//                 clipPath: "polygon(0 0, 100% 0, 92% 100%, 8% 100%)",
//                 borderRadius: 6,
//               }}
//             >
//               {r.value}
//             </div>
//           );
//         })}
//       </div>

//       <div className="space-y-2.5 text-sm shrink-0">
//         {rows.map((r, i) => (
//           <div key={`${r.stage}-l-${i}`} className="flex items-center gap-2">
//             <span
//               className="h-2 w-2 rounded-full shrink-0"
//               style={{ background: FUNNEL_COLORS[i % FUNNEL_COLORS.length] }}
//             />
//             <span className="w-24 truncate text-muted-foreground">
//               {formatStage(r.stage)}
//             </span>
//             <span className="font-semibold w-12 text-right">{r.value}</span>
//             <span className="text-xs text-muted-foreground w-14">
//               ({first > 0 ? ((r.value / first) * 100).toFixed(1) : "0.0"}%)
//             </span>
//           </div>
//         ))}
//       </div>
//     </div>
//   );
// }

// /* =========================================================
//    DASHBOARD LAYOUT PERSISTENCE (localStorage)
// ========================================================= */

// const DASHBOARD_LAYOUT_KEY = "dashboard_layout";

// type StoredLayout = {
//   order: string[];
//   hidden: string[];
// };

// function loadStoredLayout(): StoredLayout | null {
//   try {
//     const raw = localStorage.getItem(DASHBOARD_LAYOUT_KEY);
//     if (!raw) return null;

//     const parsed = JSON.parse(raw);

//     return {
//       order: Array.isArray(parsed?.order) ? parsed.order : [],
//       hidden: Array.isArray(parsed?.hidden) ? parsed.hidden : [],
//     };
//   } catch (error) {
//     console.error("Failed to read dashboard layout:", error);
//     return null;
//   }
// }

// function storeLayout(order: string[], hidden: string[]) {
//   try {
//     localStorage.setItem(DASHBOARD_LAYOUT_KEY, JSON.stringify({ order, hidden }));
//   } catch (error) {
//     console.error("Failed to save dashboard layout:", error);
//   }
// }

// /* =========================================================
//    DASHBOARD
// ========================================================= */

// function Dashboard() {
//   const [editing, setEditing] = useState(false);
//   const [order, setOrder] = useState<string[]>(KPI_WIDGETS.map((w) => w.id));
//   const [hidden, setHidden] = useState<string[]>([]);
//   const [signupTenant, setSignupTenant] = useState<any>(null);
//   const [filters, setFilters] = useState<Filters>({
//     days: "30",
//     country: "",
//     loanType: "all",
//   });

//   /* ---------------- TENANT CURRENCY ---------------- */

//   const { format, formatCompact } = useCurrency();
//   const formatCurrency = (n: number | string | null | undefined) => format(n);
//   // drop the trailing ".0" (e.g. £200.0k -> £200k)
//   const compactCurrency = (n: number | string | null | undefined) =>
//     formatCompact(n).replace(/\.0(?=[a-zA-Z]|$)/, "");
//   const money: Money = { format: formatCurrency, compact: compactCurrency };

//   /* ---------------- API QUERIES ---------------- */

//   const { data: kpi, isError: kpiError } = useQuery({
//     queryKey: ["dashboard-stats", filters],
//     queryFn: () => fetchKpis(filters),
//   });

//   const { data: monthly = [], isLoading: monthlyLoading } = useQuery({
//     queryKey: ["dashboard-revenue", filters],
//     queryFn: () => fetchMonthlyRevenue(filters),
//   });

//   const { data: sources = [], isLoading: sourcesLoading } = useQuery({
//     queryKey: ["dashboard-lead-sources", filters],
//     queryFn: () => fetchSources(filters),
//   });

//   const { data: funnel = [], isLoading: funnelLoading } = useQuery({
//     queryKey: ["dashboard-funnel", filters],
//     queryFn: () => fetchFunnel(filters),
//   });

//   const { data: performers = [], isLoading: performersLoading } = useQuery({
//     queryKey: ["dashboard-top-performers", filters],
//     queryFn: () => fetchTopPerformers(filters),
//   });

//   const { data: lenders = [], isLoading: lendersLoading } = useQuery({
//     queryKey: ["dashboard-top-lenders", filters],
//     queryFn: () => fetchLenders(filters),
//     retry: false,
//   });

//   const { data: loanTypes = [], isLoading: loanTypesLoading } = useQuery({
//     queryKey: ["dashboard-loan-types", filters],
//     queryFn: () => fetchLoanTypes(filters),
//     retry: false,
//   });

//   const { data: applications = [], isLoading: applicationsLoading } = useQuery({
//     queryKey: ["dashboard-recent-applications", filters],
//     queryFn: () => fetchRecentApplications(filters),
//     retry: false,
//   });

//   const { data: tasks = [], isLoading: tasksLoading } = useQuery({
//     queryKey: ["dashboard-tasks", filters],
//     queryFn: () => fetchTasks(filters),
//     retry: false,
//   });

//   /* ---------------- REALTIME ---------------- */

//   useRealtimeTable("leads", [
//     ["dashboard-stats"],
//     ["dashboard-funnel"],
//     ["dashboard-lead-sources"],
//     ["dashboard-revenue"],
//     ["dashboard-pipeline"],
//     ["dashboard-top-lenders"],
//     ["dashboard-loan-types"],
//     ["dashboard-recent-applications"],
//   ]);

//   useRealtimeTable("tasks", [["dashboard-stats"], ["dashboard-tasks"]]);
//   useRealtimeTable("meetings", [["dashboard-stats"]]);
//   useRealtimeTable("it_tickets", [["dashboard-stats"]]);
//   useRealtimeTable("activities", [["dashboard-activities"]]);

//   /* ---------------- SIGNUP TENANT ---------------- */

//   useEffect(() => {
//     const storedTenant = sessionStorage.getItem("signup_tenant");

//     if (storedTenant) {
//       try {
//         setSignupTenant(JSON.parse(storedTenant));
//       } catch (error) {
//         console.error("Failed to read signup tenant:", error);
//       }
//     }
//   }, []);

//   /* ---------------- LOAD SAVED LAYOUT ---------------- */

//   useEffect(() => {
//     const stored = loadStoredLayout();

//     if (!stored) return;

//     if (stored.order.length > 0) {
//       setOrder(
//         stored.order
//           .filter((id) => KPI_WIDGETS.some((w) => w.id === id))
//           .concat(
//             KPI_WIDGETS.map((w) => w.id).filter((id) => !stored.order.includes(id))
//           )
//       );
//     }

//     setHidden(stored.hidden.filter((id) => KPI_WIDGETS.some((w) => w.id === id)));
//   }, []);

//   const saveLayout = (nextOrder: string[], nextHidden: string[]) => {
//     storeLayout(nextOrder, nextHidden);
//   };

//   /* ---------------- DRAG / DROP ---------------- */

//   const sensors = useSensors(
//     useSensor(PointerSensor),
//     useSensor(KeyboardSensor, {
//       coordinateGetter: sortableKeyboardCoordinates,
//     })
//   );

//   const onDragEnd = (e: DragEndEvent) => {
//     const { active, over } = e;

//     if (!over || active.id === over.id) return;

//     const oldIndex = order.indexOf(String(active.id));
//     const newIndex = order.indexOf(String(over.id));

//     const next = arrayMove(order, oldIndex, newIndex);

//     setOrder(next);
//     saveLayout(next, hidden);
//   };

//   const hideWidget = (id: string) => {
//     const next = [...hidden, id];
//     setHidden(next);
//     saveLayout(order, next);
//   };

//   const showAll = () => {
//     setHidden([]);
//     saveLayout(order, []);
//   };

//   const resetLayout = () => {
//     const def = KPI_WIDGETS.map((w) => w.id);
//     setOrder(def);
//     setHidden([]);
//     saveLayout(def, []);
//   };

//   const orderedSpecs = useMemo(
//     () =>
//       order
//         .map((id) => KPI_WIDGETS.find((w) => w.id === id))
//         .filter(Boolean) as KpiSpec[],
//     [order]
//   );

//   /* ---------------- DERIVED ---------------- */

//   const lendersTotal = lenders.reduce((s, l) => s + l.value, 0);
//   const lendersView = lenders.slice(0, 5);

//   // Donut: loan types if backend has them, otherwise fall back to lead sources
//   const useLoanTypes = loanTypes.length > 0;
//   const donutData: { name: string; value: number }[] = useLoanTypes ? loanTypes : sources;
//   const donutTotal = donutData.reduce((s, d) => s + d.value, 0);
//   const donutLoading = loanTypesLoading || (!useLoanTypes && sourcesLoading);

//   const topPerformers = performers.slice(0, 4);

//   const bestSlice = donutData.length
//     ? donutData.reduce((a, b) => (b.value > a.value ? b : a))
//     : undefined;

//   const insights = [
//     {
//       icon: TrendingUp,
//       tone: "blue" as Tone,
//       title: `${kpi?.qualified ?? 0} qualified leads`,
//       sub: "Ready to move into applications.",
//       to: "/leads",
//       search: { status: "qualified" } as Record<string, string>,
//     },
//     {
//       icon: Target,
//       tone: "purple" as Tone,
//       title: `Approval rate ${(kpi?.approvalRate ?? 0).toFixed(1)}%`,
//       sub: `${kpi?.won ?? 0} approved out of ${kpi?.applications ?? 0} applications.`,
//       to: "/pipeline",
//       search: undefined,
//     },
//     {
//       icon: Lightbulb,
//       tone: "amber" as Tone,
//       title: bestSlice
//         ? `Best performing: ${formatStage(bestSlice.name)}`
//         : "Best performing product",
//       sub: bestSlice
//         ? `Leading with ${
//             donutTotal > 0 ? ((bestSlice.value / donutTotal) * 100).toFixed(1) : "0.0"
//           }% of ${useLoanTypes ? "disbursements" : "leads"}.`
//         : "Not enough data yet.",
//       to: "/leads",
//       search: undefined,
//     },
//   ];

//   const setFilter = (key: keyof Filters, value: string) =>
//     setFilters((prev) => ({ ...prev, [key]: value }));

//   /* ---------------- RENDER ---------------- */

//   return (
//     <div className="space-y-6">
//       {/* ================= HEADER ================= */}

//       <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
//         <div className="flex items-center gap-4 min-w-0">
//           <div className="h-14 w-14 rounded-2xl bg-blue-500/10 text-blue-500 border border-blue-500/20 flex items-center justify-center">
//             <Handshake className="h-6 w-6" />
//           </div>

//           <div>
//             <div className="flex items-center gap-3">
//               <h1
//                 className="text-3xl font-bold leading-tight"
//                 style={{ fontFamily: "var(--font-display)" }}
//               >
//                 Loan DSA CRM Dashboard
//               </h1>

//               <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
//                 <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
//                 Live
//               </span>
//             </div>

//             <p className="text-muted-foreground text-sm mt-1">
//               Manage leads, loan applications, lenders, DSAs and commissions.
//             </p>
//           </div>
//         </div>

//         <div className="flex flex-col gap-2 xl:items-end xl:shrink-0 xl:pt-2">
//          <div className="flex items-center gap-2 flex-wrap xl:flex-nowrap">
//           <div className="relative">
//             {filters.country === "UK" ? (
//               <UkFlag className="pointer-events-none absolute left-3 top-1/2 h-4 w-6 -translate-y-1/2" />
//             ) : (
//               <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
//             )}
//             <select
//               value={filters.country}
//               onChange={(e) => setFilter("country", e.target.value)}
//               className={`${SELECT_CLASS} pl-11`}
//               aria-label="Country"
//             >
//               <option value="UK">UK</option>
//               <option value="all">All Countries</option>
//             </select>
//           </div>

//           <select
//             value={filters.loanType}
//             onChange={(e) => setFilter("loanType", e.target.value)}
//             className={SELECT_CLASS}
//             aria-label="Loan type"
//           >
//             <option value="all">All Loan Types</option>
//             <option value="mortgage">Mortgage</option>
//             <option value="business">Business Loan</option>
//             <option value="personal">Personal Loan</option>
//             <option value="working_capital">Working Capital</option>
//           </select>

//           <div className="relative">
//             <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
//             <select
//               value={filters.days}
//               onChange={(e) => setFilter("days", e.target.value)}
//               className={`${SELECT_CLASS} pl-9`}
//               aria-label="Date range"
//             >
//               <option value="7">Last 7 Days</option>
//               <option value="30">Last 30 Days</option>
//               <option value="90">Last 90 Days</option>
//               <option value="365">Last 12 Months</option>
//             </select>
//           </div>
//          </div>

//          <div className="flex items-center gap-2 flex-wrap xl:justify-end">
//           {editing && hidden.length > 0 && (
//             <Button
//               variant="outline"
//               onClick={showAll}
//               className="gap-2 rounded-xl border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
//             >
//               <Eye className="h-4 w-4" />
//               Show all ({hidden.length})
//             </Button>
//           )}

//           {editing && (
//             <Button
//               variant="outline"
//               onClick={resetLayout}
//               className="gap-2 rounded-xl border-violet-500/40 text-violet-600 dark:text-violet-400 hover:bg-violet-500/10"
//             >
//               <RotateCcw className="h-4 w-4" />
//               Reset
//             </Button>
//           )}

//           <Button
//             onClick={() => setEditing(!editing)}
//             className="gap-2 rounded-xl bg-blue-600 text-white hover:bg-blue-500 shadow-md shadow-blue-600/20"
//           >
//             <Settings2 className="h-4 w-4" />
//             {editing ? "Done" : "Customize"}
//           </Button>
//          </div>
//         </div>
//       </div>

//       {/* ================= API ERROR ================= */}

//       {kpiError && (
//         <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4">
//           <p className="text-sm text-red-500">
//             Failed to load dashboard statistics. Please check your backend/API
//             connection.
//           </p>
//         </div>
//       )}

//       {/* ================= KPI ROW ================= */}

//       <DndContext
//         sensors={sensors}
//         collisionDetection={closestCenter}
//         onDragEnd={onDragEnd}
//       >
//         <SortableContext items={order} strategy={horizontalListSortingStrategy}>
//           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
//             {orderedSpecs.map((spec) => (
//               <SortableKpi
//                 key={spec.id}
//                 spec={spec}
//                 kpi={kpi}
//                 hidden={hidden.includes(spec.id)}
//                 onHide={() => hideWidget(spec.id)}
//                 editing={editing}
//                 money={money}
//               />
//             ))}
//           </div>
//         </SortableContext>
//       </DndContext>

//       {/* ================= SALES PIPELINE + DISBURSEMENT TREND + TOP LENDERS ================= */}

//       <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-12 gap-4">
//         <Card className={`xl:col-span-4 ${PANEL}`}>
//           <CardHeader>
//             <SectionTitle
//               icon={Filter}
//               title="Sales Pipeline"
//               subtitle="(Leads to Disbursement)"
//               tone="orange"
//             />
//           </CardHeader>

//           <CardContent>
//             <div className="min-h-64 flex items-center">
//               {funnelLoading ? (
//                 <EmptyState text="Loading funnel..." />
//               ) : funnel.length === 0 ? (
//                 <EmptyState text="No funnel data." />
//               ) : (
//                 <div className="w-full">
//                   <SalesFunnel data={funnel} />
//                 </div>
//               )}
//             </div>
//           </CardContent>
//         </Card>

//         <Card className={`xl:col-span-5 ${PANEL}`}>
//           <CardHeader>
//             <SectionTitle icon={TrendingUp} title="Disbursement Trend" tone="blue" />
//           </CardHeader>

//           <CardContent>
//             <div className="h-64">
//               {monthlyLoading ? (
//                 <EmptyState text="Loading revenue..." />
//               ) : (
//                 <ResponsiveContainer>
//                   <AreaChart data={monthly}>
//                     <defs>
//                       <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
//                         <stop offset="0%" stopColor={CHART_RAW[0]} stopOpacity={0.45} />
//                         <stop offset="100%" stopColor={CHART_RAW[0]} stopOpacity={0} />
//                       </linearGradient>
//                     </defs>

//                     <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />

//                     <XAxis dataKey="label" fontSize={12} tickLine={false} axisLine={false} />

//                     <YAxis
//                       fontSize={12}
//                       tickLine={false}
//                       axisLine={false}
//                       tickFormatter={(v) => compactCurrency(Number(v))}
//                     />

//                     <Tooltip
//                       contentStyle={tooltipStyle}
//                       labelStyle={{ color: "var(--popover-foreground)" }}
//                       itemStyle={{ color: "var(--popover-foreground)" }}
//                       formatter={(v: number) => formatCurrency(v)}
//                     />

//                     <Area
//                       type="monotone"
//                       dataKey="revenue"
//                       stroke={CHART_RAW[0]}
//                       fill="url(#rev)"
//                       strokeWidth={2.5}
//                       dot={{ r: 3, fill: "var(--card)", stroke: CHART_RAW[0], strokeWidth: 2 }}
//                     />
//                   </AreaChart>
//                 </ResponsiveContainer>
//               )}
//             </div>
//           </CardContent>
//         </Card>

//         <Card className={`lg:col-span-2 xl:col-span-3 ${PANEL}`}>
//           <CardHeader>
//             <SectionTitle
//               icon={Landmark}
//               title="Top Lenders"
//               subtitle="(by Disbursement)"
//               tone="cyan"
//             />
//           </CardHeader>

//           <CardContent>
//             {lendersLoading ? (
//               <EmptyState text="Loading lenders..." />
//             ) : lendersView.length === 0 ? (
//               <EmptyState text="No lender data." />
//             ) : (
//               <div className="space-y-3">
//                 {lendersView.map((l, i) => {
//                   const pct =
//                     l.percent ?? (lendersTotal > 0 ? (l.value / lendersTotal) * 100 : 0);
//                   return (
//                     <div key={`${l.name}-${i}`} className="flex items-center gap-3">
//                       <div
//                         className={`h-9 w-9 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${avatarTone(
//                           l.name
//                         )}`}
//                       >
//                         {initials(l.name)}
//                       </div>

//                       <p className="flex-1 min-w-0 text-sm font-medium truncate">{l.name}</p>

//                       <p className="text-sm font-semibold">{compactCurrency(l.value)}</p>

//                       <p className="w-12 text-right text-xs text-muted-foreground">
//                         {pct.toFixed(1)}%
//                       </p>
//                     </div>
//                   );
//                 })}
//               </div>
//             )}
//           </CardContent>
//         </Card>
//       </div>

//       {/* ================= LOAN TYPES + AGENTS + AI INSIGHTS ================= */}

//       <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-12 gap-4">
//         <Card className={`xl:col-span-4 ${PANEL}`}>
//           <CardHeader>
//             <SectionTitle
//               icon={PieChartIcon}
//               title={useLoanTypes ? "Loan Type Performance" : "Lead Sources"}
//               tone="purple"
//             />
//           </CardHeader>

//           <CardContent>
//             {donutLoading ? (
//               <EmptyState text="Loading..." />
//             ) : donutData.length === 0 ? (
//               <EmptyState text="No data available." />
//             ) : (
//               <div className="flex items-center gap-4">
//                 <div className="relative h-44 w-44 shrink-0">
//                   <ResponsiveContainer>
//                     <PieChart>
//                       <Pie
//                         data={donutData}
//                         dataKey="value"
//                         nameKey="name"
//                         cx="50%"
//                         cy="50%"
//                         innerRadius={55}
//                         outerRadius={80}
//                         paddingAngle={3}
//                         stroke="none"
//                       >
//                         {donutData.map((_, i) => (
//                           <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />
//                         ))}
//                       </Pie>

//                       <Tooltip
//                         contentStyle={tooltipStyle}
//                         itemStyle={{ color: "var(--popover-foreground)" }}
//                         labelStyle={{ color: "var(--popover-foreground)" }}
//                       />
//                     </PieChart>
//                   </ResponsiveContainer>

//                   <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
//                     <p
//                       className="text-lg font-bold"
//                       style={{ fontFamily: "var(--font-display)" }}
//                     >
//                       {useLoanTypes ? compactCurrency(donutTotal) : donutTotal}
//                     </p>
//                     <p className="text-xs text-muted-foreground">
//                       {useLoanTypes ? "Disbursed" : "Leads"}
//                     </p>
//                   </div>
//                 </div>

//                 <div className="flex-1 min-w-0 space-y-2 text-sm">
//                   {donutData.slice(0, 5).map((d, i) => (
//                     <div key={`${d.name}-${i}`} className="flex items-center gap-2">
//                       <span
//                         className="h-2 w-2 rounded-full shrink-0"
//                         style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }}
//                       />
//                       <span className="flex-1 truncate text-muted-foreground">
//                         {formatStage(d.name)}
//                       </span>
//                       <span className="font-semibold">
//                         {donutTotal > 0 ? ((d.value / donutTotal) * 100).toFixed(1) : "0.0"}%
//                       </span>
//                     </div>
//                   ))}
//                 </div>
//               </div>
//             )}
//           </CardContent>
//         </Card>

//         <Card className={`xl:col-span-5 ${PANEL}`}>
//           <CardHeader className="flex flex-row items-center justify-between">
//             <SectionTitle icon={Users} title="DSA / Agent Performance" tone="green" />
//             <ViewAll to="/leads" />
//           </CardHeader>

//           <CardContent>
//             {performersLoading ? (
//               <EmptyState text="Loading top performers..." />
//             ) : topPerformers.length === 0 ? (
//               <EmptyState text="No performer data available." />
//             ) : (
//               <div className="overflow-x-auto rounded-xl border border-border/60">
//                 <div className="min-w-125">
//                   <div className="grid grid-cols-[1.6fr_0.7fr_0.7fr_1fr_1fr] gap-3 px-4 py-2.5 text-xs uppercase tracking-wide text-muted-foreground bg-muted/40 border-b border-border/60">
//                     <span>DSA / Agent</span>
//                     <span>Leads</span>
//                     <span>Deals</span>
//                     <span>Disbursed</span>
//                     <span>Commission</span>
//                   </div>

//                   <div className="divide-y divide-border/60">
//                     {topPerformers.map((p, index) => (
//                       <div
//                         key={`${p.name}-${index}`}
//                         className="grid grid-cols-[1.6fr_0.7fr_0.7fr_1fr_1fr] gap-3 px-4 py-3 items-center hover:bg-muted/30 transition-colors"
//                       >
//                         <div className="flex items-center gap-2.5 min-w-0">
//                           <div
//                             className={`h-8 w-8 shrink-0 rounded-full flex items-center justify-center text-[11px] font-bold ${avatarTone(
//                               p.name
//                             )}`}
//                           >
//                             {initials(p.name)}
//                           </div>
//                           <p className="font-medium text-sm truncate">{p.name}</p>
//                         </div>

//                         <p className="text-sm">{p.lead_count ?? "—"}</p>
//                         <p className="text-sm">{p.deals ?? "—"}</p>
//                         <p className="text-sm font-semibold">{compactCurrency(p.revenue)}</p>
//                         <p className="text-sm">
//                           {p.commission !== undefined ? formatCurrency(p.commission) : "—"}
//                         </p>
//                       </div>
//                     ))}
//                   </div>
//                 </div>
//               </div>
//             )}
//           </CardContent>
//         </Card>

//         <Card
//           className={`lg:col-span-2 xl:col-span-3 rounded-2xl border ${TONES.green.card}`}
//         >
//           <CardHeader>
//             <div className="flex items-center gap-3">
//               <div
//                 className={`h-9 w-9 rounded-xl flex items-center justify-center ${TONES.green.soft}`}
//               >
//                 <Sparkles className="h-4 w-4" />
//               </div>
//               <CardTitle className="text-base font-semibold">AI Insights</CardTitle>
//               <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
//                 AI
//               </span>
//             </div>
//           </CardHeader>

//           <CardContent>
//             <div className="space-y-2">
//               {insights.map((item) => {
//                 const Icon = item.icon;
//                 return (
//                   <Link
//                     key={item.title}
//                     to={item.to}
//                     search={item.search as never}
//                     className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-background/60 transition-colors"
//                   >
//                     <div
//                       className={`h-10 w-10 shrink-0 rounded-full flex items-center justify-center ${TONES[item.tone].soft}`}
//                     >
//                       <Icon className="h-4 w-4" />
//                     </div>

//                     <div className="flex-1 min-w-0">
//                       <p className="text-sm font-semibold truncate">{item.title}</p>
//                       <p className="text-xs text-muted-foreground truncate">{item.sub}</p>
//                     </div>

//                     <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
//                   </Link>
//                 );
//               })}
//             </div>
//           </CardContent>
//         </Card>
//       </div>

//       {/* ================= RECENT APPLICATIONS + TASKS ================= */}

//       <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
//         <Card className={`xl:col-span-8 ${PANEL}`}>
//           <CardHeader className="flex flex-row items-center justify-between">
//             <SectionTitle icon={FileText} title="Recent Applications" tone="blue" />
//             <ViewAll to="/pipeline" />
//           </CardHeader>

//           <CardContent>
//             {applicationsLoading ? (
//               <EmptyState text="Loading applications..." />
//             ) : applications.length === 0 ? (
//               <EmptyState text="No recent applications." />
//             ) : (
//               <div className="overflow-x-auto rounded-xl border border-border/60">
//                 <div className="min-w-180">
//                   <div className="grid grid-cols-[90px_1.2fr_1fr_90px_1fr_110px_1fr_80px] gap-3 px-4 py-2.5 text-xs uppercase tracking-wide text-muted-foreground bg-muted/40 border-b border-border/60">
//                     <span>App ID</span>
//                     <span>Applicant</span>
//                     <span>Loan Type</span>
//                     <span>Amount</span>
//                     <span>Lender</span>
//                     <span>Status</span>
//                     <span>DSA / Agent</span>
//                     <span>Updated</span>
//                   </div>

//                   <div className="divide-y divide-border/60">
//                     {applications.slice(0, 5).map((a, i) => (
//                       <div
//                         key={`${a.id}-${i}`}
//                         className="grid grid-cols-[90px_1.2fr_1fr_90px_1fr_110px_1fr_80px] gap-3 px-4 py-3 items-center text-sm hover:bg-muted/30 transition-colors"
//                       >
//                         <span className="text-xs text-muted-foreground truncate">{a.id}</span>
//                         <span className="font-medium truncate">{a.applicant}</span>
//                         <span className="truncate text-muted-foreground">{a.loanType}</span>
//                         <span className="font-semibold">{formatCurrency(a.amount)}</span>
//                         <span className="truncate">{a.lender}</span>
//                         <span>
//                           <span
//                             className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClass(
//                               a.status
//                             )}`}
//                           >
//                             {formatStage(a.status)}
//                           </span>
//                         </span>
//                         <span className="truncate">{a.agent}</span>
//                         <span className="text-xs text-muted-foreground">
//                           {timeAgo(a.updated)}
//                         </span>
//                       </div>
//                     ))}
//                   </div>
//                 </div>
//               </div>
//             )}
//           </CardContent>
//         </Card>

//         <Card className={`xl:col-span-4 ${PANEL}`}>
//           <CardHeader className="flex flex-row items-center justify-between">
//             <SectionTitle icon={CheckSquare} title="My Tasks & Follow-ups" tone="orange" />
//             <ViewAll to="/tasks" />
//           </CardHeader>

//           <CardContent>
//             {tasksLoading ? (
//               <EmptyState text="Loading tasks..." />
//             ) : tasks.length === 0 ? (
//               <EmptyState text="No tasks for today." />
//             ) : (
//               <div className="space-y-2">
//                 {tasks.slice(0, 5).map((t) => (
//                   <div
//                     key={t.id}
//                     className="flex items-center gap-3 rounded-xl border border-border/50 bg-muted/30 px-3 py-2.5 text-sm"
//                   >
//                     <span
//                       className={`h-4 w-4 shrink-0 rounded border ${
//                         t.done ? "bg-emerald-500 border-emerald-500" : "border-border"
//                       }`}
//                     />

//                     <p
//                       className={`flex-1 min-w-0 truncate ${
//                         t.done ? "line-through text-muted-foreground" : ""
//                       }`}
//                     >
//                       {t.title}
//                     </p>

//                     {t.badge ? (
//                       <span className="shrink-0 rounded-full bg-orange-500/15 px-2 py-0.5 text-xs font-medium text-orange-600 dark:text-orange-400">
//                         {t.badge}
//                       </span>
//                     ) : t.due ? (
//                       <span className="shrink-0 text-xs text-muted-foreground">
//                         {isNaN(new Date(t.due).getTime())
//                           ? t.due
//                           : new Date(t.due).toLocaleString([], {
//                               month: "short",
//                               day: "numeric",
//                               hour: "2-digit",
//                               minute: "2-digit",
//                             })}
//                       </span>
//                     ) : null}
//                   </div>
//                 ))}
//               </div>
//             )}
//           </CardContent>
//         </Card>
//       </div>

//       {/* ================= SIGNUP SUCCESS MODAL ================= */}

//       {signupTenant && (
//         <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
//           <div className="w-[90%] max-w-md rounded-2xl border border-border/60 bg-background p-6 shadow-2xl">
//             <div className="mb-5">
//               <h2 className="text-2xl font-bold">Welcome {signupTenant.name}! 🎉</h2>

//               <p className="mt-2 text-sm text-muted-foreground">
//                 Your CRM account has been created successfully.
//               </p>
//             </div>

//             <div className="space-y-2">
//               <label className="text-sm font-medium">Aapka Webhook URL:</label>

//               <div className="flex gap-2">
//                 <input
//                   readOnly
//                   value={signupTenant.webhook_url}
//                   className="flex-1 min-w-0 rounded-xl border bg-muted px-3 py-2 text-sm"
//                 />

//                 <Button
//                   className="rounded-xl bg-blue-600 text-white hover:bg-blue-500"
//                   onClick={() => {
//                     navigator.clipboard.writeText(signupTenant.webhook_url);
//                     toast.success("Webhook URL copied!");
//                   }}
//                 >
//                   Copy
//                 </Button>
//               </div>
//             </div>

//             <div className="mt-6 flex justify-end">
//               <Button
//                 className="rounded-xl bg-blue-600 text-white hover:bg-blue-500"
//                 onClick={() => {
//                   sessionStorage.removeItem("signup_tenant");
//                   setSignupTenant(null);
//                 }}
//               >
//                 Continue to Dashboard
//               </Button>
//             </div>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }










// src/routes/_authenticated/dashboard.tsx
import { defineRoute } from "@/lib/router-compat";
import { useQuery } from "@/lib/react-data-client";
import { apiFetch } from "@/lib/api";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

import {
  Users, TrendingUp, Target, FileText, CheckCircle2, Coins, Award,
  ArrowUpRight, ArrowDownRight, GripVertical, EyeOff, Eye, RotateCcw,
  Settings2, Handshake, PieChart as PieChartIcon, Filter, Landmark,
  Sparkles, CheckSquare, ChevronRight, CalendarDays, Lightbulb, Globe,
} from "lucide-react";

import {
  PieChart, Pie, Cell, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";

import { useEffect, useMemo, useState } from "react";

import { useRealtimeTable } from "@/lib/use-realtime-table";
import { useAuth } from "@/hooks/use-auth";
import { useCurrency } from "@/hooks/use-currency";

import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";

import {
  SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, horizontalListSortingStrategy,
} from "@dnd-kit/sortable";

import { CSS } from "@dnd-kit/utilities";
import { Link } from "@/lib/router-compat";
import { toast } from "sonner";

export const Route = defineRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [{ title: "Dashboard — DigiCRM AI" }],
  }),
  component: Dashboard,
});

/* =========================================================
   TYPES
========================================================= */

type KpiData = {
  totalLeads: number;
  qualified: number;
  openDeals: number;
  won: number;
  lost: number;
  revenue: number;
  pipelineValue: number;
  avgDealSize: number;
  conversionRate: number;
  tasksToday: number;
  upcomingMeetings: number;
  applications: number;
  approved: number;
  approvalRate: number;
  disbursed: number;
  commission: number;
  leadsChange?: number;
  applicationsChange?: number;
  approvedChange?: number;
  disbursedChange?: number;
  commissionChange?: number;
};

type RevenueItem = { label: string; revenue: number; deals?: number; };
type SourceItem = { name: string; value: number; };
type FunnelItem = { stage: string; value: number; };
type LenderItem = { name: string; value: number; percent?: number; };
type LoanTypeItem = { name: string; value: number; };
type PerformerItem = { name: string; revenue: number; deals?: number; source?: string; lead_count?: number; commission?: number; };
type ApplicationItem = { id: string; applicant: string; loanType: string; amount: number; lender: string; status: string; agent: string; updated?: string; };
type TaskItem = { id: string | number; title: string; badge?: string; due?: string; done: boolean; };

type DashboardStatsResponse = {
  total_leads?: number;
  qualified?: number;
  open_deals?: number;
  won?: number;
  lost?: number;
  revenue?: number;
  pipeline_value?: number;
  avg_deal_size?: number;
  conversion_rate?: number;
  tasks_today?: number;
  applications?: number;
  approved?: number;
  disbursed?: number;
  commission_earned?: number;
  commission?: number;
  leads_change?: number;
  applications_change?: number;
  approved_change?: number;
  disbursed_change?: number;
  commission_change?: number;
};

type Filters = {
  days: string;
  country: string;
  loanType: string;
};

/* =========================================================
   API HELPERS
========================================================= */

function numberValue(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function optNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function stringValue(value: unknown, fallback = ""): string {
  if (value === null || value === undefined) return fallback;
  return String(value);
}

function extractArray<T = any>(response: any): T[] {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.results)) return response.results;
  if (Array.isArray(response?.items)) return response.items;
  return [];
}

function withParams(path: string, f: Filters, metric?: "loans") {
  const p = new URLSearchParams();
  if (metric) p.set("metric", metric);
  if (f.days) p.set("days", f.days);
  if (f.country && f.country !== "all") p.set("country", f.country);
  if (f.loanType && f.loanType !== "all") p.set("loan_type", f.loanType);
  const q = p.toString();
  return q ? `${path}?${q}` : path;
}

/* =========================================================
   FETCHERS
========================================================= */

async function fetchKpis(f: Filters): Promise<KpiData> {
  const data = await apiFetch<DashboardStatsResponse>(withParams("/api/v1/dashboard/industry/fintech", f));
  const won = numberValue(data.won);
  const openDeals = numberValue(data.open_deals);
  const lost = numberValue(data.lost);
  const conversionRate = numberValue(data.conversion_rate);
  const applications = numberValue(data.applications);
  const approved = numberValue(data.approved);

  return {
    totalLeads: numberValue(data.total_leads),
    qualified: numberValue(data.qualified),
    openDeals,
    won,
    lost,
    revenue: numberValue(data.revenue),
    pipelineValue: numberValue(data.pipeline_value),
    avgDealSize: numberValue(data.avg_deal_size),
    conversionRate,
    tasksToday: numberValue(data.tasks_today),
    upcomingMeetings: 0,
    applications,
    approved,
    approvalRate: applications > 0 ? (approved / applications) * 100 : 0,
    disbursed: numberValue(data.disbursed),
    commission: numberValue(data.commission_earned ?? data.commission),
    leadsChange: optNumber(data.leads_change),
    applicationsChange: optNumber(data.applications_change),
    approvedChange: optNumber(data.approved_change),
    disbursedChange: optNumber(data.disbursed_change),
    commissionChange: optNumber(data.commission_change),
  };
}

async function fetchMonthlyRevenue(f: Filters): Promise<RevenueItem[]> {
  const response = await apiFetch<any>(withParams("/api/v1/dashboard/revenue-chart", f, "loans"));
  const rows = extractArray<any>(response);
  return rows.map((item, index) => ({
    label: stringValue(item.label ?? item.month ?? item.month_name ?? item.period ?? item.name, `Month ${index + 1}`),
    revenue: numberValue(item.revenue ?? item.amount ?? item.value ?? item.total_revenue),
    deals: item.deals !== undefined ? numberValue(item.deals) : item.deal_count !== undefined ? numberValue(item.deal_count) : undefined,
  }));
}

async function fetchSources(f: Filters): Promise<SourceItem[]> {
  const response = await apiFetch<any>(withParams("/api/v1/dashboard/lead-sources", f));
  const rows = extractArray<any>(response);
  return rows.map((item) => ({
    name: stringValue(item.name ?? item.source ?? item.label, "Unknown"),
    value: numberValue(item.value ?? item.count ?? item.lead_count ?? item.total),
  }));
}

async function fetchFunnel(f: Filters): Promise<FunnelItem[]> {
  const response = await apiFetch<any>(withParams("/api/v1/dashboard/funnel", f));
  const rows: any[] = Array.isArray(response?.stages) ? response.stages : extractArray<any>(response);
  return rows.map((item) => ({
    stage: stringValue(item.label ?? item.stage ?? item.name, "Unknown"),
    value: numberValue(item.count ?? item.value ?? item.lead_count ?? item.total),
  }));
}

async function fetchTopPerformers(f: Filters): Promise<PerformerItem[]> {
  const response = await apiFetch<any>(withParams("/api/v1/dashboard/top-performers", f));
  let rows: any[] = [];
  if (Array.isArray(response)) rows = response;
  else if (Array.isArray(response?.top_owners)) rows = response.top_owners;
  else if (Array.isArray(response?.performers)) rows = response.performers;
  else if (Array.isArray(response?.top_performers)) rows = response.top_performers;
  else if (Array.isArray(response?.owners)) rows = response.owners;
  else rows = extractArray(response);

  return rows.map((item, index) => ({
    name: stringValue(item.owner ?? item.name ?? item.owner_name ?? item.user_name ?? item.full_name ?? item.source, `Performer ${index + 1}`),
    revenue: numberValue(item.revenue ?? item.total_revenue ?? item.amount ?? item.value),
    deals: item.deals !== undefined ? numberValue(item.deals) : item.deal_count !== undefined ? numberValue(item.deal_count) : undefined,
    source: item.source ?? item.source_name,
    lead_count: item.lead_count !== undefined ? numberValue(item.lead_count) : item.leads !== undefined ? numberValue(item.leads) : item.count !== undefined ? numberValue(item.count) : undefined,
    commission: optNumber(item.commission ?? item.commission_earned),
  }));
}

async function fetchLenders(f: Filters): Promise<LenderItem[]> {
  const response = await apiFetch<any>(withParams("/api/v1/dashboard/top-lenders", f));
  return extractArray<any>(response).map((item) => ({
    name: stringValue(item.name ?? item.lender ?? item.label, "Unknown"),
    value: numberValue(item.value ?? item.disbursed ?? item.amount ?? item.revenue ?? item.total),
    percent: optNumber(item.percent ?? item.share),
  }));
}

async function fetchLoanTypes(f: Filters): Promise<LoanTypeItem[]> {
  const response = await apiFetch<any>(withParams("/api/v1/dashboard/loan-types", f));
  return extractArray<any>(response).map((item) => ({
    name: stringValue(item.name ?? item.loan_type ?? item.type ?? item.label, "Other"),
    value: numberValue(item.value ?? item.disbursed ?? item.amount ?? item.count ?? item.total),
  }));
}

async function fetchRecentApplications(f: Filters): Promise<ApplicationItem[]> {
  const response = await apiFetch<any>(withParams("/api/v1/dashboard/recent-applications", f));
  return extractArray<any>(response).map((item, index) => ({
    id: stringValue(item.app_id ?? item.reference ?? item.id, `APP-${index + 1}`),
    applicant: stringValue(item.applicant ?? item.applicant_name ?? item.customer ?? item.name, "—"),
    loanType: stringValue(item.loan_type ?? item.type, "—"),
    amount: numberValue(item.amount ?? item.loan_amount ?? item.value),
    lender: stringValue(item.lender ?? item.lender_name, "—"),
    status: stringValue(item.status, "—"),
    agent: stringValue(item.dsa ?? item.agent ?? item.owner ?? item.owner_name, "—"),
    updated: item.updated_at ?? item.created_at ?? item.updated,
  }));
}

async function fetchTasks(f: Filters): Promise<TaskItem[]> {
  const response = await apiFetch<any>(withParams("/api/v1/dashboard/tasks", f));
  return extractArray<any>(response).map((item, index) => ({
    id: item.id ?? index,
    title: stringValue(item.title ?? item.name ?? item.description, "Task"),
    badge: item.badge ?? item.label,
    due: item.due ?? item.due_date ?? item.due_at,
    done: Boolean(item.done ?? item.completed),
  }));
}

/* =========================================================
   DESIGN TOKENS
========================================================= */

const CHART_RAW = ["#3b82f6", "#10b981", "#f97316", "#8b5cf6", "#ef4444"];
const FUNNEL_COLORS = ["#2563eb", "#14b8a6", "#8b5cf6", "#f97316", "#22c55e", "#ef4444"];
const DONUT_COLORS = ["#3b82f6", "#14b8a6", "#8b5cf6", "#f97316", "#94a3b8"];

type Tone = "blue" | "green" | "orange" | "purple" | "red" | "amber" | "cyan";

const TONES: Record<Tone, { card: string; soft: string; solid: string; text: string }> = {
  blue: { card: "border-blue-500/20 bg-gradient-to-br from-blue-500/10 via-blue-500/[0.03] to-transparent", soft: "bg-blue-500/15 text-blue-500", solid: "bg-blue-500 text-white", text: "text-blue-500" },
  green: { card: "border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 via-emerald-500/[0.03] to-transparent", soft: "bg-emerald-500/15 text-emerald-500", solid: "bg-emerald-500 text-white", text: "text-emerald-500" },
  orange: { card: "border-orange-500/20 bg-gradient-to-br from-orange-500/10 via-orange-500/[0.03] to-transparent", soft: "bg-orange-500/15 text-orange-500", solid: "bg-orange-500 text-white", text: "text-orange-500" },
  purple: { card: "border-violet-500/20 bg-gradient-to-br from-violet-500/10 via-violet-500/[0.03] to-transparent", soft: "bg-violet-500/15 text-violet-500", solid: "bg-violet-500 text-white", text: "text-violet-500" },
  red: { card: "border-red-500/20 bg-gradient-to-br from-red-500/10 via-red-500/[0.03] to-transparent", soft: "bg-red-500/15 text-red-500", solid: "bg-red-500 text-white", text: "text-red-500" },
  amber: { card: "border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-amber-500/[0.03] to-transparent", soft: "bg-amber-500/15 text-amber-500", solid: "bg-amber-500 text-white", text: "text-amber-500" },
  cyan: { card: "border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 via-cyan-500/[0.03] to-transparent", soft: "bg-cyan-500/15 text-cyan-500", solid: "bg-cyan-500 text-white", text: "text-cyan-500" },
};

const PANEL = "rounded-2xl border border-border/60 bg-card shadow-sm";
const AVATAR_TONES = ["bg-blue-500/15 text-blue-600 dark:text-blue-400", "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400", "bg-orange-500/15 text-orange-600 dark:text-orange-400", "bg-violet-500/15 text-violet-600 dark:text-violet-400", "bg-rose-500/15 text-rose-600 dark:text-rose-400", "bg-amber-500/15 text-amber-600 dark:text-amber-400"];

function avatarTone(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_TONES[h % AVATAR_TONES.length];
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
}

const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--popover-foreground)", boxShadow: "0 8px 24px -8px rgb(0 0 0 / 0.25)" };
const SELECT_CLASS = "h-10 rounded-xl border border-border/60 bg-card px-3 text-sm font-medium shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/* =========================================================
   FORMATTERS
========================================================= */

type Money = { format: (n: number | string | null | undefined) => string; compact: (n: number | string | null | undefined) => string; };

function formatStage(stage: string) { return stage.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase()); }

function timeAgo(value?: string) {
  if (!value) return "—";
  const t = new Date(value).getTime();
  if (!Number.isFinite(t)) return "—";
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hrs ago`;
  return `${Math.floor(h / 24)} days ago`;
}

function statusClass(status: string) {
  const s = status.toLowerCase();
  if (s.includes("approv") || s.includes("disburs")) return "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400";
  if (s.includes("review")) return "bg-blue-500/15 text-blue-600 dark:text-blue-400";
  if (s.includes("document")) return "bg-amber-500/15 text-amber-600 dark:text-amber-400";
  if (s.includes("progress")) return "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400";
  if (s.includes("reject") || s.includes("declin") || s.includes("lost")) return "bg-red-500/15 text-red-600 dark:text-red-400";
  return "bg-muted text-muted-foreground";
}

/* =========================================================
   UK FLAG
========================================================= */

function UkFlag({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 40" className={className} aria-hidden="true">
      <clipPath id="uk-flag-clip"><rect width="60" height="40" rx="5" /></clipPath>
      <g clipPath="url(#uk-flag-clip)">
        <rect width="60" height="40" fill="#012169" />
        <path d="M0,0 L60,40 M60,0 L0,40" stroke="#fff" strokeWidth="8" />
        <path d="M0,0 L60,40 M60,0 L0,40" stroke="#C8102E" strokeWidth="3" />
        <path d="M30,0 V40 M0,20 H60" stroke="#fff" strokeWidth="13" />
        <path d="M30,0 V40 M0,20 H60" stroke="#C8102E" strokeWidth="7" />
      </g>
    </svg>
  );
}

/* =========================================================
   SECTION HEADER
========================================================= */

function SectionTitle({ icon: Icon, title, subtitle, tone = "blue" }: { icon: React.ComponentType<{ className?: string }>; title: string; subtitle?: string; tone?: Tone; }) {
  return (
    <div className="flex items-center gap-3">
      <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${TONES[tone].soft}`}><Icon className="h-4 w-4" /></div>
      <CardTitle className="text-base font-semibold">{title}{subtitle && <span className="ml-1.5 text-sm font-normal text-muted-foreground">{subtitle}</span>}</CardTitle>
    </div>
  );
}

function ViewAll({ to }: { to: string }) { return <Link to={to} className="text-xs font-medium text-blue-500 hover:underline">View All</Link>; }
function EmptyState({ text }: { text: string }) { return <div className="h-full min-h-32 flex items-center justify-center text-sm text-muted-foreground text-center py-8">{text}</div>; }

/* =========================================================
   KPI CARD
========================================================= */

function KpiCard({ title, value, hint, icon: Icon, change, tone = "blue", solid = false }: { title: string; value: string; hint?: string; icon: React.ComponentType<{ className?: string }>; change?: number; tone?: Tone; solid?: boolean; }) {
  const t = TONES[tone];
  const up = (change ?? 0) >= 0;
  return (
    <div className={`rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-lg ${t.card}`}>
      <div className="flex items-center gap-3">
        <div className={`h-12 w-12 shrink-0 rounded-xl flex items-center justify-center ${solid ? t.solid : t.soft}`}><Icon className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground font-medium">{title}</p>
          <div className="mt-0.5 flex items-center justify-between gap-2">
            <p className="text-2xl font-bold truncate" style={{ fontFamily: "var(--font-display)" }}>{value}</p>
            {change !== undefined && (
              <span className={`flex items-center gap-0.5 text-xs font-medium shrink-0 ${up ? "text-emerald-500" : "text-red-500"}`}>
                {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
                {Math.abs(change).toFixed(1)}%
              </span>
            )}
          </div>
          {hint && <p className="text-xs text-muted-foreground mt-0.5">{hint}</p>}
        </div>
      </div>
    </div>
  );
}

/* =========================================================
   KPI WIDGETS
========================================================= */

type KpiSpec = { id: string; title: string; get: (k: KpiData | undefined, m: Money) => string; hint?: (k: KpiData | undefined) => string; change?: (k: KpiData | undefined) => number | undefined; icon: any; tone: Tone; solid?: boolean; to?: string; search?: Record<string, string>; };

const KPI_WIDGETS: KpiSpec[] = [
  { id: "totalLeads", title: "Total Leads", get: (k) => String(k?.totalLeads ?? 0), change: (k) => k?.leadsChange, icon: Users, tone: "blue", to: "/leads" },
  { id: "applications", title: "Applications", get: (k) => String(k?.applications ?? 0), change: (k) => k?.applicationsChange, icon: FileText, tone: "cyan", to: "/pipeline" },
  { id: "approved", title: "Approved", get: (k) => String(k?.approved ?? 0), hint: (k) => `Approval Rate: ${(k?.approvalRate ?? 0).toFixed(1)}%`, change: (k) => k?.approvedChange, icon: CheckCircle2, tone: "green", to: "/fintech/applications" },
  { id: "disbursed", title: "Disbursed", get: (k, m) => m.compact(k?.disbursed ?? 0), change: (k) => k?.disbursedChange, icon: Coins, tone: "orange", solid: true },
  { id: "commission", title: "Commission Earned", get: (k, m) => m.format(k?.commission ?? 0), change: (k) => k?.commissionChange, icon: Award, tone: "purple" },
];

/* =========================================================
   SORTABLE KPI
========================================================= */

function SortableKpi({ spec, kpi, hidden, onHide, editing, money }: { spec: KpiSpec; kpi: KpiData | undefined; hidden: boolean; onHide: () => void; editing: boolean; money: Money; }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: spec.id });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  if (hidden) return null;

  const card = <KpiCard title={spec.title} value={spec.get(kpi, money)} hint={spec.hint?.(kpi)} change={spec.change?.(kpi)} icon={spec.icon} tone={spec.tone} solid={spec.solid} />;

  return (
    <div ref={setNodeRef} style={style} className={`relative ${editing ? "ring-2 ring-primary/30 rounded-2xl" : ""}`}>
      {editing && (
        <div className="absolute top-2 right-2 z-10 flex gap-1">
          <button {...attributes} {...listeners} className="h-7 w-7 rounded-lg bg-background border shadow-sm flex items-center justify-center cursor-grab active:cursor-grabbing" title="Drag to reorder"><GripVertical className="h-3.5 w-3.5" /></button>
          <button onClick={onHide} className="h-7 w-7 rounded-lg bg-background border shadow-sm flex items-center justify-center hover:bg-destructive hover:text-destructive-foreground" title="Hide widget"><EyeOff className="h-3.5 w-3.5" /></button>
        </div>
      )}
      {spec.to && !editing ? <Link to={spec.to} search={spec.search as never} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl">{card}</Link> : card}
    </div>
  );
}

/* =========================================================
   FUNNEL
========================================================= */

function SalesFunnel({ data }: { data: FunnelItem[] }) {
  const rows = data.slice(0, 6);
  const max = Math.max(...rows.map((r) => r.value), 1);
  const first = rows[0]?.value || 0;

  return (
    <div className="flex items-center gap-4">
      <div className="flex-1 min-w-0 flex flex-col items-center gap-1.5">
        {rows.map((r, i) => {
          const width = Math.max(34, (r.value / max) * 100);
          return <div key={`${r.stage}-${i}`} className="h-9 flex items-center justify-center text-sm font-semibold text-white" style={{ width: `${width}%`, background: FUNNEL_COLORS[i % FUNNEL_COLORS.length], clipPath: "polygon(0 0, 100% 0, 92% 100%, 8% 100%)", borderRadius: 6 }}>{r.value}</div>;
        })}
      </div>
      <div className="space-y-2.5 text-sm shrink-0">
        {rows.map((r, i) => (
          <div key={`${r.stage}-l-${i}`} className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full shrink-0" style={{ background: FUNNEL_COLORS[i % FUNNEL_COLORS.length] }} />
            <span className="w-24 truncate text-muted-foreground">{formatStage(r.stage)}</span>
            <span className="font-semibold w-12 text-right">{r.value}</span>
            <span className="text-xs text-muted-foreground w-14">({first > 0 ? ((r.value / first) * 100).toFixed(1) : "0.0"}%)</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* =========================================================
   LAYOUT PERSISTENCE
========================================================= */

const DASHBOARD_LAYOUT_KEY = "dashboard_layout";
type StoredLayout = { order: string[]; hidden: string[]; };

function loadStoredLayout(): StoredLayout | null {
  try {
    const raw = localStorage.getItem(DASHBOARD_LAYOUT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return { order: Array.isArray(parsed?.order) ? parsed.order : [], hidden: Array.isArray(parsed?.hidden) ? parsed.hidden : [] };
  } catch (error) { console.error("Failed to read dashboard layout:", error); return null; }
}

function storeLayout(order: string[], hidden: string[]) {
  try { localStorage.setItem(DASHBOARD_LAYOUT_KEY, JSON.stringify({ order, hidden })); } catch (error) { console.error("Failed to save dashboard layout:", error); }
}

/* =========================================================
   MAIN DASHBOARD COMPONENT
========================================================= */

type DashboardWorkspace = {
  tenant_id: number | null;
  industry: string | null;
  launched: boolean;
};

type EducationDashboardData = {
  enquiries: number;
  active_courses: number;
  active_branches: number;
  active_batches: number;
  pipeline: { stage: string; count: number }[];
};

function Dashboard() {
  const { user, loading } = useAuth();
  const workspace = useQuery({
    queryKey: ["dashboard-workspace", user?.id, user?.tenant_id],
    queryFn: () => apiFetch<DashboardWorkspace>("/api/v1/dashboard/workspace"),
    enabled: !!user,
  });

  if (loading || workspace.isLoading) {
    return <p role="status" className="p-8 text-muted-foreground">Loading workspace…</p>;
  }
  if (!user || workspace.isError || !workspace.data) {
    return <p role="alert" className="p-8 text-destructive">Could not load your workspace.</p>;
  }

  const { tenant_id: tenantId, industry, launched } = workspace.data;
  if (!launched) {
    return (
      <Card className="mx-auto mt-12 max-w-xl">
        <CardHeader><CardTitle>Your CRM hasn’t been launched yet</CardTitle></CardHeader>
        <CardContent>Please contact your SuperAdmin to launch your CRM.</CardContent>
      </Card>
    );
  }
  if (industry === "fintech" && tenantId !== null) {
    return <FintechDashboard key={tenantId} tenantId={tenantId} userId={user.id} />;
  }
  if (industry === "education" && tenantId !== null) {
    return <EducationDashboard key={tenantId} tenantId={tenantId} userId={user.id} />;
  }
  return <GeneralDashboard tenantId={tenantId} userId={user.id} />;
}

function EducationDashboard({ tenantId, userId }: { tenantId: number; userId: string | number }) {
  const [days, setDays] = useState(30);
  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard-education", tenantId, userId, days],
    queryFn: () => apiFetch<EducationDashboardData>(`/api/v1/dashboard/industry/education?days=${days}`),
  });
  useRealtimeTable("leads", [["dashboard-education", tenantId, userId]]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Education dashboard</h1>
          <p className="text-sm text-muted-foreground">Track enquiries, courses, branches, and batches.</p>
        </div>
        <label className="grid gap-1 text-sm">
          Enquiry date range
          <select className="rounded-lg border bg-background px-3 py-2" value={days} onChange={(event) => setDays(Number(event.target.value))}>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </label>
      </div>
      {isLoading && <p role="status" className="text-muted-foreground">Loading education metrics…</p>}
      {isError && <p role="alert" className="text-destructive">Could not load education metrics.</p>}
      {data && (
        <>
          <WorkspaceMetrics items={[
            ["Enquiries", data.enquiries],
            ["Active courses", data.active_courses],
            ["Active branches", data.active_branches],
            ["Active batches", data.active_batches],
          ]} />
          <Card>
            <CardHeader><CardTitle>Enquiry pipeline</CardTitle></CardHeader>
            <CardContent>
              {data.pipeline.length ? (
                <dl className="divide-y">
                  {data.pipeline.map(({ stage, count }) => (
                    <div key={stage} className="flex justify-between py-2">
                      <dt className="capitalize">{stage.replace(/[_-]/g, " ")}</dt>
                      <dd className="tabular-nums">{count.toLocaleString()}</dd>
                    </div>
                  ))}
                </dl>
              ) : <p className="text-sm text-muted-foreground">No enquiries in this date range.</p>}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

function GeneralDashboard({ tenantId, userId }: { tenantId: number | null; userId: string | number }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard-general", tenantId, userId],
    queryFn: () => apiFetch<{ total_leads: number; open_deals: number; won: number; tasks_today: number }>("/api/v1/dashboard/stats"),
  });
  useRealtimeTable("leads", [["dashboard-general", tenantId, userId]]);
  useRealtimeTable("tasks", [["dashboard-general", tenantId, userId]]);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">CRM dashboard</h1>
      {isLoading && <p role="status" className="text-muted-foreground">Loading dashboard…</p>}
      {isError && <p role="alert" className="text-destructive">Could not load dashboard metrics.</p>}
      {data && <WorkspaceMetrics items={[
        ["Total leads", data.total_leads], ["Open deals", data.open_deals],
        ["Won leads", data.won], ["Tasks today", data.tasks_today],
      ]} />}
    </div>
  );
}

function WorkspaceMetrics({ items }: { items: [string, number][] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {items.map(([title, value]) => (
        <Card key={title}>
          <CardHeader><CardTitle className="text-sm text-muted-foreground">{title}</CardTitle></CardHeader>
          <CardContent className="text-2xl font-semibold tabular-nums">{value.toLocaleString()}</CardContent>
        </Card>
      ))}
    </div>
  );
}

function FintechDashboard({ tenantId, userId }: { tenantId: number; userId: string | number }) {
  const [editing, setEditing] = useState(false);
  const [order, setOrder] = useState<string[]>(KPI_WIDGETS.map((w) => w.id));
  const [hidden, setHidden] = useState<string[]>([]);
  const [signupTenant, setSignupTenant] = useState<any>(null);
  
  // ⭐ Hardcoded UK hataya, ab empty country rakhi hai
  const [filters, setFilters] = useState<Filters>({
    days: "30",
    country: "", 
    loanType: "all",
  });

  /* ---------------- TENANT SETTINGS (Country fetch) ---------------- */

  const { data: tenantData, isLoading: tenantLoading } = useQuery({
    queryKey: ["tenant-me", tenantId, userId],
    queryFn: () => apiFetch<any>("/api/v1/tenant/me"),
  });

  // Tenant ki country (e.g., India) set karein
  const defaultCountry = tenantData?.country || "all";

  useEffect(() => {
    if (tenantData?.country && filters.country !== tenantData.country) {
      setFilters((prev) => ({ ...prev, country: tenantData.country }));
    }
  }, [tenantData]);

  /* ---------------- CURRENCY ---------------- */

  const { format, formatCompact } = useCurrency();
  const formatCurrency = (n: number | string | null | undefined) => format(n);
  const compactCurrency = (n: number | string | null | undefined) => formatCompact(n).replace(/\.0(?=[a-zA-Z]|$)/, "");
  const money: Money = { format: formatCurrency, compact: compactCurrency };

  /* ---------------- API QUERIES ---------------- */

  // ⭐ Dashboard queries ab tenantLoading ke baad hi chalengi
  const { data: kpi, isError: kpiError } = useQuery({
    queryKey: ["dashboard-stats", tenantId, userId, filters],
    queryFn: () => fetchKpis(filters),
    enabled: !tenantLoading,
  });

  const { data: monthly = [], isLoading: monthlyLoading } = useQuery({
    queryKey: ["dashboard-revenue", tenantId, userId, filters],
    queryFn: () => fetchMonthlyRevenue(filters),
    enabled: !tenantLoading,
  });

  const { data: sources = [], isLoading: sourcesLoading } = useQuery({
    queryKey: ["dashboard-lead-sources", tenantId, userId, filters],
    queryFn: () => fetchSources(filters),
    enabled: !tenantLoading,
  });

  const { data: funnel = [], isLoading: funnelLoading } = useQuery({
    queryKey: ["dashboard-funnel", tenantId, userId, filters],
    queryFn: () => fetchFunnel(filters),
    enabled: !tenantLoading,
  });

  const { data: performers = [], isLoading: performersLoading } = useQuery({
    queryKey: ["dashboard-top-performers", tenantId, userId, filters],
    queryFn: () => fetchTopPerformers(filters),
    enabled: !tenantLoading,
  });

  const { data: lenders = [], isLoading: lendersLoading } = useQuery({
    queryKey: ["dashboard-top-lenders", tenantId, userId, filters],
    queryFn: () => fetchLenders(filters),
    retry: false,
    enabled: !tenantLoading,
  });

  const { data: loanTypes = [], isLoading: loanTypesLoading } = useQuery({
    queryKey: ["dashboard-loan-types", tenantId, userId, filters],
    queryFn: () => fetchLoanTypes(filters),
    retry: false,
    enabled: !tenantLoading,
  });

  const { data: applications = [], isLoading: applicationsLoading } = useQuery({
    queryKey: ["dashboard-recent-applications", tenantId, userId, filters],
    queryFn: () => fetchRecentApplications(filters),
    retry: false,
    enabled: !tenantLoading,
  });

  const { data: tasks = [], isLoading: tasksLoading } = useQuery({
    queryKey: ["dashboard-tasks", tenantId, userId, filters],
    queryFn: () => fetchTasks(filters),
    retry: false,
    enabled: !tenantLoading,
  });

  /* ---------------- REALTIME ---------------- */

  useRealtimeTable("leads", [["dashboard-stats"], ["dashboard-funnel"], ["dashboard-lead-sources"], ["dashboard-revenue"], ["dashboard-pipeline"], ["dashboard-top-lenders"], ["dashboard-loan-types"], ["dashboard-recent-applications"]]);
  useRealtimeTable("tasks", [["dashboard-stats"], ["dashboard-tasks"]]);
  useRealtimeTable("meetings", [["dashboard-stats"]]);
  useRealtimeTable("it_tickets", [["dashboard-stats"]]);
  useRealtimeTable("activities", [["dashboard-activities"]]);

  /* ---------------- SIGNUP TENANT ---------------- */

  useEffect(() => {
    const storedTenant = sessionStorage.getItem("signup_tenant");
    if (storedTenant) {
      try { setSignupTenant(JSON.parse(storedTenant)); } catch (error) { console.error("Failed to read signup tenant:", error); }
    }
  }, []);

  /* ---------------- LOAD SAVED LAYOUT ---------------- */

  useEffect(() => {
    const stored = loadStoredLayout();
    if (!stored) return;
    if (stored.order.length > 0) {
      setOrder(stored.order.filter((id) => KPI_WIDGETS.some((w) => w.id === id)).concat(KPI_WIDGETS.map((w) => w.id).filter((id) => !stored.order.includes(id))));
    }
    setHidden(stored.hidden.filter((id) => KPI_WIDGETS.some((w) => w.id === id)));
  }, []);

  const saveLayout = (nextOrder: string[], nextHidden: string[]) => { storeLayout(nextOrder, nextHidden); };

  /* ---------------- DRAG / DROP ---------------- */

  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const oldIndex = order.indexOf(String(active.id));
    const newIndex = order.indexOf(String(over.id));
    const next = arrayMove(order, oldIndex, newIndex);
    setOrder(next);
    saveLayout(next, hidden);
  };

  const hideWidget = (id: string) => { const next = [...hidden, id]; setHidden(next); saveLayout(order, next); };
  const showAll = () => { setHidden([]); saveLayout(order, []); };
  const resetLayout = () => { const def = KPI_WIDGETS.map((w) => w.id); setOrder(def); setHidden([]); saveLayout(def, []); };

  const orderedSpecs = useMemo(() => order.map((id) => KPI_WIDGETS.find((w) => w.id === id)).filter(Boolean) as KpiSpec[], [order]);

  /* ---------------- DERIVED ---------------- */

  const lendersTotal = lenders.reduce((s, l) => s + l.value, 0);
  const lendersView = lenders.slice(0, 5);
  const useLoanTypes = loanTypes.length > 0;
  const donutData: { name: string; value: number }[] = useLoanTypes ? loanTypes : sources;
  const donutTotal = donutData.reduce((s, d) => s + d.value, 0);
  const donutLoading = loanTypesLoading || (!useLoanTypes && sourcesLoading);
  const topPerformers = performers.slice(0, 4);
  const bestSlice = donutData.length ? donutData.reduce((a, b) => (b.value > a.value ? b : a)) : undefined;

  const insights = [
    { icon: TrendingUp, tone: "blue" as Tone, title: `${kpi?.qualified ?? 0} qualified leads`, sub: "Ready to move into applications.", to: "/leads", search: { status: "qualified" } as Record<string, string> },
    { icon: Target, tone: "purple" as Tone, title: `Approval rate ${(kpi?.approvalRate ?? 0).toFixed(1)}%`, sub: `${kpi?.approved ?? 0} approved out of ${kpi?.applications ?? 0} applications.`, to: "/pipeline", search: undefined },
    { icon: Lightbulb, tone: "amber" as Tone, title: bestSlice ? `Best performing: ${formatStage(bestSlice.name)}` : "Best performing product", sub: bestSlice ? `Leading with ${donutTotal > 0 ? ((bestSlice.value / donutTotal) * 100).toFixed(1) : "0.0"}% of ${useLoanTypes ? "disbursements" : "leads"}.` : "Not enough data yet.", to: "/leads", search: undefined },
  ];

  const setFilter = (key: keyof Filters, value: string) => setFilters((prev) => ({ ...prev, [key]: value }));

  /* ---------------- RENDER ---------------- */

  if (tenantLoading) {
    return <div className="p-8 text-center text-muted-foreground">Loading workspace settings...</div>;
  }

  return (
    <div className="space-y-6">
      {/* ================= HEADER ================= */}

      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="flex items-center gap-4 min-w-0">
          <div className="h-14 w-14 rounded-2xl bg-blue-500/10 text-blue-500 border border-blue-500/20 flex items-center justify-center">
            <Handshake className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-3xl font-bold leading-tight" style={{ fontFamily: "var(--font-display)" }}>Loan DSA CRM Dashboard</h1>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live
              </span>
            </div>
            <p className="text-muted-foreground text-sm mt-1">Manage leads, loan applications, lenders, DSAs and commissions.</p>
          </div>
        </div>

        <div className="flex flex-col gap-2 xl:items-end xl:shrink-0 xl:pt-2">
         <div className="flex items-center gap-2 flex-wrap xl:flex-nowrap">
          <div className="relative">
            {/* ⭐ UK Flag ki jagah ab dynamic country ke hisaab se icon dikhega */}
            {filters.country?.toLowerCase() === "uk" || filters.country?.toLowerCase() === "united kingdom" ? (
              <UkFlag className="pointer-events-none absolute left-3 top-1/2 h-4 w-6 -translate-y-1/2" />
            ) : (
              <Globe className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            )}
            <select
              value={filters.country}
              onChange={(e) => setFilter("country", e.target.value)}
              className={`${SELECT_CLASS} pl-11`}
              aria-label="Country"
            >
              {/* ⭐ Dynamic country options */}
              {defaultCountry !== "all" && <option value={defaultCountry}>{defaultCountry}</option>}
              <option value="all">All Countries</option>
            </select>
          </div>

          <select value={filters.loanType} onChange={(e) => setFilter("loanType", e.target.value)} className={SELECT_CLASS} aria-label="Loan type">
            <option value="all">All Loan Types</option>
            <option value="mortgage">Mortgage</option>
            <option value="business">Business Loan</option>
            <option value="personal">Personal Loan</option>
            <option value="working_capital">Working Capital</option>
          </select>

          <div className="relative">
            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <select value={filters.days} onChange={(e) => setFilter("days", e.target.value)} className={`${SELECT_CLASS} pl-9`} aria-label="Date range">
              <option value="7">Last 7 Days</option>
              <option value="30">Last 30 Days</option>
              <option value="90">Last 90 Days</option>
              <option value="365">Last 12 Months</option>
            </select>
          </div>
         </div>

         <div className="flex items-center gap-2 flex-wrap xl:justify-end">
          {editing && hidden.length > 0 && <Button variant="outline" onClick={showAll} className="gap-2 rounded-xl border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"><Eye className="h-4 w-4" /> Show all ({hidden.length})</Button>}
          {editing && <Button variant="outline" onClick={resetLayout} className="gap-2 rounded-xl border-violet-500/40 text-violet-600 dark:text-violet-400 hover:bg-violet-500/10"><RotateCcw className="h-4 w-4" /> Reset</Button>}
          <Button onClick={() => setEditing(!editing)} className="gap-2 rounded-xl bg-blue-600 text-white hover:bg-blue-500 shadow-md shadow-blue-600/20"><Settings2 className="h-4 w-4" /> {editing ? "Done" : "Customize"}</Button>
         </div>
        </div>
      </div>

      {/* ================= API ERROR ================= */}

      {kpiError && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4">
          <p className="text-sm text-red-500">Failed to load dashboard statistics. Please check your backend/API connection.</p>
        </div>
      )}

      {/* ================= KPI ROW ================= */}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={order} strategy={horizontalListSortingStrategy}>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {orderedSpecs.map((spec) => (
              <SortableKpi key={spec.id} spec={spec} kpi={kpi} hidden={hidden.includes(spec.id)} onHide={() => hideWidget(spec.id)} editing={editing} money={money} />
            ))}
          </div>
        </SortableContext>
      </DndContext>

      {/* ================= SALES PIPELINE + DISBURSEMENT TREND + TOP LENDERS ================= */}

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-12 gap-4">
        <Card className={`xl:col-span-4 ${PANEL}`}>
          <CardHeader><SectionTitle icon={Filter} title="Sales Pipeline" subtitle="(Leads to Disbursement)" tone="orange" /></CardHeader>
          <CardContent>
            <div className="min-h-64 flex items-center">
              {funnelLoading ? <EmptyState text="Loading funnel..." /> : funnel.length === 0 ? <EmptyState text="No funnel data." /> : <div className="w-full"><SalesFunnel data={funnel} /></div>}
            </div>
          </CardContent>
        </Card>

        <Card className={`xl:col-span-5 ${PANEL}`}>
          <CardHeader><SectionTitle icon={TrendingUp} title="Disbursement Trend" tone="blue" /></CardHeader>
          <CardContent>
            <div className="h-64">
              {monthlyLoading ? <EmptyState text="Loading revenue..." /> : (
                <ResponsiveContainer>
                  <AreaChart data={monthly}>
                    <defs><linearGradient id="rev" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={CHART_RAW[0]} stopOpacity={0.45} /><stop offset="100%" stopColor={CHART_RAW[0]} stopOpacity={0} /></linearGradient></defs>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} vertical={false} />
                    <XAxis dataKey="label" fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => compactCurrency(Number(v))} />
                    <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: "var(--popover-foreground)" }} itemStyle={{ color: "var(--popover-foreground)" }} formatter={(v: number) => formatCurrency(v)} />
                    <Area type="monotone" dataKey="revenue" stroke={CHART_RAW[0]} fill="url(#rev)" strokeWidth={2.5} dot={{ r: 3, fill: "var(--card)", stroke: CHART_RAW[0], strokeWidth: 2 }} />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className={`lg:col-span-2 xl:col-span-3 ${PANEL}`}>
          <CardHeader><SectionTitle icon={Landmark} title="Top Lenders" subtitle="(by Disbursement)" tone="cyan" /></CardHeader>
          <CardContent>
            {lendersLoading ? <EmptyState text="Loading lenders..." /> : lendersView.length === 0 ? <EmptyState text="No lender data." /> : (
              <div className="space-y-3">
                {lendersView.map((l, i) => {
                  const pct = l.percent ?? (lendersTotal > 0 ? (l.value / lendersTotal) * 100 : 0);
                  return (
                    <div key={`${l.name}-${i}`} className="flex items-center gap-3">
                      <div className={`h-9 w-9 shrink-0 rounded-full flex items-center justify-center text-xs font-bold ${avatarTone(l.name)}`}>{initials(l.name)}</div>
                      <p className="flex-1 min-w-0 text-sm font-medium truncate">{l.name}</p>
                      <p className="text-sm font-semibold">{compactCurrency(l.value)}</p>
                      <p className="w-12 text-right text-xs text-muted-foreground">{pct.toFixed(1)}%</p>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ================= LOAN TYPES + AGENTS + AI INSIGHTS ================= */}

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-12 gap-4">
        <Card className={`xl:col-span-4 ${PANEL}`}>
          <CardHeader><SectionTitle icon={PieChartIcon} title={useLoanTypes ? "Loan Type Performance" : "Lead Sources"} tone="purple" /></CardHeader>
          <CardContent>
            {donutLoading ? <EmptyState text="Loading..." /> : donutData.length === 0 ? <EmptyState text="No data available." /> : (
              <div className="flex items-center gap-4">
                <div className="relative h-44 w-44 shrink-0">
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie data={donutData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={3} stroke="none">
                        {donutData.map((_, i) => <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} />)}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: "var(--popover-foreground)" }} labelStyle={{ color: "var(--popover-foreground)" }} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <p className="text-lg font-bold" style={{ fontFamily: "var(--font-display)" }}>{useLoanTypes ? compactCurrency(donutTotal) : donutTotal}</p>
                    <p className="text-xs text-muted-foreground">{useLoanTypes ? "Disbursed" : "Leads"}</p>
                  </div>
                </div>
                <div className="flex-1 min-w-0 space-y-2 text-sm">
                  {donutData.slice(0, 5).map((d, i) => (
                    <div key={`${d.name}-${i}`} className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full shrink-0" style={{ background: DONUT_COLORS[i % DONUT_COLORS.length] }} />
                      <span className="flex-1 truncate text-muted-foreground">{formatStage(d.name)}</span>
                      <span className="font-semibold">{donutTotal > 0 ? ((d.value / donutTotal) * 100).toFixed(1) : "0.0"}%</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className={`xl:col-span-5 ${PANEL}`}>
          <CardHeader className="flex flex-row items-center justify-between"><SectionTitle icon={Users} title="DSA / Agent Performance" tone="green" /><ViewAll to="/leads" /></CardHeader>
          <CardContent>
            {performersLoading ? <EmptyState text="Loading top performers..." /> : topPerformers.length === 0 ? <EmptyState text="No performer data available." /> : (
              <div className="overflow-x-auto rounded-xl border border-border/60">
                <div className="min-w-125">
                  <div className="grid grid-cols-[1.6fr_0.7fr_0.7fr_1fr_1fr] gap-3 px-4 py-2.5 text-xs uppercase tracking-wide text-muted-foreground bg-muted/40 border-b border-border/60">
                    <span>DSA / Agent</span><span>Leads</span><span>Deals</span><span>Disbursed</span><span>Commission</span>
                  </div>
                  <div className="divide-y divide-border/60">
                    {topPerformers.map((p, index) => (
                      <div key={`${p.name}-${index}`} className="grid grid-cols-[1.6fr_0.7fr_0.7fr_1fr_1fr] gap-3 px-4 py-3 items-center hover:bg-muted/30 transition-colors">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`h-8 w-8 shrink-0 rounded-full flex items-center justify-center text-[11px] font-bold ${avatarTone(p.name)}`}>{initials(p.name)}</div>
                          <p className="font-medium text-sm truncate">{p.name}</p>
                        </div>
                        <p className="text-sm">{p.lead_count ?? "—"}</p>
                        <p className="text-sm">{p.deals ?? "—"}</p>
                        <p className="text-sm font-semibold">{compactCurrency(p.revenue)}</p>
                        <p className="text-sm">{p.commission !== undefined ? formatCurrency(p.commission) : "—"}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className={`lg:col-span-2 xl:col-span-3 rounded-2xl border ${TONES.green.card}`}>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${TONES.green.soft}`}><Sparkles className="h-4 w-4" /></div>
              <CardTitle className="text-base font-semibold">AI Insights</CardTitle>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">AI</span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {insights.map((item) => {
                const Icon = item.icon;
                return (
                  <Link key={item.title} to={item.to} search={item.search as never} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-background/60 transition-colors">
                    <div className={`h-10 w-10 shrink-0 rounded-full flex items-center justify-center ${TONES[item.tone].soft}`}><Icon className="h-4 w-4" /></div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate">{item.title}</p>
                      <p className="text-xs text-muted-foreground truncate">{item.sub}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </Link>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ================= RECENT APPLICATIONS + TASKS ================= */}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <Card className={`xl:col-span-8 ${PANEL}`}>
          <CardHeader className="flex flex-row items-center justify-between"><SectionTitle icon={FileText} title="Recent Applications" tone="blue" /><ViewAll to="/pipeline" /></CardHeader>
          <CardContent>
            {applicationsLoading ? <EmptyState text="Loading applications..." /> : applications.length === 0 ? <EmptyState text="No recent applications." /> : (
              <div className="overflow-x-auto rounded-xl border border-border/60">
                <div className="min-w-180">
                  <div className="grid grid-cols-[90px_1.2fr_1fr_90px_1fr_110px_1fr_80px] gap-3 px-4 py-2.5 text-xs uppercase tracking-wide text-muted-foreground bg-muted/40 border-b border-border/60">
                    <span>App ID</span><span>Applicant</span><span>Loan Type</span><span>Amount</span><span>Lender</span><span>Status</span><span>DSA / Agent</span><span>Updated</span>
                  </div>
                  <div className="divide-y divide-border/60">
                    {applications.slice(0, 5).map((a, i) => (
                      <div key={`${a.id}-${i}`} className="grid grid-cols-[90px_1.2fr_1fr_90px_1fr_110px_1fr_80px] gap-3 px-4 py-3 items-center text-sm hover:bg-muted/30 transition-colors">
                        <span className="text-xs text-muted-foreground truncate">{a.id}</span>
                        <span className="font-medium truncate">{a.applicant}</span>
                        <span className="truncate text-muted-foreground">{a.loanType}</span>
                        <span className="font-semibold">{formatCurrency(a.amount)}</span>
                        <span className="truncate">{a.lender}</span>
                        <span><span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClass(a.status)}`}>{formatStage(a.status)}</span></span>
                        <span className="truncate">{a.agent}</span>
                        <span className="text-xs text-muted-foreground">{timeAgo(a.updated)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className={`xl:col-span-4 ${PANEL}`}>
          <CardHeader className="flex flex-row items-center justify-between"><SectionTitle icon={CheckSquare} title="My Tasks & Follow-ups" tone="orange" /><ViewAll to="/tasks" /></CardHeader>
          <CardContent>
            {tasksLoading ? <EmptyState text="Loading tasks..." /> : tasks.length === 0 ? <EmptyState text="No tasks for today." /> : (
              <div className="space-y-2">
                {tasks.slice(0, 5).map((t) => (
                  <div key={t.id} className="flex items-center gap-3 rounded-xl border border-border/50 bg-muted/30 px-3 py-2.5 text-sm">
                    <span className={`h-4 w-4 shrink-0 rounded border ${t.done ? "bg-emerald-500 border-emerald-500" : "border-border"}`} />
                    <p className={`flex-1 min-w-0 truncate ${t.done ? "line-through text-muted-foreground" : ""}`}>{t.title}</p>
                    {t.badge ? <span className="shrink-0 rounded-full bg-orange-500/15 px-2 py-0.5 text-xs font-medium text-orange-600 dark:text-orange-400">{t.badge}</span> : t.due ? <span className="shrink-0 text-xs text-muted-foreground">{isNaN(new Date(t.due).getTime()) ? t.due : new Date(t.due).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span> : null}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ================= SIGNUP SUCCESS MODAL ================= */}

      {signupTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="w-[90%] max-w-md rounded-2xl border border-border/60 bg-background p-6 shadow-2xl">
            <div className="mb-5">
              <h2 className="text-2xl font-bold">Welcome {signupTenant.name}! 🎉</h2>
              <p className="mt-2 text-sm text-muted-foreground">Your CRM account has been created successfully.</p>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Aapka Webhook URL:</label>
              <div className="flex gap-2">
                <input readOnly value={signupTenant.webhook_url} className="flex-1 min-w-0 rounded-xl border bg-muted px-3 py-2 text-sm" />
                <Button className="rounded-xl bg-blue-600 text-white hover:bg-blue-500" onClick={() => { navigator.clipboard.writeText(signupTenant.webhook_url); toast.success("Webhook URL copied!"); }}>Copy</Button>
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <Button className="rounded-xl bg-blue-600 text-white hover:bg-blue-500" onClick={() => { sessionStorage.removeItem("signup_tenant"); setSignupTenant(null); }}>Continue to Dashboard</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}