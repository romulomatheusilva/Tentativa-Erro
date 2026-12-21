// Roda o Python do aluno dentro do navegador, com o Pyodide (CPython compilado para WebAssembly).
// Fica num Web Worker: se o código travar num loop infinito, a página encerra o worker pelo tempo limite.

import { loadPyodide } from "../vendor/pyodide/pyodide.mjs";

// Conta os bytes que chegam dos dois arquivos grandes (o Python em WebAssembly e a biblioteca padrão)
// para a página mostrar a barra de download. Os tamanhos são dos arquivos em vendor/pyodide.
const TAMANHOS = { "pyodide.asm.wasm": 9597892, "python_stdlib.zip": 2545550 };
const TOTAL = Object.values(TAMANHOS).reduce((a, b) => a + b, 0);
let recebidos = 0;
let ultimoAviso = 0;
const fetchOriginal = self.fetch.bind(self);
self.fetch = async (recurso, opcoes) => {
  const resposta = await fetchOriginal(recurso, opcoes);
  const url = String(recurso?.url ?? recurso);
  const nome = Object.keys(TAMANHOS).find((n) => url.includes(n));
  if (!nome || !resposta.ok || !resposta.body) return resposta;
  const contador = new TransformStream({
    transform(pedaco, controle) {
      recebidos += pedaco.byteLength;
      const agora = Date.now();
      if (agora - ultimoAviso > 80) {
        ultimoAviso = agora;
        self.postMessage({ progresso: Math.min(recebidos / TOTAL, 1) });
      }
      controle.enqueue(pedaco);
    },
  });
  return new Response(resposta.body.pipeThrough(contador), { status: resposta.status, headers: resposta.headers });
};

const pronto = loadPyodide({ indexURL: new URL("../vendor/pyodide/", import.meta.url).href }).then(async (py) => {
  // Funções auxiliares em Python: rodam cada teste num espaço novo e devolvem o resultado em JSON.
  py.runPython(`
import json, sys, io, traceback

def _tee_compilar(codigo):
    try:
        compile(codigo, "main.py", "exec")
        return None
    except SyntaxError as e:
        return {"tipo": type(e).__name__, "msg": str(e.msg), "linha": e.lineno}

class _TeeSemEntrada(EOFError):
    pass

def _tee_rodar(codigo, expressao, entradas_json="[]"):
    saida = io.StringIO()
    antigo = sys.stdout
    sys.stdout = saida
    # input() de mentira: mostra a pergunta e devolve as respostas que o teste "digita", uma por vez
    entradas = [str(e) for e in json.loads(entradas_json)]
    def _input(pergunta=""):
        print(pergunta, end="")
        if not entradas:
            raise _TeeSemEntrada("acabaram as entradas")
        return entradas.pop(0)
    try:
        espaco = {"__name__": "__main__", "input": _input}
        exec(compile(codigo, "main.py", "exec"), espaco)
        valor = saida.getvalue() if expressao == "@saida" else eval(expressao, espaco)
        try:
            texto = json.dumps(valor, ensure_ascii=False)
        except TypeError:
            texto = json.dumps(repr(valor), ensure_ascii=False)
        return json.dumps({"ok": True, "valor": texto, "repr": repr(valor), "logs": saida.getvalue()}, ensure_ascii=False)
    except BaseException as e:
        linha = None
        for quadro in traceback.extract_tb(e.__traceback__):
            if quadro.filename == "main.py":
                linha = quadro.lineno
        return json.dumps({"ok": False, "tipo": type(e).__name__, "msg": str(e), "linha": linha, "logs": saida.getvalue()}, ensure_ascii=False)
    finally:
        sys.stdout = antigo
`);
  return py;
});

pronto.then(() => self.postMessage({ pronto: true })).catch((erro) => self.postMessage({ falhaAoCarregar: String(erro) }));

/** Traduz os erros mais comuns do Python para português. */
function explicarErro({ tipo, msg, linha }) {
  const onde = linha ? ` (linha ${linha})` : "";
  let m;
  if (tipo === "IndentationError" || tipo === "TabError") {
    if (/expected an indented block/.test(msg))
      return `Erro de indentação${onde}: depois de uma linha que termina com ":" o Python espera um bloco com espaços na frente (4 espaços).`;
    if (/unexpected indent/.test(msg)) return `Erro de indentação${onde}: tem espaço sobrando no começo dessa linha.`;
    return `Erro de indentação${onde}: os espaços no começo das linhas não batem. No Python, o recuo é o que diz o que está dentro do quê.`;
  }
  if (tipo === "SyntaxError") {
    if (/expected ':'/.test(msg)) return `Erro de sintaxe${onde}: faltou os dois-pontos ":" no fim da linha (depois de def, if, for e while).`;
    if (/was never closed|unterminated/.test(msg)) return `Erro de sintaxe${onde}: tem parêntese, colchete ou aspas que abriu e não fechou.`;
    return `Erro de sintaxe${onde}: o Python não entendeu o código (${msg}). Confira dois-pontos, parênteses e aspas.`;
  }
  if (tipo === "NameError" && /name '_+' is not defined/.test(msg)) {
    return `Ainda tem uma lacuna ___ no código${onde}. Troque ela pelo trecho que falta.`;
  }
  if (tipo === "NameError" && (m = msg.match(/name '([^']+)' is not defined/))) {
    return `"${m[1]}" não existe${onde}. Confira se o nome está escrito igual (maiúsculas contam) e se a função foi criada com def.`;
  }
  if (tipo === "TypeError" && /can only concatenate str/.test(msg)) {
    return `Tentou juntar texto com número usando +${onde}. Para fazer conta, transforme o texto em número com int(texto). Para juntar textos, use str(numero).`;
  }
  if (tipo === "TypeError" && (m = msg.match(/missing (\d+) required positional argument/))) {
    return `A função foi chamada com argumentos a menos${onde}. Confira quantos ela recebe no def.`;
  }
  if (tipo === "ZeroDivisionError") return `Divisão por zero${onde}. Nenhum número pode ser dividido por 0.`;
  if (tipo === "IndexError") return `Tentou pegar uma posição que não existe na lista${onde}. Lembre que a primeira posição é 0.`;
  if (tipo === "RecursionError") return "A função chamou a si mesma sem parar (recursão infinita).";
  if (tipo === "_TeeSemEntrada") return `O programa pediu mais respostas com input() do que o teste digitou${onde}. Confira quantas vezes você chama o input().`;
  if (tipo === "ValueError" && /invalid literal for int|could not convert string to float/.test(msg)) {
    return `Tentou transformar em número um texto que não é número${onde}.`;
  }
  return `${tipo}${onde}: ${msg}`;
}

// Compara valores sem depender da ordem das chaves de um dicionário.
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
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => iguais(x, b[i]));
  }
  if (a && b && typeof a === "object" && typeof b === "object") {
    const ka = Object.keys(a);
    return ka.length === Object.keys(b).length && ka.every((k) => Object.hasOwn(b, k) && iguais(a[k], b[k]));
  }
  return a === b;
}

self.onmessage = async (evento) => {
  const { codigo, casos } = evento.data;
  const py = await pronto;
  const compilar = py.globals.get("_tee_compilar");
  const rodar = py.globals.get("_tee_rodar");

  const erroCompilacao = compilar(codigo);
  if (erroCompilacao) {
    const erro = erroCompilacao.toJs({ dict_converter: Object.fromEntries });
    erroCompilacao.destroy();
    self.postMessage({ erroGeral: explicarErro(erro), logs: [] });
    return;
  }

  const logs = [];
  const resultados = casos.map((caso) => {
    const naSaida = caso.entrada_ou_verificacao === "@saida";
    const r = JSON.parse(rodar(codigo, caso.entrada_ou_verificacao, JSON.stringify(caso.entradas || [])));
    if (r.logs) logs.push(...r.logs.trimEnd().split("\n").slice(0, 20));
    if (!r.ok) return { passou: false, obtido: "erro", erro: explicarErro(r) };
    const valor = JSON.parse(r.valor);
    if (naSaida) {
      const texto = valor.replace(/\n+$/, "");
      return { passou: comparar(texto, caso.esperado, caso.comparar), obtido: texto === "" ? "(nada)" : texto };
    }
    return { passou: comparar(valor, caso.esperado, caso.comparar), obtido: r.repr, devolveuUndefined: r.repr === "None" };
  });

  self.postMessage({ resultados, logs: logs.slice(0, 50) });
};
