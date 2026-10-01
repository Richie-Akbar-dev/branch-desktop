/**
 * Bantuan untuk editor rich text.
 *
 * Isi penjelasan disimpan sebagai HTML. Karena HTML itu nanti bisa dibuka di
 * peramban lain (atau dikirim ke perangkat lain saat sinkronisasi), isinya
 * HARUS dibersihkan dulu — jangan pernah simpan HTML mentah dari editor.
 * Tanpa pembersihan, sebuah tautan berisi script bisa ikut tersimpan dan
 * berjalan saat dibuka di tempat lain.
 */

const ALLOWED_TAGS = new Set([
  "P", "BR", "B", "STRONG", "I", "EM", "U", "S", "UL", "OL", "LI", "A", "CODE", "SPAN", "DIV",
]);

const ALLOWED_ATTRS: Record<string, string[]> = {
  A: ["href"],
};

export function sanitizeHtml(input: string): string {
  const doc = new DOMParser().parseFromString(`<div>${input}</div>`, "text/html");
  const root = doc.body.firstElementChild;
  if (!root) return "";

  const walk = (element: Element) => {
    for (const child of [...element.children]) {
      if (!ALLOWED_TAGS.has(child.tagName)) {
        // Tag tidak dikenal: isinya dipertahankan, pembungkusnya dibuang.
        child.replaceWith(...child.childNodes);
        continue;
      }

      const allowed = ALLOWED_ATTRS[child.tagName] ?? [];
      for (const attr of [...child.attributes]) {
        const keep = allowed.includes(attr.name);
        // Href hanya boleh http/https — menutup celah "javascript:".
        const safeHref =
          attr.name === "href" ? /^https?:\/\//i.test(attr.value.trim()) : true;
        if (!keep || !safeHref) child.removeAttribute(attr.name);
      }

      if (child.tagName === "A") {
        child.setAttribute("rel", "noopener noreferrer");
      }

      walk(child);
    }
  };

  walk(root);
  return root.innerHTML.trim();
}

/** Versi teks biasa — dipakai untuk pratinjau di kartu dan hasil pencarian. */
export function toPlainText(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  return (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
}
