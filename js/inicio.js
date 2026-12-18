import { carregar, mostrarPlacar, estaConcluido } from "./progresso.js";
import { carregarTrilhas, proximoDesafio, linkDesafio, listaDaTrilha, escaparHtml } from "./desafios.js";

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

  document.getElementById("lista-trilhas").innerHTML = trilhas
    .map((trilha) => {
      const feitos = trilha.desafios.filter((d) => estaConcluido(progresso, d.id)).length;
      const total = trilha.desafios.length;
      const pct = Math.round((feitos / total) * 100);
      return `
        <article class="adesivo trilha" aria-labelledby="trilha-${trilha.id}">
          <h3 id="trilha-${trilha.id}">${escaparHtml(trilha.nome)}</h3>
          <p>${escaparHtml(trilha.descricao)}</p>
          <div>
            <div class="barra" role="progressbar" aria-label="Progresso em ${escaparHtml(trilha.nome)}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${feitos}"><span style="width:${pct}%"></span></div>
            <span class="barra-legenda">${feitos} de ${total} concluídos</span>
          </div>
          <ul class="lista-desafios">${listaDaTrilha(progresso, trilha)}</ul>
        </article>`;
    })
    .join("");
} catch (erro) {
  document.getElementById("lista-trilhas").innerHTML = `<p>${escaparHtml(erro.message)}</p>`;
}
