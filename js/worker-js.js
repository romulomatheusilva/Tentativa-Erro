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

// Números que aparecem num texto ("Total: 2,5 reais" → [2.5]). Aceita vírgula ou ponto como decimal.
function numerosDoTexto(texto) {
  return (String(texto).match(/-?\d+(?:[.,]\d+)?/g) || []).map((n) => ({ valor: Number(n.replace(",", ".")), casas: (n.split(/[.,]/)[1] || "").length }));
}

// O número impresso bate com o esperado? Vale arredondado (3.33 para 3.3333...), mas não cortado (3 para 3.5).
function mesmoNumero(impresso, esperado) {
  if (Math.abs(impresso.valor - esperado) < 1e-6) return true;
  if (impresso.casas === 0) return false;
  const fator = 10 ** impresso.casas;
  return Math.abs(Math.round(esperado * fator) / fator - impresso.valor) < 1e-9;
}

// Modo "numeros": a saída precisa mostrar esses números, nessa ordem. O texto em volta é livre.
function temOsNumeros(texto, esperados) {
  const achados = numerosDoTexto(texto);
  let i = 0;
  for (const n of achados) if (i < esperados.length && mesmoNumero(n, esperados[i])) i++;
  return i === esperados.length;
}

function comparar(obtido, esperado, modo) {
  if (modo === "preenchida") return String(obtido ?? "").trim() !== "";
  if (modo === "contem") return normalizarTexto(obtido).includes(normalizarTexto(esperado));
  if (modo === "numeros") return temOsNumeros(obtido, esperado);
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
  let saidaDoCaso = [];
  const registrar = (...partes) => {
    const linha = partes.map((p) => (typeof p === "string" ? p : formatar(p))).join(" ");
    saidaDoCaso.push(linha);
    if (logs.length < MAX_LOGS) logs.push(linha);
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
    saidaDoCaso = [];
    // prompt() de mentira: devolve as respostas que o teste "digita", uma por vez (null quando acabam, como no Cancelar)
    const entradas = (caso.entradas || []).map(String);
    const prompt = () => (entradas.length ? entradas.shift() : null);
    const naSaida = caso.entrada_ou_verificacao === "@saida";
    try {
      // Cada teste roda num escopo novo: o que um teste muda não vaza para o próximo.
      const executar = new Function("prompt", naSaida ? `${codigo}\n;return undefined;` : `${codigo}\n;return (${caso.entrada_ou_verificacao});`);
      const valor = executar(prompt);
      if (naSaida) {
        const texto = saidaDoCaso.join("\n");
        return { passou: comparar(texto, caso.esperado, caso.comparar), obtido: texto === "" ? "(nada)" : texto };
      }
      return { passou: comparar(valor, caso.esperado, caso.comparar), obtido: formatar(valor), devolveuUndefined: valor === undefined };
    } catch (erro) {
      return { passou: false, obtido: "erro", erro: explicarErro(erro) };
    }
  });

  self.postMessage({ resultados, logs });
};
