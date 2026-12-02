// The module map from the master brief, with honest build status.
export type ModuleStatus = "available" | "partial" | "planned";
export type Module = { name: string; status: ModuleStatus; phase: number; note?: string; href?: string };

export const MODULE_GROUPS: { id: string; title: string; modules: Module[] }[] = [
  {
    id: "global",
    title: "Global modules",
    modules: [
      { name: "Command Center", status: "available", phase: 1, href: "/" },
      { name: "Goal Manager", status: "available", phase: 1, href: "/goals" },
      { name: "Master Task Manager", status: "available", phase: 1, href: "/tasks" },
      { name: "Milestones", status: "available", phase: 1, href: "/milestones" },
      { name: "Settings, backup and restore", status: "available", phase: 1, href: "/settings" },
      { name: "Archive", status: "available", phase: 1, href: "/archive" },
      { name: "Master Calendar", status: "planned", phase: 2, note: "Starts with wedding deadlines, then every module" },
      { name: "Financial Command Center", status: "planned", phase: 3 },
      { name: "Visual Action Board", status: "planned", phase: 6 },
      { name: "Habit Tracker", status: "planned", phase: 6 },
      { name: "Monthly Personal CEO Review", status: "planned", phase: 6 },
      { name: "Gratitude and Prayer Journal", status: "planned", phase: 5 },
      { name: "Document Vault and imports", status: "planned", phase: 6 },
    ],
  },
  {
    id: "my-life",
    title: "My Life",
    modules: [
      { name: "Goals and milestones for every My Life area", status: "available", phase: 1, href: "/life/my-life" },
      { name: "Faith and Purpose", status: "planned", phase: 5 },
      { name: "Health and Wellness", status: "planned", phase: 5 },
      { name: "Personal finances", status: "planned", phase: 3 },
      { name: "Career and Leadership", status: "planned", phase: 5 },
      { name: "Travel and Experiences", status: "partial", phase: 5, note: "Trips are tracked as milestones today, with overlap flags" },
      { name: "Little Luxuries tracker", status: "partial", phase: 5, note: "Tracked as a numerical goal today" },
    ],
  },
  {
    id: "wedding",
    title: "Our Life",
    modules: [
      { name: "Relationship milestones and shared goals", status: "available", phase: 1, href: "/life/our-life" },
      { name: "Relationship dashboard", status: "planned", phase: 2 },
      { name: "Wedding HQ: budget, guests, vendors, timeline", status: "planned", phase: 2 },
      { name: "Decision register (with historical imports)", status: "planned", phase: 2 },
      { name: "Shared finances", status: "planned", phase: 3 },
      { name: "Couples vision board", status: "planned", phase: 6 },
      { name: "Invitation-only shared access", status: "planned", phase: 6 },
    ],
  },
  {
    id: "legacy",
    title: "My Legacy",
    modules: [
      { name: "Business goals with proposed and approved targets", status: "available", phase: 1, href: "/life/my-legacy" },
      { name: "Revenue, expenses and invoices", status: "planned", phase: 4 },
      { name: "Brand partnership CRM", status: "planned", phase: 4 },
      { name: "Content calendar for the five series", status: "planned", phase: 4 },
      { name: "Creator commerce and platform metrics", status: "planned", phase: 4 },
      { name: "Intellectual property and Creator Pyramid", status: "planned", phase: 4 },
    ],
  },
  { id: "finance", title: "Finance", modules: [{ name: "Personal, shared, wedding, travel and business views", status: "planned", phase: 3 }] },
];
