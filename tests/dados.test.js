// Confere o data/desafios.json inteiro: estrutura, dicas e, principalmente, que cada desafio tem solução.
// Para cada desafio de JavaScript, Python e Java: o código inicial NÃO passa e o código da 3ª dica passa.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { lerDesafios, lerTreino, rodarWorkerJS, aplicarFantasma } from "./ajuda.js";
import { criarPython } from "./python.js";
import { criarJava } from "./java.js";

const dados = lerDesafios();
const treino = lerTreino();
const todas = [...dados.trilhas, ...treino];
const todos = todas.flatMap((t) => t.desafios.map((d) => ({ trilha: t, desafio: d })));
const passou = (r) => !r.erroGeral && !r.tempoEsgotado && r.resultados.every((t) => t.passou);

test("ids de trilhas e desafios são únicos", () => {
  const ids = (lista) => lista.filter((x, i) => lista.indexOf(x) !== i);
  assert.deepEqual(ids(todas.map((t) => t.id)), []);
  assert.deepEqual(ids(todos.map((x) => x.desafio.id)), []);
});

test("toda trilha pertence a uma área que existe", () => {
  const areas = new Set(dados.areas.map((a) => a.id));
  for (const t of dados.trilhas) assert.ok(areas.has(t.area), `${t.id}: área ${t.area}`);
});

test("treino: cada módulo tem 20 desafios em JS, Python e Java, ligados a um módulo do zero", () => {
  const zero = dados.trilhas.filter((t) => t.area === "zero");
  for (const t of treino) {
    assert.ok(t.area === "treino" || t.area === "prova", t.id);
    const esperado = t.area === "prova" ? 3 : 20;
    assert.equal(t.desafios.length, esperado, `${t.id}: ${t.desafios.length} desafios`);
    assert.ok(zero.some((z) => z.modulo === t.modulo && z.linguagem === t.linguagem), `${t.id}: sem módulo do zero`);
  }
  // Todo módulo com treino tem a prova nas 3 linguagens
  for (const t of treino.filter((x) => x.area === "treino")) {
    assert.ok(treino.some((p) => p.area === "prova" && p.modulo === t.modulo && p.linguagem === t.linguagem), `${t.id}: sem prova`);
  }
});

test("todo desafio tem enunciado, 3 dicas (a prova não tem), código fantasma e ao menos um teste", () => {
  for (const { trilha, desafio: d } of todos) {
    assert.ok(d.titulo && d.enunciado, d.id);
    assert.equal(d.dicas.length, trilha.area === "prova" ? 0 : 3, `${d.id}: número de dicas`);
    assert.ok(d.codigo_fantasma, `${d.id}: sem código fantasma`);
    assert.ok(d.casos_teste.length > 0, `${d.id}: sem testes`);
    assert.ok(d.xp > 0, `${d.id}: sem XP`);
  }
});

const linguagem = (t) => t.linguagem || t.id;

test("JavaScript: código inicial falha e a solução da 3ª dica passa", async (t) => {
  for (const { trilha, desafio: d } of todos.filter((x) => linguagem(x.trilha) === "js")) {
    await t.test(`${trilha.id} / ${d.id}`, () => {
      assert.equal(passou(rodarWorkerJS(d.codigo_inicial, d.casos_teste, 1000)), false, "o código inicial já passa");
      const r = rodarWorkerJS(aplicarFantasma(d), d.casos_teste, 1000);
      assert.ok(passou(r), JSON.stringify(r));
    });
  }
});

const python = criarPython();
after(() => python.encerrar());

test("Python: código inicial falha e a solução da 3ª dica passa", { timeout: 120000 }, async (t) => {
  for (const { trilha, desafio: d } of todos.filter((x) => linguagem(x.trilha) === "py")) {
    await t.test(`${trilha.id} / ${d.id}`, async () => {
      assert.equal(passou(await python.rodar(d.codigo_inicial, d.casos_teste)), false, "o código inicial já passa");
      const r = await python.rodar(aplicarFantasma(d), d.casos_teste);
      assert.ok(passou(r), JSON.stringify(r));
    });
  }
});

const java = criarJava();
after(() => java.encerrar());

test("Java: código inicial falha e a solução da 3ª dica passa", { timeout: 300000 }, async (t) => {
  for (const { trilha, desafio: d } of todos.filter((x) => linguagem(x.trilha) === "java")) {
    await t.test(`${trilha.id} / ${d.id}`, async () => {
      assert.equal(passou(await java.rodar(d.codigo_inicial, d.casos_teste)), false, "o código inicial já passa");
      const r = await java.rodar(aplicarFantasma(d), d.casos_teste);
      assert.ok(passou(r), JSON.stringify(r));
    });
  }
});
