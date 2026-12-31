"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

interface Props {
  href: string;
  className?: string;
  children: React.ReactNode;
}

/** A link that marks itself as the current page. On addresses with a changing part, the mark arrives once the address is known. */
export function NavLink(props: Props) {
  return (
    <Suspense fallback={<Link {...props} />}>
      <MarkedLink {...props} />
    </Suspense>
  );
}

function MarkedLink({ href, className, children }: Props) {
  const path = usePathname();
  const current = href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`);
  return (
    <Link href={href} className={className} aria-current={current ? "page" : undefined}>
      {children}
    </Link>
  );
}
