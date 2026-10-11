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

/** Href hanya boleh http/https — menutup celah "javascript:". */
function isSafeHref(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

/**
 * Membersihkan satu daftar node secara rekursif.
 *
 * Tag yang tidak dikenal dibuang pembungkusnya, tetapi isinya TETAP diproses
 * dengan aturan yang sama. Sebelumnya isi tag tak dikenal dipindahkan ke luar
 * tanpa diperiksa, sehingga `<section><a href="javascript:...">` lolos.
 */
function cleanNodes(nodes: ChildNode[], out: Node[]): void {
  for (const node of nodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      out.push(node.cloneNode(false));
      continue;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) continue;

    const element = node as Element;
    if (!ALLOWED_TAGS.has(element.tagName)) {
      // Pembungkus dibuang, isinya diperiksa seperti biasa.
      cleanNodes([...element.childNodes], out);
      continue;
    }

    const allowed = ALLOWED_ATTRS[element.tagName] ?? [];
    const copy = element.ownerDocument.createElement(element.tagName.toLowerCase());
    for (const attr of [...element.attributes]) {
      if (!allowed.includes(attr.name)) continue;
      if (attr.name === "href" && !isSafeHref(attr.value)) continue;
      copy.setAttribute(attr.name, attr.value);
    }
    if (element.tagName === "A" && copy.hasAttribute("href")) {
      copy.setAttribute("rel", "noopener noreferrer");
    }

    const inner: Node[] = [];
    cleanNodes([...element.childNodes], inner);
    copy.append(...inner);
    out.push(copy);
  }
}

export function sanitizeHtml(input: string): string {
  const doc = new DOMParser().parseFromString(`<div>${input}</div>`, "text/html");
  const root = doc.body.firstElementChild;
  if (!root) return "";

  const cleaned: Node[] = [];
  cleanNodes([...root.childNodes], cleaned);

  const container = doc.createElement("div");
  container.append(...cleaned);
  return container.innerHTML.trim();
}

/** Versi teks biasa — dipakai untuk pratinjau di kartu dan hasil pencarian. */
export function toPlainText(html: string): string {
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  return (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
}
