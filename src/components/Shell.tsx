import Link from "next/link";
import { logoutAction } from "@/app/actions";
import { ServiceWorker } from "./ServiceWorker";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/activity", label: "Activity" },
  { href: "/notifications", label: "Notifications" },
  { href: "/announcements", label: "Announcements" },
  { href: "/profile", label: "Profile" },
  { href: "/settings", label: "Settings" },
  { href: "/referrals", label: "Referrals" },
  { href: "/feedback", label: "Feedback" },
  { href: "/profit-uploads", label: "Profit uploads" },
  { href: "/help", label: "Help" },
];

export function Shell({ children, user }: { children: React.ReactNode; user?: { username: string; accountId: string; role?: string } | null }) {
  const isOwner = user?.role === "owner";
  const isDeveloper = user?.role === "developer";
  const nav = isOwner ? [...NAV, { href: "/admin", label: "Admin" }] : isDeveloper ? [...NAV, { href: "/developer", label: "Developer" }] : NAV;
  return (
    <div className="flex min-h-dvh flex-col">
      <ServiceWorker />
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:p-2 focus:text-black">Skip to content</a>
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link href={user ? "/dashboard" : "/"} className="text-lg font-bold tracking-tight text-weaver-600 dark:text-blue-400">FOREX WEAVER</Link>
          {user ? (
            <>
              <nav aria-label="Main" className="hidden items-center gap-1 sm:flex">
                {nav.map((n) => <Link key={n.href} href={n.href} className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800">{n.label}</Link>)}
                <form action={logoutAction}><button className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800">Log out</button></form>
              </nav>
              <span className="truncate text-sm text-slate-600 sm:hidden dark:text-slate-400">{user.username}</span>
            </>
          ) : (
            <nav aria-label="Account" className="flex items-center gap-2">
              <Link href="/login" className="btn-secondary">Log in</Link>
              <Link href="/register" className="btn">Create free account</Link>
            </nav>
          )}
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-32 sm:pb-8">{children}</main>
      {user && (
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex gap-1 overflow-x-auto border-t border-slate-200 bg-white px-2 pb-[env(safe-area-inset-bottom)] sm:hidden dark:border-slate-800 dark:bg-slate-900">
          {nav.map((n) => <Link key={n.href} href={n.href} className="flex min-h-14 shrink-0 items-center justify-center px-3 text-sm font-medium">{n.label}</Link>)}
          <form action={logoutAction} className="shrink-0"><button className="flex min-h-14 items-center justify-center px-3 text-sm font-medium">Log out</button></form>
        </nav>
      )}
    </div>
  );
}
