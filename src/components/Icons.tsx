/**
 * Ikon dasbor: folder dan berkas.
 *
 * Bentuk solid, bukan garis — supaya terasa seperti pengelola berkas, sesuai
 * yang sudah kamu setujui di prototipe. Warnanya diwarisi dari `color` induknya.
 */
export function FolderIcon() {
  return (
    <svg viewBox="0 0 48 40" fill="currentColor" aria-hidden="true">
      <path
        d="M0 6a4 4 0 014-4h12.6c1.1 0 2.1.4 2.9 1.2L21.6 5H44a4 4 0 014 4v27a4 4 0 01-4 4H4a4 4 0 01-4-4z"
        opacity=".92"
      />
      <path d="M0 12h48v3H0z" opacity=".22" />
    </svg>
  );
}

export function FileIcon() {
  return (
    <svg viewBox="0 0 40 48" fill="currentColor" aria-hidden="true">
      <path d="M3 5a4 4 0 014-4h15.2L37 15.8V43a4 4 0 01-4 4H7a4 4 0 01-4-4z" opacity=".92" />
      <path d="M22 1l15 15h-11a4 4 0 01-4-4z" opacity=".45" />
      <path d="M10 25h18v2.6H10zm0 6h18v2.6H10zm0 6h12v2.6H10z" opacity=".32" />
    </svg>
  );
}

/* ── Ikon garis (stroke) untuk antarmuka. Warnanya diwarisi dari `color`. ── */
const stroke = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function IconGrid() {
  return (
    <svg {...stroke}>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6" />
    </svg>
  );
}

export function IconStar() {
  return (
    <svg {...stroke}>
      <path d="M12 4.2l2.3 4.7 5.1.7-3.7 3.6.9 5.1L12 16l-4.6 2.3.9-5.1-3.7-3.6 5.1-.7z" />
    </svg>
  );
}

export function IconSliders() {
  return (
    <svg {...stroke}>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </svg>
  );
}

export function IconSearch() {
  return (
    <svg {...stroke}>
      <circle cx="11" cy="11" r="6" />
      <path d="M20 20l-4.2-4.2" />
    </svg>
  );
}

export function IconPlus() {
  return (
    <svg {...stroke}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function IconArrow() {
  return (
    <svg {...stroke}>
      <path d="M7 17L17 7M9 7h8v8" />
    </svg>
  );
}

export function IconMore() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="5.5" cy="12" r="1.8" />
      <circle cx="12" cy="12" r="1.8" />
      <circle cx="18.5" cy="12" r="1.8" />
    </svg>
  );
}

export function IconLink() {
  return (
    <svg {...stroke}>
      <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />
    </svg>
  );
}

export function IconBackspace() {
  return (
    <svg {...stroke}>
      <path d="M9.5 6H20v12H9.5L4 12z" />
      <path d="M12.5 9.5l4 5M16.5 9.5l-4 5" />
    </svg>
  );
}

export function IconBold() {
  return (
    <svg {...stroke}>
      <path d="M7 5h6.2a3.3 3.3 0 010 6.6H7zM7 11.6h7a3.4 3.4 0 010 6.8H7z" />
    </svg>
  );
}

export function IconItalic() {
  return (
    <svg {...stroke}>
      <path d="M14 4h6M4 20h6M14.5 4l-5 16" />
    </svg>
  );
}

export function IconList() {
  return (
    <svg {...stroke}>
      <path d="M9 7h11M9 12h11M9 17h11" />
      <circle cx="4.5" cy="7" r="1" fill="currentColor" />
      <circle cx="4.5" cy="12" r="1" fill="currentColor" />
      <circle cx="4.5" cy="17" r="1" fill="currentColor" />
    </svg>
  );
}

export function IconListOrdered() {
  return (
    <svg {...stroke}>
      <path d="M10 7h10M10 12h10M10 17h10" />
      <path d="M4 6l1.5-1V10M3.5 15.5a1.6 1.6 0 113 .9L4 19h3" />
    </svg>
  );
}
