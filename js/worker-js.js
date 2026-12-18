// Roda o código JavaScript do aluno fora da página (Web Worker).
// Se ele travar num loop infinito, quem trava é só este worker: a página o encerra pelo tempo limite.

const MAX_LOGS = 50;

function formatar(valor) {
  if (valor === undefined) return "undefined";
  if (typeof valor === "string") return JSON.stringify(valor);
  if (typeof valor === "number" && Number.isNaN(valor)) return "NaN";
  if (typeof valor === "function") return "uma função";
  try {
    return JSON.stringify(valor);
  } catch {
    return String(valor);
  }
}

// Textos são comparados sem ligar para acento, maiúsculas, pontuação e espaços extras:
// "Ola bia" vale o mesmo que "Olá, Bia!". O que se testa é a lógica, não a digitação.
function normalizarTexto(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function comparar(obtido, esperado) {
  if (typeof obtido === "string" && typeof esperado === "string") return normalizarTexto(obtido) === normalizarTexto(esperado);
  return iguais(obtido, esperado);
}

function iguais(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a === "object" && typeof b === "object" && a && b) {
    try {
      return JSON.stringify(a) === JSON.stringify(b);
    } catch {
      return false;
    }
  }
  return false;
}

/** Traduz os erros mais comuns do JavaScript para português. */
function explicarErro(erro) {
  const msg = erro && erro.message ? erro.message : String(erro);
  let m;
  if (erro instanceof SyntaxError) {
    return `Erro de sintaxe: o JavaScript não entendeu o código (${msg}). Confira parênteses, chaves, aspas e vírgulas.`;
  }
  if (/^_+ is not defined$/.test(msg)) {
    return "Ainda tem uma lacuna ___ no código. Troque ela pelo trecho que falta.";
  }
  if ((m = msg.match(/^(\S+) is not defined$/))) {
    return `"${m[1]}" não existe. Confira se o nome está escrito igual (maiúsculas contam) e se foi declarado.`;
  }
  if ((m = msg.match(/^(\S+) is not a function$/))) {
    return `"${m[1]}" não é uma função, então não dá pra chamar com ( ).`;
  }
  if ((m = msg.match(/Cannot read properties of (undefined|null) \(reading '([^']+)'\)/))) {
    return `Tentou ler ".${m[2]}" de algo que é ${m[1]}. Alguma variável ficou sem valor.`;
  }
  if (erro instanceof RangeError && /call stack/i.test(msg)) {
    return "A função chamou a si mesma sem parar (recursão infinita).";
  }
  if (erro instanceof TypeError && /constant variable/i.test(msg)) {
    return "Tentou mudar uma variável declarada com const. Use let se ela precisa mudar.";
  }
  return `${erro && erro.name ? erro.name : "Erro"}: ${msg}`;
}

self.onmessage = (evento) => {
  const { codigo, casos } = evento.data;
  const logs = [];
  const registrar = (...partes) => {
    if (logs.length < MAX_LOGS) logs.push(partes.map((p) => (typeof p === "string" ? p : formatar(p))).join(" "));
  };
  self.console = { log: registrar, info: registrar, warn: registrar, error: registrar };

  // Primeiro confere se o código compila, pra dar uma mensagem só em vez de uma por teste.
  try {
    new Function(codigo);
  } catch (erro) {
    self.postMessage({ erroGeral: explicarErro(erro), logs });
    return;
  }

  const resultados = casos.map((caso) => {
    try {
      // Cada teste roda num escopo novo: o que um teste muda não vaza para o próximo.
      const executar = new Function(`${codigo}\n;return (${caso.entrada_ou_verificacao});`);
      const obtido = executar();
      return { passou: comparar(obtido, caso.esperado), obtido: formatar(obtido), devolveuUndefined: obtido === undefined };
    } catch (erro) {
      return { passou: false, obtido: "erro", erro: explicarErro(erro) };
    }
  });

  self.postMessage({ resultados, logs });
};
