import { useWorkspace } from "@/state/workspace";

/** Pesan singkat di bagian bawah layar. Isinya diatur oleh `say()` di workspace. */
export function Toast() {
  const { toast } = useWorkspace();
  if (!toast) return null;
  return <div className="toast on">{toast}</div>;
}
