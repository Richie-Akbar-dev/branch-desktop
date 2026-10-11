// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { sanitizeHtml, toPlainText } from "./richText";

describe("sanitizeHtml", () => {
  it("membuang href javascript: pada tautan langsung", () => {
    const out = sanitizeHtml('<a href="javascript:alert(1)">x</a>');
    expect(out).not.toContain("javascript:");
    expect(out).not.toContain("href");
  });

  it("tetap memeriksa isi tag yang tidak dikenal (celah yang sudah diperbaiki)", () => {
    const out = sanitizeHtml('<section><a href="javascript:alert(1)">x</a></section>');
    expect(out).not.toContain("javascript:");
    expect(out).toContain("x");
  });

  it("memeriksa tautan yang bersarang di dalam beberapa tag tak dikenal", () => {
    const out = sanitizeHtml(
      '<div><span><foo><a href="JaVaScRiPt:alert(1)">n</a></foo></span></div>',
    );
    expect(out.toLowerCase()).not.toContain("javascript:");
  });

  it("membuang atribut event seperti onclick dan onerror", () => {
    const out = sanitizeHtml('<img src=x onerror="alert(1)"><b onclick="x()">tebal</b>');
    expect(out).not.toContain("onerror");
    expect(out).not.toContain("onclick");
    expect(out).toContain("<b>tebal</b>");
  });

  it("menghapus elemen script dan menyisakan teksnya saja", () => {
    const out = sanitizeHtml("<script>alert(2)</script><i>ok</i>");
    expect(out).not.toContain("<script");
    expect(out).toContain("<i>ok</i>");
  });

  it("mempertahankan tautan https dan menambahkan rel aman", () => {
    const out = sanitizeHtml('<a href="https://example.com" onclick="x()">ok</a>');
    expect(out).toContain('href="https://example.com"');
    expect(out).toContain('rel="noopener noreferrer"');
    expect(out).not.toContain("onclick");
  });

  it("mempertahankan format teks biasa", () => {
    const out = sanitizeHtml("<p>Halo <i>dunia</i></p>");
    expect(out).toBe("<p>Halo <i>dunia</i></p>");
  });

  it("mengembalikan string kosong untuk input kosong", () => {
    expect(sanitizeHtml("")).toBe("");
  });
});

describe("toPlainText", () => {
  it("membuang tag dan merapikan spasi", () => {
    expect(toPlainText("<p>Halo   <b>dunia</b></p>\n")).toBe("Halo dunia");
  });
});
