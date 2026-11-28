"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/editor/icons";

const ITEMS = [
  { href: "/dashboard", label: "Posts", icon: "posts" },
  { href: "/dashboard/topics", label: "Topics", icon: "label" },
  { href: "/dashboard/stories", label: "Community stories", icon: "note" },
  { href: "/dashboard/newsletter", label: "Newsletter", icon: "mail" },
  { href: "/dashboard/subscribers", label: "Subscribers", icon: "people" },
  { href: "/dashboard/settings", label: "Settings", icon: "gear" },
];

export function DashNav({ pendingStories = 0 }: { pendingStories?: number }) {
  const path = usePathname();
  return (
    <ul>
      {ITEMS.map((i) => {
        const active = i.href === "/dashboard" ? path === "/dashboard" : path.startsWith(i.href);
        return (
          <li key={i.href}>
            <Link href={i.href} className={active ? "active" : ""} aria-current={active ? "page" : undefined}>
              <Icon name={i.icon} /> {i.label}
              {i.href === "/dashboard/stories" && pendingStories > 0 && <span className="nav-badge" aria-label={`${pendingStories} waiting for review`}>{pendingStories}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
