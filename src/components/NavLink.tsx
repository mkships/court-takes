"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

interface Props {
  href: string;
  /** Other addresses that belong to this link. */
  also?: string[];
  className?: string;
  children: React.ReactNode;
}

/** A link that marks itself as the current page. On addresses with a changing part, the mark arrives once the address is known. */
export function NavLink({ also, ...link }: Props) {
  return (
    <Suspense fallback={<Link {...link} />}>
      <MarkedLink also={also} {...link} />
    </Suspense>
  );
}

function MarkedLink({ also = [], ...link }: Props) {
  const path = usePathname();
  const inside = (href: string) => path === href || (href !== "/" && path.startsWith(`${href}/`));
  return <Link {...link} aria-current={path === link.href ? "page" : [link.href, ...also].some(inside) ? "true" : undefined} />;
}
