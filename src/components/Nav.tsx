"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navLinks = [
  { href: "/onboarding", label: "Onboarding", icon: "\u{1F680}" },
  { href: "/dashboard", label: "Dashboard", icon: "\u{1F4CA}" },
  { href: "/timeline", label: "Timeline", icon: "\u{1F4C5}" },
  { href: "/checkin/daily", label: "Daily Check-in", icon: "\u2600\uFE0F" },
  { href: "/review/weekly", label: "Weekly Review", icon: "\u{1F4CB}" },
  { href: "/coach", label: "Coach", icon: "\u{1F916}" },
  { href: "/plan", label: "Plan", icon: "\u{1F3AF}" },
  { href: "/risks", label: "Risks", icon: "\u26A0\uFE0F" },
  { href: "/settings", label: "Settings", icon: "\u2699\uFE0F" },
];

export default function Nav() {
  const pathname = usePathname();

  return (
    <aside className="fixed top-0 left-0 h-screen w-60 bg-[#141414] border-r border-[#2a2a2a] flex flex-col z-50">
      <div className="px-6 py-6 border-b border-[#2a2a2a]">
        <h1 className="text-xl font-bold text-[#ededed] tracking-tight">
          LifeOS Coach
        </h1>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navLinks.map((link) => {
          const isActive = pathname === link.href || pathname.startsWith(link.href + "/");

          return (
            <Link
              key={link.href}
              href={link.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-blue-500/20 text-blue-400"
                  : "text-[#ededed]/70 hover:bg-white/5 hover:text-[#ededed]"
              }`}
            >
              <span className="text-base">{link.icon}</span>
              <span>{link.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
