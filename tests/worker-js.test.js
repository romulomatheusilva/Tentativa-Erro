// O corretor de JavaScript (js/worker-js.js): comparação, mensagens de erro e isolamento entre testes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { rodarWorkerJS } from "./ajuda.js";

const caso = (entrada_ou_verificacao, esperado) => ({ entrada_ou_verificacao, esperado });

test("texto é comparado sem ligar para acento, maiúsculas, pontuação e espaços", () => {
  const casos = [caso("saudacao()", "Olá, Bia!")];
  for (const devolve of ["Olá, Bia!", "ola bia", "OLA   BIA", "olá bia."]) {
    const r = rodarWorkerJS(`function saudacao() { return ${JSON.stringify(devolve)}; }`, casos);
    assert.equal(r.resultados[0].passou, true, devolve);
  }
  const errado = rodarWorkerJS(`function saudacao() { return "oi Ana"; }`, casos);
  assert.equal(errado.resultados[0].passou, false);
});

test("números, listas e objetos continuam exatos", () => {
  const r = rodarWorkerJS("const x = [1, 2]; const o = { a: 1 };", [caso("x", [1, 2]), caso("o", { a: 1 }), caso("x.length", 3)]);
  assert.deepEqual(r.resultados.map((t) => t.passou), [true, true, false]);
});

test("erro de sintaxe vira uma mensagem só, em português, e nenhum teste roda", () => {
  const r = rodarWorkerJS("function f( {", [caso("f()", 1)]);
  assert.match(r.erroGeral, /Erro de sintaxe/);
  assert.equal(r.resultados, undefined);
});

test("lacuna ___ esquecida tem mensagem própria", () => {
  const r = rodarWorkerJS("const total = ___;", [caso("total", 1)]);
  assert.match(r.resultados[0].erro, /lacuna ___/);
});

test("erros comuns são explicados em português", () => {
  const r = rodarWorkerJS("const a = 1;", [caso("b", 1), caso("a()", 1), caso("(a = 2)", 2)]);
  assert.match(r.resultados[0].erro, /"b" não existe/);
  assert.match(r.resultados[1].erro, /não é uma função/);
  assert.match(r.resultados[2].erro, /const/);
});

test("cada teste roda num escopo novo: um teste não muda o outro", () => {
  const r = rodarWorkerJS("let contador = 0;", [caso("++contador", 1), caso("++contador", 1)]);
  assert.deepEqual(r.resultados.map((t) => t.passou), [true, true]);
});

test("console.log aparece, com limite de linhas", () => {
  const r = rodarWorkerJS('for (let i = 0; i < 500; i++) console.log("linha", i);', [caso("1", 1)]);
  assert.equal(r.logs.length, 50, "uma linha por teste × limite de 50");
  assert.equal(r.logs[0], "linha 0");
});

test("loop infinito não trava: o tempo limite encerra a execução", () => {
  const r = rodarWorkerJS("while (true) {}", [caso("1", 1)], 300);
  assert.equal(r.tempoEsgotado, true);
});
