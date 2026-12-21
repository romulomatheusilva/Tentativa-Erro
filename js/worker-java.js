// Roda o Java do aluno dentro do navegador, sem servidor.
// O compilador é o teavm-javac (vendor/teavm-javac): o javac do OpenJDK e o TeaVM em WebAssembly.
// O javac transforma o código em bytecode, o TeaVM transforma o bytecode num módulo WebAssembly,
// e o módulo roda aqui mesmo. Fica num Web Worker: se o código travar num loop infinito,
// a página encerra o worker pelo tempo limite.

import { load } from "../vendor/teavm-javac/compiler.wasm-runtime.js";

const PASTA = new URL("../vendor/teavm-javac/", import.meta.url);
// Tamanhos dos arquivos em vendor/teavm-javac, para a barra de download
const ARQUIVOS = {
  "compiler.wasm": 4858640,
  "compile-classlib-teavm.bin": 211542,
  "runtime-classlib-teavm.bin": 2440417,
};
const TOTAL = Object.values(ARQUIVOS).reduce((a, b) => a + b, 0);
let recebidos = 0;
let ultimoAviso = 0;

async function baixar(nome) {
  const resposta = await fetch(new URL(nome, PASTA));
  if (!resposta.ok) throw new Error(`não consegui baixar ${nome} (${resposta.status})`);
  const leitor = resposta.body.getReader();
  const pedacos = [];
  let tamanho = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    pedacos.push(value);
    tamanho += value.byteLength;
    recebidos += value.byteLength;
    const agora = Date.now();
    if (agora - ultimoAviso > 80) {
      ultimoAviso = agora;
      self.postMessage({ progresso: Math.min(recebidos / TOTAL, 1) });
    }
  }
  const tudo = new Uint8Array(tamanho);
  let pos = 0;
  for (const p of pedacos) {
    tudo.set(p, pos);
    pos += p.byteLength;
  }
  return tudo;
}

const pronto = (async () => {
  const [wasm, sdk, classlib] = await Promise.all(Object.keys(ARQUIVOS).map(baixar));
  self.postMessage({ progresso: 1 });
  const teavm = await load(wasm);
  const compilador = teavm.exports.createCompiler();
  compilador.setSdk(new Int8Array(sdk.buffer));
  compilador.setTeaVMClasslib(new Int8Array(classlib.buffer));
  return compilador;
})();

pronto.then(() => self.postMessage({ pronto: true })).catch((erro) => self.postMessage({ falhaAoCarregar: String(erro) }));

/* ---------- Montagem dos testes ---------- */

// Classe que roda os testes. Cada caso fica numa linha só: se o javac reclamar de uma linha,
// dá pra saber qual teste ela é. As marcas \u0001, \u0002 e \u0004 separam a saída de cada teste.
const CLASSE_TESTE = "TesteTentativaErro";
const AUXILIAR = `
  static String mostrar(Object v) {
    if (v == null) return "null";
    if (v instanceof int[]) return java.util.Arrays.toString((int[]) v);
    if (v instanceof double[]) return java.util.Arrays.toString((double[]) v);
    if (v instanceof long[]) return java.util.Arrays.toString((long[]) v);
    if (v instanceof boolean[]) return java.util.Arrays.toString((boolean[]) v);
    if (v instanceof char[]) return java.util.Arrays.toString((char[]) v);
    if (v instanceof Object[]) return java.util.Arrays.deepToString((Object[]) v);
    return String.valueOf(v);
  }
  static void ok(int i, Object v) { System.out.print("\\n\\u0002" + i + "\\u0002" + mostrar(v).replace("\\n", "\\u0003") + "\\n"); }
  static void erro(int i, Throwable e) { System.out.print("\\n\\u0004" + i + "\\u0004" + e.getClass().getSimpleName() + "\\u0004" + e.getMessage() + "\\n"); }
  static void inicio(int i) { System.out.print("\\n\\u0001" + i + "\\n"); }
`;

// O Java no navegador não tem java.util.Scanner, então o código do aluno usa este aqui, que lê as
// respostas que o teste "digita" (ScannerEntradas.definir). O import do aluno vira uma linha em branco.
const SCANNER = `class ScannerEntradas {
  static java.util.ArrayList<String> linhas = new java.util.ArrayList<>();
  static void definir(String... novas) { linhas = new java.util.ArrayList<>(java.util.Arrays.asList(novas)); }
}
class Scanner {
  private String resto = null;
  Scanner(java.io.InputStream origem) { }
  private static String proximaLinha() {
    if (ScannerEntradas.linhas.isEmpty()) throw new java.util.NoSuchElementException("acabaram as entradas");
    return ScannerEntradas.linhas.remove(0);
  }
  private void encherSeVazio() {
    while (resto == null || resto.trim().isEmpty()) {
      if (resto != null && ScannerEntradas.linhas.isEmpty()) throw new java.util.NoSuchElementException("acabaram as entradas");
      resto = proximaLinha();
    }
  }
  String nextLine() {
    if (resto != null) { String r = resto; resto = null; return r; }
    return proximaLinha();
  }
  String next() {
    encherSeVazio();
    String t = resto.trim();
    int fim = 0;
    while (fim < t.length() && !Character.isWhitespace(t.charAt(fim))) fim++;
    String token = t.substring(0, fim);
    resto = t.substring(fim);
    return token;
  }
  int nextInt() { return Integer.parseInt(next()); }
  long nextLong() { return Long.parseLong(next()); }
  double nextDouble() { return Double.parseDouble(next().replace(',', '.')); }
  float nextFloat() { return (float) nextDouble(); }
  boolean nextBoolean() { return Boolean.parseBoolean(next()); }
  boolean hasNextLine() { return resto != null || !ScannerEntradas.linhas.isEmpty(); }
  boolean hasNext() {
    if (resto != null && !resto.trim().isEmpty()) return true;
    for (String l : ScannerEntradas.linhas) if (!l.trim().isEmpty()) return true;
    return false;
  }
  boolean hasNextInt() {
    if (!hasNext()) return false;
    encherSeVazio();
    String t = resto.trim().split("\\\\s+")[0];
    try { Integer.parseInt(t); return true; } catch (NumberFormatException e) { return false; }
  }
  void close() { }
}
`;

function prepararCodigo(codigo) {
  return codigo.replace(/^[ \t]*import\s+java\.util\.Scanner\s*;[ \t]*$/gm, "").replace(/\bjava\.util\.Scanner\b/g, "Scanner");
}

function textoJava(valor) {
  return JSON.stringify(String(valor));
}

function linhaDoCaso(caso, i) {
  const v = caso.entrada_ou_verificacao;
  const entradas = `ScannerEntradas.definir(${(caso.entradas || []).map(textoJava).join(", ")}); `;
  if (v === "@saida") {
    return `inicio(${i}); try { ${entradas}Main.main(new String[0]); ok(${i}, ""); } catch (Throwable e) { erro(${i}, e); }`;
  }
  // Com ponto e vírgula, o teste é um bloco de instruções que termina com return (ex.: criar um objeto e chamar métodos)
  const valor = v.trim().endsWith(";") ? `((java.util.function.Supplier<Object>) () -> { ${v} }).get()` : `(${v})`;
  return `inicio(${i}); try { ${entradas}Object v = ${valor}; ok(${i}, v); } catch (Throwable e) { erro(${i}, e); }`;
}

/** Monta a classe de teste. Devolve o código e, para cada linha, o índice do caso. */
function montarTeste(casos, indices) {
  const linhas = ["import java.util.*;", `public class ${CLASSE_TESTE} {`, `  public static void main(String[] args) {`];
  const casoDaLinha = {};
  for (const i of indices) {
    casoDaLinha[linhas.length + 1] = i;
    linhas.push("    " + linhaDoCaso(casos[i], i));
  }
  linhas.push("  }", ...AUXILIAR.split("\n"), "}");
  return { codigo: linhas.join("\n"), casoDaLinha };
}

/* ---------- Erros em português ---------- */

function explicarCompilacao(msg, linha) {
  const onde = linha > 0 ? ` (linha ${linha})` : "";
  const primeira = msg.split("\n")[0];
  let m;
  if (/';' expected/.test(primeira)) return `Faltou o ponto e vírgula ";" no fim de uma instrução${onde}. No Java, toda instrução termina com ;`;
  if ((m = primeira.match(/'(.)' expected/))) return `Faltou um "${m[1]}"${onde}. Confira se cada parêntese e chave que abre também fecha.`;
  if (/reached end of file while parsing/.test(primeira)) return `O arquivo acabou antes da hora${onde}: falta fechar alguma chave }.`;
  if (/unclosed string literal/.test(primeira)) return `Tem um texto que abriu aspas e não fechou${onde}.`;
  if (/class, interface, enum, or record expected/.test(primeira)) return `Tem código fora da classe${onde}. Confira se não sobrou uma chave } fechando antes da hora.`;
  if (/illegal start of expression|illegal start of type|not a statement/.test(primeira)) return `O Java não entendeu essa linha${onde}. Confira parênteses, chaves e ponto e vírgula.`;
  if (/^cannot find symbol/.test(primeira) && /symbol:\s+variable\s+_+\s/.test(msg + " ")) return `Ainda tem uma lacuna ___ no código${onde}. Troque ela pelo trecho que falta.`;
  if (/^cannot find symbol/.test(primeira)) {
    const simbolo = msg.match(/symbol:\s+(?:variable|method|class)\s+([^\s(]+)/);
    const nome = simbolo ? `"${simbolo[1]}"` : "Um nome";
    return `${nome} não existe${onde}. Confira se está escrito igual (maiúsculas contam) e se foi criado antes de ser usado.`;
  }
  if ((m = primeira.match(/incompatible types: (?:possible lossy conversion from )?(\S+) (?:cannot be converted )?to (\S+)/))) {
    return `Tipos que não combinam${onde}: um valor do tipo ${nomeTipo(m[1])} não cabe num lugar do tipo ${nomeTipo(m[2])}.`;
  }
  if (/missing return statement/.test(primeira)) return `Faltou o return${onde}. Um método que não é void precisa devolver um valor em todos os caminhos.`;
  if (/might not have been initialized/.test(primeira)) return `Uma variável foi usada antes de receber um valor${onde}.`;
  if (/is already defined/.test(primeira)) return `Esse nome já foi usado${onde}. Não dá pra criar duas variáveis com o mesmo nome no mesmo bloco.`;
  if (/non-static .* cannot be referenced from a static context/.test(primeira)) return `Esse método ou variável precisa de static${onde}, porque é usado direto no main.`;
  if ((m = primeira.match(/class (\S+) is public, should be declared in a file named/))) return `A classe pública precisa se chamar Main${onde}. Troque "${m[1]}" por Main.`;
  if (/unreachable statement/.test(primeira)) return `Essa linha nunca roda${onde}: ela vem depois de um return ou break.`;
  if (/bad operand types for binary operator/.test(primeira)) return `Essa conta mistura tipos que não combinam${onde}.`;
  if (/cannot return a value from method whose result type is void/.test(primeira)) return `Um método void não devolve nada${onde}. Tire o valor do return ou troque void pelo tipo do resultado.`;
  return `Erro de compilação${onde}: ${primeira}`;
}

function nomeTipo(t) {
  const nomes = { "java.lang.String": "String (texto)", String: "String (texto)", int: "int (inteiro)", double: "double (número com vírgula)", boolean: "boolean (verdadeiro ou falso)" };
  return nomes[t] ?? t.replace(/^java\.(lang|util)\./, "");
}

function explicarExcecao(tipo, msg) {
  switch (tipo) {
    case "ArithmeticException":
      return "Divisão por zero. Nenhum número inteiro pode ser dividido por 0.";
    case "ArrayIndexOutOfBoundsException":
    case "IndexOutOfBoundsException":
    case "StringIndexOutOfBoundsException":
      return "Tentou pegar uma posição que não existe. Lembre que a primeira posição é 0 e a última é o tamanho menos 1.";
    case "NullPointerException":
      return "Usou algo que ainda está vazio (null). Confira se o objeto foi criado com new antes de usar.";
    case "NoSuchElementException":
      return "O programa pediu mais respostas ao Scanner do que o teste digitou. Confira quantas vezes você lê a entrada.";
    case "NumberFormatException":
      return "Tentou transformar em número um texto que não é número.";
    case "ClassCastException":
      return "Tentou tratar um objeto como se fosse de outro tipo.";
    default:
      return msg && msg !== "null" ? `${tipo}: ${msg}` : `O programa parou com ${tipo}.`;
  }
}

/* ---------- Comparação ---------- */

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

/** Separa "[1, 2, 3]" em itens, respeitando colchetes de dentro. */
function itensDaLista(texto) {
  const t = texto.trim();
  if (!t.startsWith("[") || !t.endsWith("]")) return null;
  const miolo = t.slice(1, -1);
  if (miolo.trim() === "") return [];
  const itens = [];
  let nivel = 0;
  let atual = "";
  for (let i = 0; i < miolo.length; i++) {
    const ch = miolo[i];
    if (ch === "[") nivel++;
    if (ch === "]") nivel--;
    if (nivel === 0 && ch === "," && miolo[i + 1] === " ") {
      itens.push(atual);
      atual = "";
      i++;
      continue;
    }
    atual += ch;
  }
  itens.push(atual);
  return itens;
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
  if (modo === "preenchida") return obtido.trim() !== "";
  if (modo === "numeros") return temOsNumeros(obtido, esperado);
  if (modo === "contem") return normalizarTexto(obtido).includes(normalizarTexto(esperado));
  if (typeof esperado === "number") {
    const n = Number(obtido.trim());
    return obtido.trim() !== "" && Number.isFinite(n) && Math.abs(n - esperado) < 1e-6;
  }
  if (typeof esperado === "boolean") return obtido.trim() === String(esperado);
  if (Array.isArray(esperado)) {
    const itens = itensDaLista(obtido);
    return itens !== null && itens.length === esperado.length && itens.every((x, i) => comparar(x, esperado[i]));
  }
  if (esperado === null) return obtido.trim() === "null";
  return normalizarTexto(obtido) === normalizarTexto(esperado);
}

/* ---------- Execução ---------- */

async function compilar(compilador, arquivos) {
  const erros = [];
  const ouvinte = compilador.onDiagnostic((d) => {
    if (d.severity === "error") erros.push({ tipo: d.type, arquivo: d.fileName, linha: d.lineNumber, msg: d.message });
  });
  try {
    compilador.clearSourceFiles();
    compilador.clearOutputFiles();
    for (const [nome, codigo] of Object.entries(arquivos)) compilador.addSourceFile(nome, codigo);
    const ok = compilador.compile();
    return { ok: ok && erros.length === 0, erros };
  } finally {
    ouvinte.destroy();
  }
}

async function gerarWasm(compilador) {
  const erros = [];
  const ouvinte = compilador.onDiagnostic((d) => {
    if (d.severity === "error") erros.push(d.message);
  });
  try {
    const ok = await compilador.generateWebAssembly({ outputName: "app", mainClass: CLASSE_TESTE });
    if (!ok) return { erros: erros.length ? erros : ["não consegui gerar o programa"] };
    const bytes = compilador.getWebAssemblyOutputFile("app.wasm");
    return { wasm: new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength).slice() };
  } finally {
    ouvinte.destroy();
  }
}

self.onmessage = async (evento) => {
  const { codigo, casos } = evento.data;
  let compilador;
  try {
    compilador = await pronto;
  } catch {
    self.postMessage({ erroGeral: "Não consegui carregar o Java. Confira sua internet e recarregue a página.", logs: [] });
    return;
  }

  const resultados = new Array(casos.length).fill(null);
  // Casos que só olham o código, sem rodar
  casos.forEach((caso, i) => {
    if (caso.entrada_ou_verificacao === "@fonte") {
      const achou = new RegExp(caso.esperado, "m").test(codigo);
      resultados[i] = { passou: achou, obtido: achou ? "encontrado no código" : "não encontrado no código" };
    }
  });
  let rodar = casos.map((_, i) => i).filter((i) => resultados[i] === null);

  // Compila. Se o erro estiver no código do aluno, nenhum teste roda.
  // Se estiver na classe de teste (um método com nome errado, por exemplo), só aquele teste falha.
  let teste;
  for (;;) {
    teste = montarTeste(casos, rodar);
    const { ok, erros } = await compilar(compilador, {
      "Main.java": prepararCodigo(codigo),
      "Scanner.java": SCANNER,
      [`${CLASSE_TESTE}.java`]: teste.codigo,
    });
    if (ok) break;
    const doAluno = erros.find((e) => e.arquivo !== `${CLASSE_TESTE}.java`);
    if (doAluno || erros.length === 0) {
      const e = doAluno || { msg: "o código não compilou", linha: 0 };
      self.postMessage({ erroGeral: explicarCompilacao(e.msg, e.linha), logs: [] });
      return;
    }
    const quebrados = new Set();
    for (const e of erros) {
      const i = teste.casoDaLinha[e.linha];
      if (i === undefined) continue;
      quebrados.add(i);
      if (!resultados[i]) {
        resultados[i] = { passou: false, obtido: "não compilou", erro: explicarCompilacao(e.msg.replace(/location: class TesteTentativaErro/, ""), 0) };
      }
    }
    if (quebrados.size === 0) {
      self.postMessage({ erroGeral: explicarCompilacao(erros[0].msg, 0), logs: [] });
      return;
    }
    rodar = rodar.filter((i) => !quebrados.has(i));
  }

  const logs = [];
  if (rodar.length > 0) {
    const gerado = await gerarWasm(compilador);
    if (gerado.erros) {
      self.postMessage({ erroGeral: `Esse recurso do Java ainda não funciona aqui no navegador: ${gerado.erros[0]}`, logs: [] });
      return;
    }

    let saida = "";
    const escrever = (ch) => (saida += String.fromCharCode(ch));
    let quebrou = null;
    // Avisa a página que compilou: o relógio do tempo limite começa a contar agora
    self.postMessage({ rodando: true });
    try {
      const programa = await load(gerado.wasm, {
        installImports(o) {
          o.teavmConsole.putcharStdout = escrever;
          o.teavmConsole.putcharStderr = escrever;
        },
      });
      programa.exports.main([]);
    } catch (e) {
      quebrou = /call stack|too much recursion/i.test(String(e?.message ?? e))
        ? "O método chamou a si mesmo sem parar (recursão infinita)."
        : `O programa parou com um erro: ${e?.message ?? e}`;
    }

    // Lê a saída: cada teste começa com \u0001 e termina com \u0002 (valor) ou \u0004 (exceção)
    let atual = null;
    let texto = [];
    for (const linha of saida.split("\n")) {
      if (linha.startsWith("\u0001")) {
        atual = Number(linha.slice(1));
        texto = [];
      } else if (linha.startsWith("\u0002") && atual !== null) {
        const [, , valor] = linha.split("\u0002");
        const impresso = texto.join("\n").replace(/\n+$/, "");
        const caso = casos[atual];
        const obtido = caso.entrada_ou_verificacao === "@saida" ? impresso : valor.replace(/\u0003/g, "\n");
        if (caso.entrada_ou_verificacao !== "@saida" && impresso) logs.push(...impresso.split("\n").slice(0, 20));
        resultados[atual] = { passou: comparar(obtido, caso.esperado, caso.comparar), obtido: obtido === "" ? "(nada)" : obtido };
        atual = null;
      } else if (linha.startsWith("\u0004") && atual !== null) {
        const [, , tipo, msg] = linha.split("\u0004");
        const impresso = texto.join("\n").replace(/\n+$/, "");
        if (impresso) logs.push(...impresso.split("\n").slice(0, 20));
        resultados[atual] = { passou: false, obtido: tipo, erro: explicarExcecao(tipo, msg) };
        atual = null;
      } else if (atual !== null) {
        texto.push(linha);
      }
    }
    if (atual !== null) {
      resultados[atual] = { passou: false, obtido: "erro", erro: quebrou ?? "O programa parou no meio deste teste." };
    }
    for (const i of rodar) {
      if (!resultados[i]) resultados[i] = { passou: false, obtido: "não rodou", erro: quebrou ? "Um teste anterior travou o programa, então este não chegou a rodar." : undefined };
    }
  }

  self.postMessage({ resultados, logs: logs.slice(0, 50) });
};
