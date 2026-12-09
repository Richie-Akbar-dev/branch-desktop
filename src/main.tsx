import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/newsreader";
import "./styles.css";

// Catatan: StrictMode sengaja dimatikan.
// Di mode pengembangan, StrictMode menjalankan efek dua kali. Untuk aplikasi ini
// itu berarti penyiapan database dan pengambilan data berjalan ganda, dan log
// jadi lebih sulit dibaca saat kamu sedang mencari masalah nyata.
ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.Fragment>
    <App />
  </React.Fragment>,
);
