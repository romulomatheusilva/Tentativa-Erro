// Aba de treino: a mesma grade de 9 cards do Comece do zero.
// Cards 1 a 8: módulos com 20 desafios cada, todos abertos. Card 9: a prova final.
import { carregar, mostrarPlacar, estaConcluido } from "./progresso.js";
import {
  carregarTrilhas,
  carregarTreino,
  modulosDoTreino,
  areas,
  linkDesafio,
  escaparHtml,
  linguagemZero,
  escolherLinguagemZero,
} from "./desafios.js";
import { marcarCarrossel } from "./carrossel.js";

const progresso = carregar();
mostrarPlacar(document.getElementById("placar"), progresso);

const POR_SESSAO = 3;
const caixa = document.getElementById("treino");
let sessaoAberta = 0;

try {
  const prontos = await modulosDoTreino();
  for (const m of prontos) await carregarTreino(m);
  const trilhas = await carregarTrilhas();
  const zero = areas().find((a) => a.id === "zero");
  const linguas = zero.linguagens.filter((l) => !l.em_breve);
  let lingua = linguas.some((l) => l.id === linguagemZero()) ? linguagemZero() : linguas[0].id;

  const num = (n) => `<span class="modulo-num">Módulo ${String(n).padStart(2, "0")}</span>`;

  const cartaoTreino = (modulo, n) => {
    const treino = trilhas.find((t) => t.area === "treino" && t.modulo === modulo.modulo && t.linguagem === lingua);
    if (!treino) {
      return `
        <article class="adesivo trilha modulo em-breve" aria-labelledby="treino-${modulo.id}">
          <span class="selo-em-breve" aria-hidden="true">Em breve</span>
          ${num(n)}<h4 id="treino-${modulo.id}">${escaparHtml(modulo.nome)}<span class="sr-only"> (em breve)</span></h4>
          <p class="trilha-sub">${escaparHtml(modulo.subtitulo)}</p>
          <p class="barra-legenda">Estamos preparando os 20 desafios.</p>
        </article>`;
    }
    const total = treino.desafios.length;
    const feitos = treino.desafios.filter((d) => estaConcluido(progresso, d.id)).length;
    const completo = feitos === total;
    const proximo = treino.desafios.find((d) => !estaConcluido(progresso, d.id)) || treino.desafios[0];
    const nome = escaparHtml(treino.nome);
    const verbo = completo ? "Treinar de novo" : feitos === 0 ? "Treinar" : "Continuar";
    return `
        <article class="adesivo trilha modulo treino${completo ? " concluida" : ""}" aria-labelledby="treino-${treino.id}">
          ${completo ? '<span class="selo-concluida" aria-hidden="true">✓ 20 de 20</span>' : ""}
          <div class="trilha-cabeca">${num(n)}
            <h4 id="treino-${treino.id}">${nome}</h4>
          </div>
          <p class="trilha-sub">${escaparHtml(treino.subtitulo)}</p>
          <div>
            <div class="barra" role="progressbar" aria-label="Treino de ${nome}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${feitos}"><span style="width:${Math.round((feitos / total) * 100)}%"></span></div>
            <span class="barra-legenda">${feitos} de ${total} feitos</span>
          </div>
          <div class="treino-acoes">
            <a class="botao botao-principal botao-pequeno" href="${linkDesafio(proximo.id)}" aria-label="${verbo}: treino de ${nome}">${verbo}</a>
            <span class="botao botao-pequeno botao-desligado" aria-disabled="true" title="A prova chega na próxima atualização">Estou pronto <span class="sr-only">(prova em breve)</span></span>
          </div>
        </article>`;
  };

  const cartaoProva = (n) => `
        <article class="adesivo trilha modulo prova em-breve" aria-labelledby="treino-prova">
          <span class="selo-em-breve" aria-hidden="true">Em breve</span>
          ${num(n)}<h4 id="treino-prova">Prova final<span class="sr-only"> (em breve)</span></h4>
          <p class="trilha-sub">3 questões, sem dicas</p>
          <p class="barra-legenda">Uma fácil, uma média e uma difícil, de cada módulo. Você tem 3 envios por questão e, se parar no meio, continua de onde parou.</p>
        </article>`;

  const desenhar = () => {
    // Os 8 primeiros módulos do zero (o 9º, Hackathon, dá lugar à prova)
    const modulos = trilhas
      .filter((t) => t.area === "zero" && t.linguagem === lingua)
      .sort((a, b) => a.ordem - b.ordem)
      .slice(0, 8);
    const cards = [...modulos.map((m, i) => cartaoTreino(m, i + 1)), cartaoProva(9)];
    const abas = zero.sessoes
      .map(
        (nome, k) => `<button type="button" role="tab" class="aba-sessao" id="aba-treino-${k}" data-sessao="${k}"
          aria-selected="${k === sessaoAberta}" aria-controls="painel-treino-${k}" tabindex="${k === sessaoAberta ? 0 : -1}">Sessão ${k + 1} · ${escaparHtml(nome)}</button>`
      )
      .join("");
    const paineis = zero.sessoes
      .map(
        (_, k) => `<div role="tabpanel" class="painel-sessao" id="painel-treino-${k}" aria-labelledby="aba-treino-${k}"${k === sessaoAberta ? "" : " hidden"}>
          <div class="trilhas trilhas-3" data-carrossel data-rotulo="os módulos da sessão ${k + 1}">${cards.slice(k * POR_SESSAO, (k + 1) * POR_SESSAO).join("")}</div>
        </div>`
      )
      .join("");
    caixa.innerHTML = `
      <div class="area-bloco" data-area="treino">
        <div class="area-cabeca">
          <div class="seletor-lingua" role="group" aria-label="Linguagem do treino">
            ${linguas.map((l) => `<button type="button" class="lingua" data-lingua="${l.id}" aria-pressed="${l.id === lingua}">${escaparHtml(l.nome)}</button>`).join("")}
          </div>
        </div>
        <div class="abas-sessao" role="tablist" aria-label="Sessões">${abas}</div>
        ${paineis}
      </div>`;
    caixa.querySelectorAll("[data-carrossel]").forEach((lista) => marcarCarrossel(lista, lista.dataset.rotulo));
  };

  const abrirSessao = (k, focar = false) => {
    sessaoAberta = k;
    caixa.querySelectorAll("[data-sessao]").forEach((a) => {
      const ativa = Number(a.dataset.sessao) === k;
      a.setAttribute("aria-selected", String(ativa));
      a.tabIndex = ativa ? 0 : -1;
      const painel = document.getElementById(a.getAttribute("aria-controls"));
      painel.hidden = !ativa;
      if (ativa) {
        painel.classList.add("aparece");
        if (focar) a.focus();
      }
    });
  };

  caixa.addEventListener("click", (e) => {
    const aba = e.target.closest("[data-sessao]");
    if (aba) return abrirSessao(Number(aba.dataset.sessao));
    const botao = e.target.closest("[data-lingua]");
    if (!botao) return;
    lingua = botao.dataset.lingua;
    escolherLinguagemZero(lingua);
    desenhar();
    caixa.querySelector(`[data-lingua="${lingua}"]`).focus();
  });
  caixa.addEventListener("keydown", (e) => {
    const aba = e.target.closest("[data-sessao]");
    if (!aba || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const n = zero.sessoes.length;
    abrirSessao((Number(aba.dataset.sessao) + (e.key === "ArrowRight" ? 1 : n - 1)) % n, true);
  });

  desenhar();
} catch (erro) {
  caixa.innerHTML = `<p>${escaparHtml(erro.message)}</p>`;
}
