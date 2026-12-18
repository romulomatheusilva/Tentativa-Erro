// Aula curta antes de um módulo "do zero": explica a ideia com exemplos e leva ao primeiro desafio.

import { mostrarApresentacao, jaViu } from "./apresentacao.js";
import { carregar, mostrarPlacar, estaConcluido } from "./progresso.js";
import { carregarTrilhas, linkDesafio, escaparHtml, formatarEnunciado, estaDominado, trilhaAberta, trilhaRequerida, escolherLinguagemZero } from "./desafios.js";

const cartao = document.getElementById("cartao");
const progresso = carregar();
mostrarPlacar(document.getElementById("placar"), progresso);

const trilhas = await carregarTrilhas();
const id = new URLSearchParams(location.search).get("trilha");
const trilha = trilhas.find((t) => t.id === id && t.aula);

if (!trilha) {
  cartao.innerHTML = `<h1>Aula não encontrada</h1><p><a class="botao botao-principal" href="./#trilhas">Ver as trilhas</a></p>`;
} else {
  document.title = `${trilha.aula.titulo} · tentativa&erro`;
  escolherLinguagemZero(trilha.linguagem);
  const posicao = trilhas.filter((t) => t.area === trilha.area && t.linguagem === trilha.linguagem).indexOf(trilha) + 1;
  const versoes = trilhas.filter((t) => t.aula && t.modulo && t.modulo === trilha.modulo);
  const NOMES = { js: "JavaScript", py: "Python", java: "Java" };
  const troca =
    versoes.length > 1
      ? `<p class="aula-troca">Ver em: ${versoes
          .map((v) =>
            v === trilha
              ? `<strong aria-current="page">${NOMES[v.linguagem] ?? v.linguagem}</strong>`
              : `<a href="aula.html?trilha=${encodeURIComponent(v.id)}">${NOMES[v.linguagem] ?? v.linguagem}</a>`
          )
          .join(" · ")}</p>`
      : "";
  const proximo = trilha.desafios.find((d) => !estaConcluido(progresso, d.id) && !estaDominado(progresso, d.id)) || trilha.desafios[0];
  const aberta = trilhaAberta(progresso, trilha);
  const anterior = trilhaRequerida(trilha);

  const partes = trilha.aula.partes
    .map(
      (p) => `
      <section class="aula-parte">
        ${p.titulo ? `<h2>${escaparHtml(p.titulo)}</h2>` : ""}
        <p>${formatarEnunciado(p.texto)}</p>
        ${p.codigo ? `<pre class="aula-codigo"><code>${escaparHtml(p.codigo)}</code></pre>` : ""}
        ${p.saida ? `<pre class="aula-saida" aria-label="O que aparece na tela"><code>${escaparHtml(p.saida)}</code></pre>` : ""}
      </section>`
    )
    .join("");

  if (trilha.apresentacao && !jaViu(trilha) && aberta) {
    mostrarApresentacao(trilha, trilhas, {
      principal: "Ler a aula",
      secundario: { texto: "Ir direto aos desafios", href: linkDesafio(proximo.id) },
    });
  }

  cartao.innerHTML = `
    <p class="passo">Módulo ${posicao} · ${escaparHtml(trilha.nome)} · ${NOMES[trilha.linguagem] ?? trilha.linguagem}</p>
    <h1>${escaparHtml(trilha.aula.titulo)}</h1>
    ${troca}
    ${partes}
    <div class="acoes">
      ${
        aberta
          ? `<a class="botao botao-principal" href="${linkDesafio(proximo.id)}">${
              proximo === trilha.desafios[0] ? "Começar os desafios" : `Continuar em “${escaparHtml(proximo.titulo)}”`
            }</a>`
          : `<p>Os desafios deste módulo abrem quando você terminar o módulo <strong>${escaparHtml(anterior?.nome ?? "anterior")}</strong>.</p>`
      }
      <a class="botao botao-secundario" href="./#trilhas">Ver as trilhas</a>
    </div>`;
}
