// Liga o compilador de Java (teavm-javac) uma vez e roda códigos nele, com tempo limite, como a página faz.
import { Worker } from "node:worker_threads";

export function criarJava() {
  let worker = null;
  let pronto = null;

  function ligar() {
    worker = new Worker(new URL("./ponte-java.mjs", import.meta.url));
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

  // O tempo limite só começa quando o código compila, igual à página
  async function rodar(codigo, casos, limiteMs = 5000) {
    if (!worker) await ligar();
    await pronto;
    return new Promise((resolver) => {
      let relogio = setTimeout(encerrar, 60000);
      function encerrar() {
        worker.off("message", ouvir);
        worker.terminate();
        worker = null;
        resolver({ tempoEsgotado: true });
      }
      function ouvir(m) {
        if (m.rodando) {
          clearTimeout(relogio);
          relogio = setTimeout(encerrar, limiteMs);
          return;
        }
        if (m.progresso !== undefined) return;
        clearTimeout(relogio);
        worker.off("message", ouvir);
        resolver(m);
      }
      worker.on("message", ouvir);
      worker.postMessage({ codigo, casos });
    });
  }

  return { rodar, encerrar: () => worker?.terminate() };
}
