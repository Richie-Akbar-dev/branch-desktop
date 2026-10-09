/**
 * Titik masuk PRATINJAU PERAMBAN — bukan bagian dari aplikasi desktop.
 *
 * Memasang backend SQLite tiruan dulu, baru memuat aplikasi React yang asli
 * tanpa diubah apa pun.
 */
import React from "react";
import ReactDOM from "react-dom/client";
import { installMockBackend } from "./mock-backend";

void (async () => {
  await installMockBackend();
  const { default: App } = await import("../src/App");
  await import("../src/styles.css");
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.Fragment>
      <App />
    </React.Fragment>,
  );
})();
