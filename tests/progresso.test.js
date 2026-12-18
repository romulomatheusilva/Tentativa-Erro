// XP, nível, sequência de dias e o progresso salvo no navegador (js/progresso.js).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { instalarLocalStorage } from "./ajuda.js";

const armazenamento = instalarLocalStorage();
const P = await import("../js/progresso.js");
const CHAVE = "tentativa-e-erro:progresso";
const desafio = { id: "teste-1", xp: 30 };

beforeEach(() => armazenamento.clear());

test("começa vazio quando não há nada salvo", () => {
  const p = P.carregar();
  assert.equal(p.xp, 0);
  assert.deepEqual(p.concluidos, {});
  assert.equal(P.nivelDe(p.xp).nivel, 1);
});

test("progresso corrompido ou de outra versão não quebra a página: volta ao vazio", () => {
  localStorage.setItem(CHAVE, "{isso não é json");
  assert.equal(P.carregar().xp, 0);
  localStorage.setItem(CHAVE, JSON.stringify({ versao: 99, xp: 500 }));
  assert.equal(P.carregar().xp, 0);
});

test("sem localStorage (modo privado bloqueado) carregar e salvar não lançam erro", () => {
  const original = globalThis.localStorage;
  globalThis.localStorage = {
    getItem() { throw new Error("bloqueado"); },
    setItem() { throw new Error("bloqueado"); },
  };
  try {
    const p = P.carregar();
    assert.doesNotThrow(() => P.salvar(p));
  } finally {
    globalThis.localStorage = original;
  }
});

test("concluir um desafio dá XP, salva e sobrevive a recarregar a página", () => {
  const p = P.carregar();
  const r = P.registrarConclusao(p, desafio, new Date(2026, 11, 18, 10));
  assert.equal(r.primeiraVez, true);
  assert.equal(r.xpGanho, 30);
  const recarregado = P.carregar();
  assert.equal(recarregado.xp, 30);
  assert.ok(P.estaConcluido(recarregado, "teste-1"));
});

test("XP só conta na primeira vez que o desafio é concluído", () => {
  const p = P.carregar();
  P.registrarConclusao(p, desafio);
  const r = P.registrarConclusao(p, desafio);
  assert.equal(r.primeiraVez, false);
  assert.equal(r.xpGanho, 0);
  assert.equal(p.xp, 30);
});

test("dicas são de graça, mas ficam registradas", () => {
  const p = P.carregar();
  assert.equal(P.abrirDica(p, desafio.id, 3), 1);
  P.abrirDica(p, desafio.id, 3);
  P.abrirDica(p, desafio.id, 3);
  assert.equal(P.abrirDica(p, desafio.id, 3), 3, "não passa do total de dicas");
  const r = P.registrarConclusao(p, desafio);
  assert.equal(r.xpGanho, 30);
  assert.equal(r.usouDica, true);
});

test("fórmula de nível: o nível N pede 100 × N XP para subir", () => {
  assert.deepEqual(P.nivelDe(0), { nivel: 1, xpNoNivel: 0, xpParaProximo: 100 });
  assert.equal(P.nivelDe(99).nivel, 1);
  assert.equal(P.nivelDe(100).nivel, 2);
  assert.equal(P.nivelDe(299).nivel, 2);
  assert.equal(P.nivelDe(300).nivel, 3);
  assert.deepEqual(P.nivelDe(350), { nivel: 3, xpNoNivel: 50, xpParaProximo: 300 });
});

test("avisa quando o aluno sobe de nível", () => {
  const p = P.carregar();
  p.xp = 90;
  const r = P.registrarConclusao(p, { id: "x", xp: 20 });
  assert.equal(r.subiuNivel, true);
  assert.equal(r.nivel, 2);
});

test("sequência cresce em dias seguidos e zera quando o aluno pula um dia", () => {
  const p = P.carregar();
  P.registrarConclusao(p, { id: "a", xp: 10 }, new Date(2026, 11, 16, 9));
  P.registrarConclusao(p, { id: "b", xp: 10 }, new Date(2026, 11, 17, 22));
  P.registrarConclusao(p, { id: "c", xp: 10 }, new Date(2026, 11, 17, 23)); // mesmo dia não conta duas vezes
  assert.equal(p.sequencia_dias, 2);
  assert.equal(P.sequenciaAtual(p, new Date(2026, 11, 18)), 2, "ontem ainda vale");
  assert.equal(P.sequenciaAtual(p, new Date(2026, 11, 19)), 0, "pulou um dia");
  P.registrarConclusao(p, { id: "d", xp: 10 }, new Date(2026, 11, 20));
  assert.equal(p.sequencia_dias, 1);
});

test("falhas contam tentativas por desafio", () => {
  const p = P.carregar();
  P.registrarFalha(p, "a");
  assert.equal(P.registrarFalha(p, "a"), 2);
  assert.equal(P.carregar().falhas.a, 2);
});

test("teste de nível substitui os desafios dominados anteriores", () => {
  const p = P.carregar();
  P.registrarNivelamento(p, { nivelDeclarado: "basico", acertos: { js: 1 }, dominados: ["a", "b"] });
  P.registrarNivelamento(p, { nivelDeclarado: "basico", acertos: { js: 1 }, dominados: ["c"] });
  assert.deepEqual(P.carregar().dominados, { c: true });
});
