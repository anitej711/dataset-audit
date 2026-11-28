// Small, simplified national flags drawn inline (emoji flags don't render on Windows). Decorative: the country's
// name is always written next to them.
import type { ReactNode } from "react";

const H = (a: string, b: string, c: string) => (
  <>
    <rect width="30" height="6.67" fill={a} />
    <rect y="6.67" width="30" height="6.67" fill={b} />
    <rect y="13.33" width="30" height="6.67" fill={c} />
  </>
);
const V = (a: string, b: string, c: string) => (
  <>
    <rect width="10" height="20" fill={a} />
    <rect x="10" width="10" height="20" fill={b} />
    <rect x="20" width="10" height="20" fill={c} />
  </>
);

const FLAGS: Record<string, ReactNode> = {
  England: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <rect x="12.5" width="5" height="20" fill="#ce1124" />
      <rect y="7.5" width="30" height="5" fill="#ce1124" />
    </>
  ),
  Scotland: (
    <>
      <rect width="30" height="20" fill="#005eb8" />
      <path d="M0 0 30 20M30 0 0 20" stroke="#fff" strokeWidth="3.6" />
    </>
  ),
  Germany: H("#000", "#dd0000", "#ffce00"),
  Spain: (
    <>
      <rect width="30" height="20" fill="#aa151b" />
      <rect y="5" width="30" height="10" fill="#f1bf00" />
    </>
  ),
  Italy: V("#009246", "#fff", "#ce2b37"),
  France: V("#0055a4", "#fff", "#ef4135"),
  Netherlands: H("#ae1c28", "#fff", "#21468b"),
  Portugal: (
    <>
      <rect width="30" height="20" fill="#da291c" />
      <rect width="12" height="20" fill="#046a38" />
      <circle cx="12" cy="10" r="4.6" fill="none" stroke="#ffe000" strokeWidth="1.5" />
      <rect x="10.4" y="7.9" width="3.2" height="4" rx="0.8" fill="#fff" stroke="#da291c" strokeWidth="0.8" />
    </>
  ),
};

export function Flag({ country, className }: { country: string; className?: string }) {
  const art = FLAGS[country];
  if (!art) return null;
  return (
    <svg className={["flag", className].filter(Boolean).join(" ")} viewBox="0 0 30 20" aria-hidden="true" focusable="false">
      {art}
    </svg>
  );
}
