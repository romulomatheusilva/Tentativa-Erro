// O documento que vai para o iframe do HTML/CSS do aluno (js/executores.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { montarDocumento } from "../js/executores.js";

test("o iframe do aluno não pode buscar nada na internet", () => {
  const doc = montarDocumento({ html: "<h1>oi</h1>", css: "h1{color:red}" });
  const csp = doc.match(/Content-Security-Policy" content="([^"]+)"/)?.[1];
  assert.ok(csp, "falta a política de conteúdo");
  assert.match(csp, /default-src 'none'/);
  assert.doesNotMatch(csp, /script-src/, "nenhum script liberado");
  assert.ok(doc.indexOf("Content-Security-Policy") < doc.indexOf("h1{color:red}"), "a política vem antes do CSS do aluno");
});

test("HTML e CSS do aluno entram no documento", () => {
  const doc = montarDocumento({ html: "<p>Olá</p>", css: "p{margin:0}" });
  assert.match(doc, /<body><p>Olá<\/p><\/body>/);
  assert.match(doc, /<style>p\{margin:0\}<\/style>/);
});
