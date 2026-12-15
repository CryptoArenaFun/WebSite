import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Reuse the exact compiled home assets. Only /theme2/ loads the tap module and styles.
const tapEntry = "src/theme2/tap.ts";
const tapPreview: Plugin = {
  name: "home-tap-preview",
  enforce: "post",
  transformIndexHtml(html, ctx) {
    if (ctx.server && /^\/theme2\/?$/.test(ctx.originalUrl?.split("?")[0] ?? "")) {
      return html.replace("</head>", `<script type="module" src="/${tapEntry}"></script></head>`);
    }
  },
  generateBundle(_, bundle) {
    // Retain the former preview and its original shared assets at /test2/legacy/.
    const previous = bundle["test2/index.html"];
    if (previous?.type !== "asset") this.error("Missing legacy test2 preview");
    this.emitFile({ type: "asset", fileName: "test2/legacy/index.html", source: previous.source });
    const old = bundle["test3/index.html"];
    if (old?.type !== "asset") this.error("Missing legacy test3 preview");
    this.emitFile({ type: "asset", fileName: "test3/legacy/index.html", source: old.source });
    const home = bundle["index.html"];
    const tap = Object.values(bundle).find(item => item.type === "chunk" && item.isEntry && item.name === "theme2");
    if (home?.type !== "asset" || typeof home.source !== "string" || tap?.type !== "chunk") {
      this.error("Missing home or tap entry for /theme2/");
    }
    const styles = [...(tap.viteMetadata?.importedCss ?? [])];
    if (!styles.length) this.error("Missing tap styles for /theme2/");
    const extra = [
      '<meta name="robots" content="noindex">',
      ...styles.map(file => `<link rel="stylesheet" href="/${file}">`),
      `<script type="module" src="/${tap.fileName}"></script>`,
    ].join("\n");
    this.emitFile({
      type: "asset",
      fileName: "theme2/index.html",
      source: home.source.replace("</head>", extra + "\n</head>"),
    });
  },
};

export default defineConfig({
  plugins: [react(), tapPreview],
  define: { __FAST_PREVIEW__: 'false', __TAP_PREVIEW__: 'false' },
  build: { rollupOptions: { input: { home: "index.html", test2: "test2/index.html", test3: "test3/index.html", test4: "test4/index.html", test5: "test5/index.html", theme2: tapEntry } } },
});
