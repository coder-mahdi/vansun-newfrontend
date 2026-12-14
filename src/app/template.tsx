import type { ReactNode } from "react";

/** Re-mounts on every navigation → soft page-enter fade (same feel as the shop). */
export default function RootTemplate({ children }: { children: ReactNode }) {
  return <div className="vs-page-enter">{children}</div>;
}
