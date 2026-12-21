// Os dois executores da Fase 1. Tudo roda no navegador do aluno.

export const LIMITE_JS_MS = 2000;
export const MENSAGEM_TEMPO = "Seu código demorou demais. Tem um loop que nunca termina?";

/** O que cada teste leva para o worker: a verificação, o esperado, o modo de comparar e as entradas digitadas. */
const paraOWorker = (c) => ({ entrada_ou_verificacao: c.entrada_ou_verificacao, esperado: c.esperado, comparar: c.comparar, entradas: c.entradas });

/**
 * JavaScript: roda num Web Worker com tempo limite.
 * Passou do limite, o worker é encerrado e a aba continua respondendo.
 */
export function executarJS(codigo, casos, limiteMs = LIMITE_JS_MS) {
  return new Promise((resolver) => {
    const worker = new Worker("js/worker-js.js");
    const relogio = setTimeout(() => {
      worker.terminate();
      resolver({ tempoEsgotado: true, erroGeral: MENSAGEM_TEMPO, logs: [] });
    }, limiteMs);

    worker.onmessage = (evento) => {
      clearTimeout(relogio);
      worker.terminate();
      resolver(evento.data);
    };
    worker.onerror = (evento) => {
      evento.preventDefault();
      clearTimeout(relogio);
      worker.terminate();
      resolver({ erroGeral: `Não consegui rodar o código: ${evento.message}`, logs: [] });
    };

    worker.postMessage({
      codigo,
      casos: casos.map(paraOWorker),
    });
  });
}

/**
 * Monta o documento que vai para o iframe isolado.
 * O iframe já tem sandbox sem allow-scripts (nenhum <script> do aluno roda). A política de conteúdo
 * abaixo também impede que o HTML ou o CSS do aluno busquem qualquer coisa na internet
 * (imagens, fontes, folhas de estilo externas): só estilo embutido e imagens em data:.
 */
export function montarDocumento({ html = "", css = "" }) {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:">
<style>body{font-family:system-ui,sans-serif;margin:16px}</style>
<style>${css}</style>
</head><body>${html}</body></html>`;
}

/**
 * HTML/CSS: renderiza num iframe com sandbox (sem scripts) e confere o resultado
 * com querySelector e getComputedStyle.
 */
export function executarWeb(iframe, conteudo, casos) {
  return new Promise((resolver) => {
    iframe.addEventListener(
      "load",
      () => {
        const doc = iframe.contentDocument;
        resolver({ resultados: casos.map((caso) => verificar(doc, caso)) });
      },
      { once: true }
    );
    iframe.srcdoc = montarDocumento(conteudo);
  });
}

// Mesmo critério dos workers: sem acento, maiúsculas, pontuação e espaços extras.
function normalizarTexto(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function rgbParaHex(valor) {
  const m = String(valor).match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/);
  if (!m) return null;
  if (m[4] !== undefined && Number(m[4]) === 0) return "transparente";
  return "#" + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("").toUpperCase();
}

function mostrarCor(valor) {
  const hex = rgbParaHex(valor);
  return hex ? `${valor} (${hex})` : valor;
}

export function verificar(doc, caso) {
  const v = caso.entrada_ou_verificacao;
  let elementos;
  try {
    elementos = doc.querySelectorAll(v.seletor);
  } catch {
    return { passou: false, obtido: "seletor inválido no desafio" };
  }
  const el = elementos[0];
  const naoAchou = { passou: false, obtido: `nenhum elemento "${v.seletor}"`, semElemento: true };

  switch (v.verificar) {
    case "existe":
      return { passou: Boolean(el), obtido: el ? "encontrado" : naoAchou.obtido };


    case "contagem":
      return { passou: elementos.length === caso.esperado, obtido: String(elementos.length) };

    case "texto": {
      if (!el) return naoAchou;
      const visto = el.textContent.replace(/\s+/g, " ").trim();
      return { passou: normalizarTexto(visto) === normalizarTexto(caso.esperado), obtido: JSON.stringify(visto) };
    }

    case "texto_preenchido": {
      // O objetivo é a tag, não o texto: qualquer texto serve, só não pode ficar vazio
      if (!el) return naoAchou;
      const vazios = [...elementos].filter((e) => e.textContent.trim() === "").length;
      return {
        passou: vazios === 0,
        obtido: vazios === 0 ? JSON.stringify(el.textContent.replace(/\s+/g, " ").trim()) : elementos.length > 1 ? `${vazios} vazio(s)` : "vazio",
      };
    }

    case "atributo": {
      if (!el) return naoAchou;
      const valor = el.getAttribute(v.atributo);
      return {
        passou: valor !== null && valor.trim() === String(caso.esperado),
        obtido: valor === null ? `sem o atributo ${v.atributo}` : JSON.stringify(valor),
      };
    }

    case "atributo_preenchido": {
      if (!el) return naoAchou;
      const valor = el.getAttribute(v.atributo);
      return {
        passou: valor !== null && valor.trim().length > 0,
        obtido: valor === null ? `sem o atributo ${v.atributo}` : JSON.stringify(valor),
      };
    }

    case "estilo": {
      if (!el) return naoAchou;
      const valor = doc.defaultView.getComputedStyle(el).getPropertyValue(v.propriedade).trim();
      const ehCor = /color/.test(v.propriedade);
      return {
        passou: valor === String(caso.esperado),
        obtido: ehCor ? mostrarCor(valor) : valor,
        esperadoLegivel: ehCor ? mostrarCor(caso.esperado) : undefined,
      };
    }

    default:
      return { passou: false, obtido: `verificação desconhecida: ${v.verificar}` };
  }
}

/* ---------- Python (Pyodide num Web Worker) ---------- */

export const LIMITE_PY_MS = 3000;
let workerPy = null;
let carregandoPy = null;
let avisarProgressoPy = null;

/** Recebe o andamento do download do Python: um número de 0 a 1, e "pronto" quando liga. */
export function acompanharPython(funcao) {
  avisarProgressoPy = funcao;
}

/** Liga o Python em segundo plano. Na primeira vez o navegador baixa uns 10 MB; depois fica em cache. */
export function prepararPython() {
  if (carregandoPy) return carregandoPy;
  workerPy = new Worker("js/worker-py.js", { type: "module" });
  carregandoPy = new Promise((resolver, rejeitar) => {
    workerPy.addEventListener("message", function aoCarregar(e) {
      if (e.data.progresso !== undefined) {
        avisarProgressoPy?.(e.data.progresso);
      } else if (e.data.pronto) {
        workerPy.removeEventListener("message", aoCarregar);
        avisarProgressoPy?.("pronto");
        resolver();
      } else if (e.data.falhaAoCarregar) {
        avisarProgressoPy?.("falhou");
        rejeitar(new Error(e.data.falhaAoCarregar));
      }
    });
    workerPy.addEventListener("error", (e) => {
      avisarProgressoPy?.("falhou");
      rejeitar(new Error(e.message || "falha ao carregar o Python"));
    });
  });
  carregandoPy.catch(() => {
    workerPy?.terminate();
    workerPy = null;
    carregandoPy = null;
  });
  return carregandoPy;
}

export async function executarPython(codigo, casos, limiteMs = LIMITE_PY_MS) {
  try {
    await prepararPython();
  } catch {
    return { erroGeral: "Não consegui carregar o Python. Confira sua internet e recarregue a página.", logs: [] };
  }
  const worker = workerPy;
  return new Promise((resolver) => {
    const relogio = setTimeout(() => {
      // Loop infinito: encerra o worker. O próximo Executar liga o Python de novo (já em cache).
      worker.terminate();
      workerPy = null;
      carregandoPy = null;
      resolver({ tempoEsgotado: true, erroGeral: MENSAGEM_TEMPO, logs: [] });
    }, limiteMs);
    worker.addEventListener(
      "message",
      (e) => {
        clearTimeout(relogio);
        resolver(e.data);
      },
      { once: true }
    );
    worker.postMessage({
      codigo,
      casos: casos.map(paraOWorker),
    });
  });
}

/* ---------- Java (teavm-javac num Web Worker) ---------- */

// O tempo limite só conta depois que o código compila (compilar leva 1 ou 2 segundos)
export const LIMITE_JAVA_MS = 3000;
const LIMITE_COMPILAR_MS = 60000;
let workerJava = null;
let carregandoJava = null;
let avisarProgressoJava = null;

/** Recebe o andamento do download do compilador de Java: um número de 0 a 1, e "pronto" quando liga. */
export function acompanharJava(funcao) {
  avisarProgressoJava = funcao;
}

/** Liga o compilador de Java em segundo plano. Na primeira vez o navegador baixa uns 7,5 MB; depois fica em cache. */
export function prepararJava() {
  if (carregandoJava) return carregandoJava;
  workerJava = new Worker("js/worker-java.js", { type: "module" });
  carregandoJava = new Promise((resolver, rejeitar) => {
    workerJava.addEventListener("message", function aoCarregar(e) {
      if (e.data.progresso !== undefined) {
        avisarProgressoJava?.(e.data.progresso);
      } else if (e.data.pronto) {
        workerJava.removeEventListener("message", aoCarregar);
        avisarProgressoJava?.("pronto");
        resolver();
      } else if (e.data.falhaAoCarregar) {
        avisarProgressoJava?.("falhou");
        rejeitar(new Error(e.data.falhaAoCarregar));
      }
    });
    workerJava.addEventListener("error", (e) => {
      avisarProgressoJava?.("falhou");
      rejeitar(new Error(e.message || "falha ao carregar o Java"));
    });
  });
  carregandoJava.catch(() => {
    workerJava?.terminate();
    workerJava = null;
    carregandoJava = null;
  });
  return carregandoJava;
}

export async function executarJava(codigo, casos, limiteMs = LIMITE_JAVA_MS) {
  try {
    await prepararJava();
  } catch {
    return { erroGeral: "Não consegui carregar o Java. Confira sua internet e recarregue a página.", logs: [] };
  }
  const worker = workerJava;
  return new Promise((resolver) => {
    let relogio = null;
    const encerrar = () => {
      // Loop infinito: encerra o worker. O próximo Executar liga o compilador de novo (já em cache).
      worker.removeEventListener("message", ouvir);
      worker.terminate();
      workerJava = null;
      carregandoJava = null;
      resolver({ tempoEsgotado: true, erroGeral: MENSAGEM_TEMPO, logs: [] });
    };
    const ouvir = (e) => {
      if (e.data.rodando) {
        clearTimeout(relogio);
        relogio = setTimeout(encerrar, limiteMs);
        return;
      }
      clearTimeout(relogio);
      worker.removeEventListener("message", ouvir);
      resolver(e.data);
    };
    relogio = setTimeout(encerrar, LIMITE_COMPILAR_MS);
    worker.addEventListener("message", ouvir);
    worker.postMessage({
      codigo,
      casos: casos.map(paraOWorker),
    });
  });
}
