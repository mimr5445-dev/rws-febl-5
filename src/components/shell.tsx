import Link from "next/link";
import type { ReactNode } from "react";

type NavChapter = { slug: string; title: string; kicker: string };

const links = [
  { href: "/", label: "البداية" },
  { href: "/read", label: "الأبواب" },
  { href: "/brief", label: "التكليف" },
  { href: "/ledger", label: "السجل" },
  { href: "/map", label: "البيوت" },
  { href: "/search", label: "بحث" },
];

export function Shell({
  children,
  version,
  chapters,
}: {
  children: ReactNode;
  version: string;
  chapters: NavChapter[];
}) {
  return (
    <div className="room">
      <header className="topbar">
        <Link href="/" className="brand">
          <img src="/images/emblem.png" alt="" className="emblem" />
          <span>
            <strong className="latin">RAKAN WS</strong>
            <small>غرفة الدستور</small>
          </span>
        </Link>
        <nav className="nav-scroll" aria-label="التنقل">
          {links.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
      </header>
      <div className="room-body">{children}</div>
      <footer className="footer">
        <p>
          <span className="latin">Rakan WS</span> · غرفة الدستور ليست المحرك · الإصدار {version}
        </p>
        <p className="footer-chapters">
          {chapters.length} فصول محفوظة في PostgreSQL. أي وكيل يدخل المستودع يقرأ{" "}
          <span className="latin">AGENTS.md</span> قبل الكود.
        </p>
      </footer>
    </div>
  );
}
