// Entrada e saída: o teste "digita" respostas no prompt (JS), input (Python) e Scanner (Java)
// e confere o que o programa mostrou na tela (@saida), inclusive só pelos números (modo "numeros").
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { rodarWorkerJS } from "./ajuda.js";
import { criarPython } from "./python.js";
import { criarJava } from "./java.js";

const python = criarPython();
after(() => python.encerrar());
const java = criarJava();
after(() => java.encerrar());

const calculadora = (esperado, ...entradas) => ({ entrada_ou_verificacao: "@saida", entradas, esperado, comparar: "numeros" });
const casosCalc = [calculadora([15], "10", "+", "5"), calculadora([2.5], "5", "/", "2"), calculadora([-3], "2", "-", "5")];

test("JS: prompt devolve as entradas e a saída é conferida pelos números", () => {
  const codigo = `
    const a = Number(prompt("Primeiro número:"));
    const op = prompt("Operação:");
    const b = Number(prompt("Segundo número:"));
    let r;
    if (op === "+") r = a + b; else if (op === "-") r = a - b; else if (op === "*") r = a * b; else r = a / b;
    console.log("O resultado é " + r);`;
  const r = rodarWorkerJS(codigo, casosCalc);
  assert.deepEqual(r.resultados.map((t) => t.passou), [true, true, true]);
  const errado = rodarWorkerJS(`const a = prompt(); prompt(); const b = prompt(); console.log(a + b);`, casosCalc);
  assert.equal(errado.resultados[0].passou, false, "105 não é 15");
});

test("JS: prompt sem entrada devolve null e @saida compara texto sem acento", () => {
  const r = rodarWorkerJS(`const nome = prompt("Nome?"); console.log("Olá, " + nome + "!");`, [
    { entrada_ou_verificacao: "@saida", entradas: ["Bia"], esperado: "ola bia" },
    { entrada_ou_verificacao: "@saida", entradas: ["Bia"], esperado: "Bia", comparar: "contem" },
    { entrada_ou_verificacao: "@saida", esperado: "Olá, null!" },
  ]);
  assert.deepEqual(r.resultados.map((t) => t.passou), [true, true, true]);
});

test("modo numeros: aceita vírgula, arredondamento e texto em volta, mas não número cortado", () => {
  const caso = (esperado) => [{ entrada_ou_verificacao: "@saida", esperado, comparar: "numeros" }];
  const passa = (saida, esperado) => rodarWorkerJS(`console.log(${JSON.stringify(saida)});`, caso(esperado)).resultados[0].passou;
  assert.equal(passa("Total: R$ 2,50", [2.5]), true);
  assert.equal(passa("media 3.33", [10 / 3]), true);
  assert.equal(passa("media 3", [3.5]), false);
  assert.equal(passa("soma 7 e produto 12", [7, 12]), true);
  assert.equal(passa("produto 12 e soma 7", [7, 12]), false);
});

test("Python: input mostra a pergunta, devolve as entradas e avisa quando acabam", async () => {
  const codigo = [
    'a = float(input("Primeiro: "))',
    'op = input("Operação: ")',
    'b = float(input("Segundo: "))',
    'if op == "+":',
    "    r = a + b",
    'elif op == "-":',
    "    r = a - b",
    'elif op == "/":',
    "    r = a / b",
    "else:",
    "    r = a * b",
    'print(f"Resultado: {r:g}")',
  ].join("\n");
  const r = await python.rodar(codigo, casosCalc, 60000);
  assert.deepEqual(r.resultados.map((t) => t.passou), [true, true, true]);

  const falta = await python.rodar('x = input()\ny = input()\nprint(x, y)', [{ entrada_ou_verificacao: "@saida", entradas: ["1"], esperado: "1" }], 60000);
  assert.equal(falta.resultados[0].passou, false);
  assert.match(falta.resultados[0].erro, /mais respostas com input\(\)/);

  const funcao = await python.rodar('def ler_dobro():\n    return int(input()) * 2', [{ entrada_ou_verificacao: "ler_dobro()", entradas: ["21"], esperado: 42 }], 60000);
  assert.equal(funcao.resultados[0].passou, true);
});

test("Java: Scanner lê as entradas (nextInt, next, nextLine, nextDouble)", { timeout: 300000 }, async () => {
  const codigo = `import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Primeiro: ");
        double a = sc.nextDouble();
        String op = sc.next();
        double b = sc.nextDouble();
        double r = op.equals("+") ? a + b : op.equals("-") ? a - b : op.equals("/") ? a / b : a * b;
        System.out.println("Resultado: " + r);
    }
}`;
  const r = await java.rodar(codigo, casosCalc, 20000);
  assert.deepEqual(r.resultados.map((t) => t.passou), [true, true, true]);

  const linhas = `import java.util.*;
public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int idade = sc.nextInt();
        sc.nextLine();
        String nome = sc.nextLine();
        System.out.println(nome + " tem " + idade + " anos");
    }
}`;
  const r2 = await java.rodar(linhas, [
    { entrada_ou_verificacao: "@saida", entradas: ["20", "Ana Maria"], esperado: "Ana Maria tem 20 anos" },
    { entrada_ou_verificacao: "@saida", entradas: ["20"], esperado: "x" },
  ], 20000);
  assert.equal(r2.resultados[0].passou, true, JSON.stringify(r2));
  assert.match(r2.resultados[1].erro, /mais respostas ao Scanner/);
});
