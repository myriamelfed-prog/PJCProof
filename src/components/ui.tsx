import type { ReactNode, SVGProps } from "react";

/* ------------------------------- icônes ------------------------------ */

type IP = SVGProps<SVGSVGElement> & { className?: string };

function S({ className = "w-4 h-4", children, ...rest }: IP & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IcScale = (p: IP) => (
  <S {...p}>
    <path d="M12 3v18M8 21h8M12 6l-6 2 6-2 6 2" />
    <path d="M6 8 3.5 13.5a3 3 0 0 0 5 0L6 8ZM18 8l-2.5 5.5a3 3 0 0 0 5 0L18 8Z" />
  </S>
);
export const IcShield = (p: IP) => (
  <S {...p}>
    <path d="M12 3 5 6v5c0 4.4 3 8.4 7 10 4-1.6 7-5.6 7-10V6l-7-3Z" />
    <path d="m9.2 11.8 2 2 3.8-4" />
  </S>
);
export const IcClock = (p: IP) => (
  <S {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </S>
);
export const IcSearch = (p: IP) => (
  <S {...p}>
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="m20 20-4.8-4.8" />
  </S>
);
export const IcSms = (p: IP) => (
  <S {...p}>
    <path d="M20 4H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h3v4l5-4h8a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1Z" />
    <path d="M7.5 9.5h9M7.5 12.5h5.5" />
  </S>
);
export const IcMail = (p: IP) => (
  <S {...p}>
    <rect x="3" y="5" width="18" height="14" rx="1.5" />
    <path d="m3.5 7 8.5 6 8.5-6" />
  </S>
);
export const IcPen = (p: IP) => (
  <S {...p}>
    <path d="m14.5 5 4.5 4.5L8.5 20H4v-4.5L14.5 5Z" />
    <path d="m12.5 7 4.5 4.5" />
  </S>
);
export const IcCheck = (p: IP) => (
  <S {...p}>
    <path d="m4.5 12.5 5 5 10-11" />
  </S>
);
export const IcAlert = (p: IP) => (
  <S {...p}>
    <path d="M12 3.5 2.5 20h19L12 3.5Z" />
    <path d="M12 10v4.5M12 17.5v.2" />
  </S>
);
export const IcDownload = (p: IP) => (
  <S {...p}>
    <path d="M12 4v11M7.5 11 12 15.5 16.5 11M4.5 19.5h15" />
  </S>
);
export const IcPrinter = (p: IP) => (
  <S {...p}>
    <path d="M7 8V3.5h10V8M7 17H4.5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h15a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H17" />
    <path d="M7 14.5h10v6H7v-6Z" />
  </S>
);
export const IcFile = (p: IP) => (
  <S {...p}>
    <path d="M13.5 3H6.5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V8L13.5 3Z" />
    <path d="M13.5 3v5h5M9 13h6M9 16.5h6" />
  </S>
);
export const IcUser = (p: IP) => (
  <S {...p}>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M4.5 20.5c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5" />
  </S>
);
export const IcX = (p: IP) => (
  <S {...p}>
    <path d="m6 6 12 12M18 6 6 18" />
  </S>
);
export const IcLock = (p: IP) => (
  <S {...p}>
    <rect x="5" y="10.5" width="14" height="9.5" rx="1.5" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2" />
  </S>
);
export const IcSend = (p: IP) => (
  <S {...p}>
    <path d="M21 3 10.5 13.5M21 3l-7 18-3.5-7.5L3 10l18-7Z" />
  </S>
);
export const IcBuilding = (p: IP) => (
  <S {...p}>
    <path d="M4 20.5h16M5.5 20.5V5a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v15.5M9 8h1.5M13.5 8H15M9 11.5h1.5M13.5 11.5H15M10 20.5v-4h4v4" />
  </S>
);
export const IcCalendar = (p: IP) => (
  <S {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="1.5" />
    <path d="M3.5 9.5h17M8 3v4M16 3v4M7.5 13h2M11 13h2M14.5 13h2M7.5 16.5h2M11 16.5h2" />
  </S>
);
export const IcEye = (p: IP) => (
  <S {...p}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="3" />
  </S>
);
export const IcChev = (p: IP) => (
  <S {...p}>
    <path d="m9 5 7 7-7 7" />
  </S>
);
export const IcStamp = (p: IP) => (
  <S {...p}>
    <path d="M12 3a2.5 2.5 0 0 0-2.5 2.5c0 1.7 1 2.6 1 4.5 0 1-.8 1.5-2 2H5a1.5 1.5 0 0 0-1.5 1.5V16h17v-2.5A1.5 1.5 0 0 0 19 12h-3.5c-1.2-.5-2-1-2-2 0-1.9 1-2.8 1-4.5A2.5 2.5 0 0 0 12 3Z" />
    <path d="M4.5 20.5h15" />
  </S>
);

/* ------------------------------- badges ------------------------------ */

export type Tone = "ok" | "warn" | "danger" | "royal" | "ink" | "crimson";

const TONES: Record<Tone, string> = {
  ok: "bg-ok/10 text-ok border-ok/40",
  warn: "bg-warn/10 text-warn border-warn/40",
  danger: "bg-danger/10 text-danger border-danger/40",
  royal: "bg-royal/10 text-royal border-royal/40",
  ink: "bg-ink/5 text-ink/80 border-ink/20",
  crimson: "bg-crimson/10 text-crimson border-crimson/40",
};

export function Chip({
  tone = "ink",
  className = "",
  children,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-[3px] border text-[10.5px] font-mono font-semibold uppercase tracking-[0.08em] leading-none whitespace-nowrap ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Dot({ tone }: { tone: Tone }) {
  const c: Record<Tone, string> = {
    ok: "bg-ok",
    warn: "bg-warn",
    danger: "bg-danger",
    royal: "bg-royal",
    ink: "bg-ink/60",
    crimson: "bg-crimson",
  };
  return <span className={`inline-block w-1.5 h-1.5 rounded-full ${c[tone]}`} />;
}
