import Link from "next/link";
import { cn } from "@/lib/helpers";
import { headerNav } from "@/data/navigation";
import type { NavItem } from "@/types/common";

export function MainNav({ className, items = headerNav }: { className?: string; items?: NavItem[] }) {
  return (
    <nav className={cn("main-nav", className)} aria-label="Main">
      <ul className="main-nav__list">
        {items.map((item) => (
          <li key={item.href} className="main-nav__item">
            <Link className="main-nav__link" href={item.href}>
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
