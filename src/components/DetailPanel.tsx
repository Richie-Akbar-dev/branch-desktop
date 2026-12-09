import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  IconBackspace,
  IconBold,
  IconItalic,
  IconLink,
  IconList,
  IconListOrdered,
} from "@/components/Icons";
import { childrenOf } from "@/data/layout";
import { PALETTE } from "@/data/repo";
import { sanitizeHtml } from "@/lib/richText";
import { useI18n } from "@/i18n";
import { useWorkspace } from "@/state/workspace";

/**
 * Panel penjelasan di sebelah kanan.
 *
 * Isi penjelasan disimpan sebagai HTML, tapi selalu dibersihkan dulu
 * (`sanitizeHtml`) sebelum masuk ke database. Editor ini sengaja tidak menulis
 * ulang DOM saat menyimpan — kalau ditulis ulang, posisi kursor akan melompat
 * setiap kali pengguna berhenti mengetik sejenak.
 */
export function DetailPanel() {
  const ws = useWorkspace();
  const { t, tf } = useI18n();
  const node = ws.activeNode;

  const [title, setTitle] = useState("");
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const savedRange = useRef<Range | null>(null);
  const titleTimer = useRef<number | null>(null);
  const bodyTimer = useRef<number | null>(null);
  const pendingTitle = useRef<{ id: string; value: string } | null>(null);

  /* Ganti cabang: judul dan isi penjelasan ikut berganti. */
  useEffect(() => {
    if (node) {
      setTitle(node.title);
      if (bodyRef.current) bodyRef.current.innerHTML = node.body ?? "";
    }

    return () => {
      // Simpan perubahan yang tertunda sebelum pindah ke cabang lain
      if (titleTimer.current) {
        window.clearTimeout(titleTimer.current);
        titleTimer.current = null;
        if (pendingTitle.current) {
          ws.updateNode(pendingTitle.current.id, { title: pendingTitle.current.value });
          pendingTitle.current = null;
        }
      }
      if (bodyTimer.current) {
        window.clearTimeout(bodyTimer.current);
        bodyTimer.current = null;
        if (node && bodyRef.current) {
          ws.updateNode(node.id, { body: sanitizeHtml(bodyRef.current.innerHTML) });
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node?.id]);

  useLayoutEffect(() => {
    return () => {
      if (titleTimer.current) window.clearTimeout(titleTimer.current);
      if (bodyTimer.current) window.clearTimeout(bodyTimer.current);
    };
  }, []);

  if (!node) {
    return (
      <div className="detail">
        <p className="empty" style={{ margin: "auto", textAlign: "center" }}>
          {t("detail.pick")}
        </p>
      </div>
    );
  }

  const parent = ws.activeNodes.find((item) => item.id === node.parentId) ?? null;
  const kids = childrenOf(ws.activeNodes, node.id).length;
  const tags = ws.tagsOf(node.id);

  /* ── Judul ─────────────────────────────────────────────────────────────── */
  const onTitle = (value: string) => {
    setTitle(value);
    if (titleTimer.current) window.clearTimeout(titleTimer.current);
    pendingTitle.current = { id: node.id, value };
    titleTimer.current = window.setTimeout(() => {
      if (pendingTitle.current) {
        ws.updateNode(pendingTitle.current.id, { title: pendingTitle.current.value });
        pendingTitle.current = null;
      }
    }, 350);
  };

  /* ── Penjelasan ────────────────────────────────────────────────────────── */
  const saveBody = () => {
    const html = sanitizeHtml(bodyRef.current?.innerHTML ?? "");
    ws.updateNode(node.id, { body: html });
  };

  const onBodyInput = () => {
    if (bodyTimer.current) window.clearTimeout(bodyTimer.current);
    bodyTimer.current = window.setTimeout(saveBody, 600);
  };

  /**
   * Perintah pemformatan.
   *
   * `document.execCommand` memang ditandai usang, tetapi sampai sekarang masih
   * satu-satunya cara memformat teks di dalam `contenteditable` tanpa menulis
   * mesin penyuntingan sendiri — dan inilah yang dipakai prototipe.
   */
  const run = (command: string, value?: string) => {
    bodyRef.current?.focus();
    document.execCommand(command, false, value);
    saveBody();
  };

  const addLink = () => {
    const selection = window.getSelection();
    savedRange.current = selection && selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null;

    ws.askPrompt(t("dialog.linkTitle"), "https://", (url) => {
      const clean = url.trim();
      if (!/^https?:\/\//i.test(clean)) {
        ws.say(t("dialog.linkBad"));
        return;
      }
      // Kursor dipulihkan dulu — dialog tadi mengambil fokus, dan tanpa ini
      // tautannya akan tersisip di tempat yang salah.
      const range = savedRange.current;
      if (range) {
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      run("createLink", clean);
    });
  };

  return (
    <div className="detail">
      <div className="field">
        <label>{t("detail.coreIdea")}</label>
        <input
          className="node-title"
          value={title}
          placeholder={t("node.untitled")}
          aria-label={t("detail.coreIdea")}
          onChange={(event) => onTitle(event.target.value)}
        />
      </div>

      <div className="field">
        <label>{t("detail.explanation")}</label>
        <div className="rt-toolbar">
          <button data-cmd="bold" title={t("rt.bold")} aria-label={t("rt.bold")} onClick={() => run("bold")}>
            <IconBold />
          </button>
          <button data-cmd="italic" title={t("rt.italic")} aria-label={t("rt.italic")} onClick={() => run("italic")}>
            <IconItalic />
          </button>
          <span className="sp" />
          <button
            data-cmd="insertUnorderedList"
            title={t("rt.ul")}
            onClick={() => run("insertUnorderedList")}
          >
            <IconList />
          </button>
          <button
            data-cmd="insertOrderedList"
            title={t("rt.ol")}
            onClick={() => run("insertOrderedList")}
          >
            <IconListOrdered />
          </button>
          <span className="sp" />
          <button data-cmd="link" title={t("rt.link")} onClick={addLink}>
            <IconLink />
          </button>
          <button data-cmd="removeFormat" title={t("rt.clear")} onClick={() => run("removeFormat")}>
            <IconBackspace />
          </button>
        </div>
        <div
          className="rt-body"
          ref={bodyRef}
          contentEditable
          suppressContentEditableWarning
          data-ph={t("detail.placeholder")}
          onInput={onBodyInput}
          onBlur={saveBody}
        />
      </div>

      <div className="row-line">
        <label>{t("detail.color")}</label>
        <div className="swatches">
          {PALETTE.map((color) => (
            <button
              key={color}
              className={"sw" + (color === node.color ? " on" : "")}
              style={{ background: color }}
              title={color}
              onClick={() => ws.updateNode(node.id, { color })}
            />
          ))}
        </div>
      </div>

      <div className="field">
        <label>{t("detail.tags")}</label>
        <div className="tags">
          {tags.map((tag) => (
            <span key={tag} className="tag">
              {tag}
              <button
                className="tag-x"
                title={t("detail.removeTag")}
                onClick={() => ws.setNodeTags(node.id, tags.filter((item) => item !== tag))}
              >
                ✕
              </button>
            </span>
          ))}
          <TagInput
            key={node.id}
            tags={tags}
            onAdd={(next) => ws.setNodeTags(node.id, next)}
          />
        </div>
      </div>

      <div className="row-line">
        <label>{t("detail.parent")}</label>
        <span className="muted">{parent ? parent.title || t("node.untitled") : `— ${t("detail.root")} —`}</span>
        {kids > 0 && (
          <span className="muted" style={{ marginLeft: "auto" }}>
            {tf("node.count", { n: kids })}
          </span>
        )}
      </div>

      <div className="foot-line">
        <span className="muted">{t("settings.offline")}</span>
        <button
          className="danger"
          // Tanpa dialog konfirmasi (keputusan: pilihan 1). Penghapusan bisa
          // dibatalkan dengan Ctrl+Z di kanvas.
          onClick={() => ws.deleteNode(node.id)}
        >
          {t("detail.delete")}
        </button>
      </div>
    </div>
  );
}

/**
 * Input "+ tag". Enter menambah tag; duplikat (tanpa memandang huruf besar-kecil)
 * diabaikan. Spasi di ujung dipangkas, dan repo.setNodeTags juga memangkasnya.
 */
function TagInput({ tags, onAdd }: { tags: string[]; onAdd: (next: string[]) => void }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState("");

  const add = () => {
    const name = draft.trim();
    setDraft("");
    if (!name) return;
    if (tags.some((tag) => tag.toLowerCase() === name.toLowerCase())) return;
    onAdd([...tags, name]);
  };

  return (
    <input
      className="tag-input"
      value={draft}
      placeholder={t("detail.addTag")}
      aria-label={t("detail.addTag")}
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          add();
        }
      }}
    />
  );
}

