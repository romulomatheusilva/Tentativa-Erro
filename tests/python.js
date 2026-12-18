// Liga o Python (Pyodide) uma vez e roda códigos nele, com tempo limite, como a página faz.
import { Worker } from "node:worker_threads";

export function criarPython() {
  let worker = null;
  let pronto = null;

  function ligar() {
    worker = new Worker(new URL("./ponte-py.mjs", import.meta.url));
    pronto = new Promise((resolver, rejeitar) => {
      const aoCarregar = (m) => {
        if (m.pronto) {
          worker.off("message", aoCarregar);
          resolver();
        } else if (m.falhaAoCarregar) rejeitar(new Error(m.falhaAoCarregar));
      };
      worker.on("message", aoCarregar);
      worker.on("error", rejeitar);
    });
    return pronto;
  }

  async function rodar(codigo, casos, limiteMs = 5000) {
    if (!worker) await ligar();
    await pronto;
    return new Promise((resolver) => {
      const relogio = setTimeout(() => {
        // Loop infinito: encerra e liga de novo no próximo uso, igual à página.
        worker.terminate();
        worker = null;
        resolver({ tempoEsgotado: true });
      }, limiteMs);
      worker.once("message", (m) => {
        clearTimeout(relogio);
        resolver(m);
      });
      worker.postMessage({ codigo, casos });
    });
  }

  return { rodar, encerrar: () => worker?.terminate() };
}
