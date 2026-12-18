// Ordem e desbloqueio das trilhas (js/desafios.js), usando o data/desafios.json de verdade.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { instalarLocalStorage, instalarFetch } from "./ajuda.js";

const armazenamento = instalarLocalStorage();
instalarFetch();
const D = await import("../js/desafios.js");
const P = await import("../js/progresso.js");
const trilhas = await D.carregarTrilhas();
const porId = (id) => trilhas.find((t) => t.id === id);
const concluirTrilha = (p, trilha) => trilha.desafios.forEach((d) => P.registrarConclusao(p, d));

beforeEach(() => armazenamento.clear());

test("trilhas e desafios chegam ordenados", () => {
  const ordens = trilhas.map((t) => t.ordem);
  assert.deepEqual(ordens, [...ordens].sort((a, b) => a - b));
  for (const t of trilhas) {
    const o = t.desafios.map((d) => d.ordem);
    assert.deepEqual(o, [...o].sort((a, b) => a - b), t.id);
  }
});

test("dentro da trilha, só o primeiro desafio começa liberado", () => {
  const p = P.carregar();
  const trilha = porId("js");
  assert.equal(D.estaLiberado(p, trilha, 0), true);
  assert.equal(D.estaLiberado(p, trilha, 1), false);
  P.registrarConclusao(p, trilha.desafios[0]);
  assert.equal(D.estaLiberado(p, trilha, 1), true);
  assert.equal(D.estaLiberado(p, trilha, 2), false);
});

test("trilha que requer outra só abre quando a anterior termina", () => {
  const p = P.carregar();
  const comRequisito = trilhas.filter((t) => t.requer);
  assert.ok(comRequisito.length > 0);
  for (const t of comRequisito) {
    assert.equal(D.trilhaAberta(p, t), false, `${t.id} deveria começar trancada`);
    assert.equal(D.estaLiberado(p, t, 0), false);
  }
  const inter = porId("py-inter");
  concluirTrilha(p, porId(inter.requer));
  assert.equal(D.trilhaAberta(p, inter), true);
  assert.equal(D.trilhaCompleta(p, porId(inter.requer)), true);
});

test("todo requisito aponta para uma trilha que existe, sem ciclos", () => {
  for (const t of trilhas) {
    const vistos = new Set();
    let atual = t;
    while (atual.requer) {
      assert.ok(!vistos.has(atual.id), `ciclo em ${t.id}`);
      vistos.add(atual.id);
      atual = porId(atual.requer);
      assert.ok(atual, `${t.id} requer uma trilha que não existe`);
    }
  }
});

test("desafio dominado no teste de nível libera o seguinte e abre a trilha", () => {
  const p = P.carregar();
  const avanc = porId("py-avanc");
  P.registrarNivelamento(p, { nivelDeclarado: "x", acertos: {}, dominados: [avanc.desafios[0].id] });
  assert.equal(D.trilhaAberta(p, avanc), true);
  assert.equal(D.estaLiberado(p, avanc, 1), true);
});

test("próximo desafio segue a trilha atual e depois o nível seguinte", () => {
  const p = P.carregar();
  const py = porId("py");
  assert.equal(D.proximoDesafio(p, trilhas, "py").id, py.desafios[0].id);
  concluirTrilha(p, py);
  assert.equal(D.proximoDesafio(p, trilhas, "py").id, porId("py-inter").desafios[0].id);
});

test("no Comece do zero, o próximo desafio respeita a linguagem escolhida", () => {
  const p = P.carregar();
  D.escolherLinguagemZero("js");
  const prox = D.proximoDesafio(p, trilhas);
  const trilha = trilhas.find((t) => t.desafios.some((d) => d.id === prox.id));
  assert.ok(trilha.area !== "zero" || trilha.linguagem === "js");
  assert.equal(D.linguagemZero(), "js");
});

test("tudo concluído: não há próximo desafio", () => {
  const p = P.carregar();
  trilhas.forEach((t) => concluirTrilha(p, t));
  assert.equal(D.proximoDesafio(p, trilhas), null);
});

test("textos do JSON são escapados antes de virar HTML", () => {
  assert.equal(D.escaparHtml('<img src=x onerror="alert(1)">'), "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  assert.equal(D.formatarEnunciado("use `<b>` e **isso**"), "use <code>&lt;b&gt;</code> e <strong>isso</strong>");
  assert.match(D.linkDesafio('a"b'), /a%22b/);
});
