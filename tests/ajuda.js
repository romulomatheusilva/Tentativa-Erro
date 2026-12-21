// Ferramentas comuns aos testes: um localStorage de mentira, um fetch que lê os arquivos do projeto
// e um jeito de rodar o worker de JavaScript fora do navegador.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

export const RAIZ = fileURLToPath(new URL("..", import.meta.url));

export function instalarLocalStorage() {
  const dados = new Map();
  globalThis.localStorage = {
    getItem: (k) => (dados.has(k) ? dados.get(k) : null),
    setItem: (k, v) => dados.set(k, String(v)),
    removeItem: (k) => dados.delete(k),
    clear: () => dados.clear(),
  };
  return dados;
}

export function instalarFetch() {
  globalThis.fetch = async (caminho) => {
    try {
      const texto = readFileSync(RAIZ + caminho, "utf8");
      return { ok: true, status: 200, json: async () => JSON.parse(texto) };
    } catch {
      return { ok: false, status: 404 };
    }
  };
}

export function lerDesafios() {
  return JSON.parse(readFileSync(RAIZ + "data/desafios.json", "utf8"));
}

/** Trilhas da aba de treino (data/treino/<modulo>.json, um arquivo por módulo). */
export function lerTreino() {
  const { modulos } = JSON.parse(readFileSync(RAIZ + "data/treino/indice.json", "utf8"));
  return modulos.flatMap((m) => JSON.parse(readFileSync(RAIZ + `data/treino/${m}.json`, "utf8")).trilhas);
}

/** Roda js/worker-js.js num contexto isolado e devolve o que ele responderia para a página. */
export function rodarWorkerJS(codigo, casos, limiteMs = 2000) {
  let resposta;
  const self = { postMessage: (m) => (resposta = m) };
  self.self = self;
  const contexto = vm.createContext(self);
  vm.runInContext(readFileSync(RAIZ + "js/worker-js.js", "utf8"), contexto, { timeout: 2000 });
  contexto.__mensagem = { data: { codigo, casos } };
  try {
    // Mesmo papel do tempo limite da página: um loop infinito não trava os testes.
    vm.runInContext("self.onmessage(__mensagem)", contexto, { timeout: limiteMs });
  } catch (erro) {
    if (erro.code === "ERR_SCRIPT_EXECUTION_TIMEOUT") return { tempoEsgotado: true };
    throw erro;
  }
  return resposta;
}

/** Código que o aluno teria depois de aplicar a 3ª dica (o código fantasma) na linha indicada. */
export function aplicarFantasma(desafio) {
  const linhas = desafio.codigo_inicial.split("\n");
  const i = Math.min(Math.max((desafio.linha_dica || 1) - 1, 0), linhas.length - 1);
  linhas.splice(i, 1, ...desafio.codigo_fantasma.split("\n"));
  return linhas.join("\n");
}
