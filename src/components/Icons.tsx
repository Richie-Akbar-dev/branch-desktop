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
