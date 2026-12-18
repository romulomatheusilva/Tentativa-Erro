import { carregar, mostrarPlacar, estaConcluido } from "./progresso.js";
import {
  carregarTrilhas,
  areas,
  proximoDesafio,
  linkDesafio,
  listaDaTrilha,
  escaparHtml,
  trilhaCompleta,
  trilhaAberta,
  trilhaRequerida,
} from "./desafios.js";

const progresso = carregar();
mostrarPlacar(document.getElementById("placar"), progresso);

try {
  const trilhas = await carregarTrilhas();

  const proximo = proximoDesafio(progresso, trilhas);
  const comecar = document.getElementById("comecar");
  const jaComecou = Object.keys(progresso.concluidos).length > 0;
  if (!jaComecou && !progresso.nivelamento) {
    // Primeira visita: passa pelo teste de nível (que pode ser pulado)
    comecar.href = "nivelamento.html";
  } else if (proximo) {
    comecar.href = linkDesafio(proximo.id);
    comecar.textContent = "Continuar de onde parei";
  }

  const cartao = (trilha) => {
    const feitos = trilha.desafios.filter((d) => estaConcluido(progresso, d.id)).length;
    const total = trilha.desafios.length;
    const pct = Math.round((feitos / total) * 100);
    const completa = trilhaCompleta(progresso, trilha);
    const aberta = trilhaAberta(progresso, trilha);
    const nome = trilha.rotulo || trilha.nome;
    const anterior = trilhaRequerida(trilha);
    const classe = completa ? " concluida" : !aberta ? " trancada" : "";
    const legenda = completa
      ? "Trilha concluída!"
      : !aberta
        ? `Abre quando você terminar o ${escaparHtml((anterior.rotulo || anterior.nome).toLowerCase())}.`
        : `${feitos} de ${total} concluídos`;
    return `
        <article class="adesivo trilha${classe}" aria-labelledby="trilha-${trilha.id}">
          ${completa ? '<span class="selo-concluida" aria-hidden="true">✓ Concluída</span>' : ""}
          <h4 id="trilha-${trilha.id}">${escaparHtml(nome)}${completa ? '<span class="sr-only"> (concluída)</span>' : ""}</h4>
          <p>${escaparHtml(trilha.descricao)}</p>
          <div>
            <div class="barra" role="progressbar" aria-label="Progresso em ${escaparHtml(trilha.nome)}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${feitos}"><span style="width:${pct}%"></span></div>
            <span class="barra-legenda">${legenda}</span>
          </div>
          <ul class="lista-desafios">${listaDaTrilha(progresso, trilha)}</ul>
        </article>`;
  };

  const blocos = areas().map((area) => {
    const daArea = trilhas.filter((t) => t.area === area.id);
    const cartoes = area.em_breve
      ? `<article class="adesivo trilha em-breve" aria-labelledby="trilha-${area.id}">
          <span class="selo-em-breve" aria-hidden="true">Em breve</span>
          <h4 id="trilha-${area.id}">Primeiros passos em ${escaparHtml(area.nome)}<span class="sr-only"> (em breve)</span></h4>
          <p>${escaparHtml(area.descricao)}</p>
          <p class="barra-legenda">Estamos preparando os desafios.</p>
        </article>`
      : daArea.map(cartao).join("");
    const completa = daArea.length > 0 && daArea.every((t) => trilhaCompleta(progresso, t));
    return `
      <div class="area-bloco${area.em_breve ? " area-em-breve" : ""}">
        <div class="area-cabeca">
          <h3 class="area-titulo">${escaparHtml(area.nome)}${completa ? ' <span class="selo-concluida">✓ Área concluída</span>' : ""}</h3>
          ${area.em_breve ? "" : `<p>${escaparHtml(area.descricao)}</p>`}
        </div>
        <div class="trilhas" data-carrossel="${escaparHtml(area.nome)}">${cartoes}</div>
      </div>`;
  });
  document.getElementById("lista-trilhas").innerHTML = blocos.join("");
  document.querySelectorAll("[data-carrossel]").forEach((lista) => marcarCarrossel(lista, `as trilhas de ${lista.dataset.carrossel}`));
} catch (erro) {
  document.getElementById("lista-trilhas").innerHTML = `<p>${escaparHtml(erro.message)}</p>`;
}

// No celular os cards rolam para o lado: mostra "deslize" e bolinhas de posição.
function marcarCarrossel(lista, rotulo) {
  const itens = [...lista.children];
  if (itens.length < 2) return;
  const aviso = document.createElement("div");
  aviso.className = "rolar-dica";
  aviso.innerHTML = `<span>Deslize para ver ${rotulo} →</span><span class="pontos" aria-hidden="true">${itens.map(() => "<span></span>").join("")}</span>`;
  lista.before(aviso);
  const pontos = [...aviso.querySelectorAll(".pontos span")];
  const atualizar = () => {
    const largura = itens[0].getBoundingClientRect().width || 1;
    const i = Math.min(itens.length - 1, Math.round(lista.scrollLeft / largura));
    pontos.forEach((p, j) => p.classList.toggle("ativo", j === i));
  };
  lista.addEventListener("scroll", atualizar, { passive: true });
  atualizar();
}

marcarCarrossel(document.querySelector(".passos"), "os passos");
