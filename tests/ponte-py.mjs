// Roda js/worker-py.js dentro de uma worker_thread do Node, imitando o Web Worker do navegador.
import { parentPort } from "node:worker_threads";

import { fileURLToPath } from "node:url";

globalThis.self = globalThis;

// No Node o Pyodide lê os arquivos do disco e quer um caminho comum, não uma URL file://.
// O worker monta o indexURL com new URL(...).href; aqui esse href vira caminho.
const URLOriginal = globalThis.URL;
globalThis.URL = class extends URLOriginal {
  get href() {
    return this.protocol === "file:" && super.href.includes("/vendor/pyodide/") ? fileURLToPath(super.href) + "/" : super.href;
  }
};
self.postMessage = (m) => parentPort.postMessage(m);
parentPort.on("message", (m) => self.onmessage?.({ data: m }));

await import("../js/worker-py.js");
