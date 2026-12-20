"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function PublicTypographyScope({
  children,
  footer,
}: {
  children: ReactNode;
  footer: ReactNode;
}) {
  const pathname = usePathname();
  const isAdminArea =
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/portal" ||
    pathname.startsWith("/portal/") ||
    pathname === "/confidential" ||
    pathname.startsWith("/confidential/") ||
    pathname.split("/").includes("admin");

  return (
    <div className={isAdminArea ? undefined : "public-mobile-type-scale"}>
      {children}
      {!isAdminArea && footer}
    </div>
  );
}
