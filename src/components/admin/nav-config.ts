import type { Permission } from "@/lib/auth";

export interface AdminNavItem { href: string; label: string; icon: string; perms: Permission[] }
export interface AdminNavGroup { label: string; items: AdminNavItem[] }

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    label: "Overview",
    items: [
      { href: "/admin", label: "Dashboard", icon: "LayoutDashboard", perms: ["dashboard.view"] },
      { href: "/admin/analytics", label: "Analytics", icon: "ChartColumn", perms: ["analytics.view"] },
    ],
  },
  {
    label: "Content",
    items: [
      { href: "/admin/articles", label: "Articles", icon: "FileText", perms: ["articles.create", "articles.edit_any"] },
      { href: "/admin/media", label: "Media library", icon: "Image", perms: ["media.upload", "media.manage"] },
      { href: "/admin/categories", label: "Categories", icon: "Folder", perms: ["categories.manage"] },
      { href: "/admin/tags", label: "Tags", icon: "Hash", perms: ["tags.manage"] },
      { href: "/admin/authors", label: "Authors", icon: "PenLine", perms: ["authors.manage"] },
      { href: "/admin/comments", label: "Comments", icon: "MessageSquare", perms: ["comments.moderate"] },
      { href: "/admin/pages", label: "Pages", icon: "Files", perms: ["pages.manage"] },
    ],
  },
  {
    label: "Audience",
    items: [
      { href: "/admin/subscribers", label: "Subscribers", icon: "Users", perms: ["subscribers.manage"] },
      { href: "/admin/newsletter", label: "Newsletter", icon: "Mail", perms: ["newsletter.manage"] },
      { href: "/admin/messages", label: "Messages", icon: "Inbox", perms: ["contact.manage"] },
    ],
  },
  {
    label: "Monetization",
    items: [
      { href: "/admin/ads", label: "Advertisements", icon: "Megaphone", perms: ["ads.manage"] },
      { href: "/admin/ads/placements", label: "Ad placements", icon: "LayoutTemplate", perms: ["ads.manage"] },
      { href: "/admin/ads/campaigns", label: "Campaigns", icon: "Target", perms: ["ads.manage"] },
      { href: "/admin/advertisers", label: "Advertisers", icon: "Building2", perms: ["advertisers.manage"] },
      { href: "/admin/inquiries", label: "Inquiries", icon: "Handshake", perms: ["advertisers.manage"] },
      { href: "/admin/sponsored", label: "Sponsored content", icon: "BadgeDollarSign", perms: ["sponsored.manage"] },
    ],
  },
  {
    label: "Site",
    items: [
      { href: "/admin/seo", label: "SEO", icon: "Search", perms: ["seo.manage"] },
      { href: "/admin/seo?tab=integrations", label: "Marketing", icon: "Sparkles", perms: ["seo.manage"] },
      { href: "/admin/navigation", label: "Navigation", icon: "Menu", perms: ["navigation.manage"] },
      { href: "/admin/settings", label: "Site settings", icon: "Settings", perms: ["settings.manage"] },
      { href: "/admin/users", label: "User management", icon: "ShieldCheck", perms: ["users.manage"] },
      { href: "/admin/activity", label: "Activity log", icon: "History", perms: ["activity.view"] },
      { href: "/admin/system", label: "System status", icon: "Activity", perms: ["settings.manage"] },
    ],
  },
];
