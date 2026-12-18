// Roda js/worker-java.js dentro de uma worker_thread do Node, imitando o Web Worker do navegador.
import { parentPort } from "node:worker_threads";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

globalThis.self = globalThis;

// O fetch do Node não lê file://: aqui os arquivos de vendor/teavm-javac vêm do disco.
const fetchOriginal = globalThis.fetch;
globalThis.fetch = async (recurso, opcoes) => {
  const url = String(recurso?.url ?? recurso);
  if (!url.startsWith("file:")) return fetchOriginal(recurso, opcoes);
  return new Response(await readFile(fileURLToPath(url)));
};
self.postMessage = (m) => parentPort.postMessage(m);
parentPort.on("message", (m) => self.onmessage?.({ data: m }));

await import("../js/worker-java.js");
