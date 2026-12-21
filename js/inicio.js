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
  estaDominado,
  linguagemZero,
  escolherLinguagemZero,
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

  // travaSessao: texto de quando a sessão do módulo ainda está trancada (Comece do zero)
  const cartao = (trilha, travaSessao = null) => {
    const feitos = trilha.desafios.filter((d) => estaConcluido(progresso, d.id)).length;
    const total = trilha.desafios.length;
    const pct = Math.round((feitos / total) * 100);
    const completa = trilhaCompleta(progresso, trilha);
    const comecou = trilha.desafios.some((d) => estaConcluido(progresso, d.id) || estaDominado(progresso, d.id));
    // Quem já começou um módulo continua com ele aberto, mesmo que a sessão dele esteja trancada
    const trancadaPelaSessao = Boolean(travaSessao) && !comecou;
    const aberta = !trancadaPelaSessao && trilhaAberta(progresso, trilha);
    const nome = trilha.rotulo || trilha.nome;
    const anterior = trilhaRequerida(trilha);
    const classe = completa ? " concluida" : !aberta ? " trancada" : "";
    const legenda = completa
      ? "Trilha concluída!"
      : !aberta
        ? trancadaPelaSessao
          ? travaSessao
          : trilha.area === "zero"
          ? `Abre quando você terminar o módulo ${escaparHtml(anterior.nome)}.`
          : `Abre quando você terminar o ${escaparHtml((anterior.rotulo || anterior.nome).toLowerCase())}.`
        : `${feitos} de ${total} concluídos`;
    // Botão para entrar direto no próximo desafio da trilha
    const proximoDaTrilha = trilha.desafios.find((d) => !estaConcluido(progresso, d.id) && !estaDominado(progresso, d.id)) || trilha.desafios[0];
    const nomeEsc = escaparHtml(trilha.nome);
    const botaoTrilha = !aberta
      ? `<span class="play-trilha play-trancado" aria-hidden="true">🔒</span>`
      : completa
        ? `<a class="play-trilha play-feito" href="${linkDesafio(trilha.desafios[0].id)}" aria-label="Praticar ${nomeEsc} de novo" title="Praticar de novo"><span aria-hidden="true">↺</span></a>`
        : `<a class="play-trilha" href="${linkDesafio(proximoDaTrilha.id)}" aria-label="${feitos === 0 ? "Começar" : "Continuar"} ${nomeEsc}" title="${feitos === 0 ? "Começar" : "Continuar"}"><span aria-hidden="true">▶</span></a>`;
    return `
        <article class="adesivo trilha${classe}" aria-labelledby="trilha-${trilha.id}">
          ${completa ? '<span class="selo-concluida" aria-hidden="true">✓ Concluída</span>' : ""}
          <div class="trilha-cabeca">
            <h4 id="trilha-${trilha.id}">${escaparHtml(nome)}${completa ? '<span class="sr-only"> (concluída)</span>' : ""}</h4>
            ${botaoTrilha}
          </div>
          ${trilha.subtitulo ? `<p class="trilha-sub">${escaparHtml(trilha.subtitulo)}</p>` : ""}
          <p>${escaparHtml(trilha.descricao)}</p>
          <div>
            <div class="barra" role="progressbar" aria-label="Progresso em ${escaparHtml(trilha.nome)}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${feitos}"><span style="width:${pct}%"></span></div>
            <span class="barra-legenda">${legenda}</span>
          </div>
          ${trilha.aula ? `<a class="link-aula" href="aula.html?trilha=${encodeURIComponent(trilha.id)}">Ler a aula antes →</a>` : ""}
          <ul class="lista-desafios">${listaDaTrilha(progresso, trilha)}</ul>
        </article>`;
  };
  const emBreve = (titulo, descricao, chave, subtitulo = "") => `
        <article class="adesivo trilha em-breve" aria-labelledby="trilha-${chave}">
          <span class="selo-em-breve" aria-hidden="true">Em breve</span>
          <h4 id="trilha-${chave}">${escaparHtml(titulo)}<span class="sr-only"> (em breve)</span></h4>
          ${subtitulo ? `<p class="trilha-sub">${escaparHtml(subtitulo)}</p>` : ""}
          <p>${escaparHtml(descricao)}</p>
          <p class="barra-legenda">Estamos preparando os desafios.</p>
        </article>`;

  const NOMES_LINGUA = { js: "JavaScript", py: "Python", java: "Java" };
  const POR_SESSAO = 3;
  const sessaoEscolhida = {}; // área -> índice da aba aberta (enquanto a página estiver aberta)

  // Comece do zero: card compacto, com o número do módulo, para as 3 sessões caberem numa tela
  const cartaoModulo = (trilha, n, travaSessao) => {
    const html = cartao(trilha, travaSessao);
    return html
      .replace('class="adesivo trilha', 'class="adesivo trilha modulo')
      .replace('<div class="trilha-cabeca">', `<div class="trilha-cabeca"><span class="modulo-num">Módulo ${String(n).padStart(2, "0")}</span>`)
      .replace(/<p>[^<]*<\/p>\s*<div>\s*<div class="barra"/, '<div>\n            <div class="barra"');
  };
  const emBreveModulo = (m, chave, n) =>
    emBreve(m.nome, m.descricao, chave, m.subtitulo)
      .replace('class="adesivo trilha em-breve"', 'class="adesivo trilha modulo em-breve"')
      .replace(`<h4 id="trilha-${chave}">`, `<span class="modulo-num">Módulo ${String(n).padStart(2, "0")}</span><h4 id="trilha-${chave}">`);

  /** Uma sessão está aberta quando todos os módulos prontos da sessão anterior foram concluídos. */
  const sessaoAberta = (sessoes, k) =>
    k === 0 || sessoes[k - 1].every((item) => !item.trilha || trilhaCompleta(progresso, item.trilha) || item.trilha.desafios.every((d) => estaDominado(progresso, d.id)));

  const desenharSessoes = (area, itens, lingua) => {
    const sessoes = area.sessoes.map((_, k) => itens.slice(k * POR_SESSAO, (k + 1) * POR_SESSAO));
    // Abre na sessão do próximo módulo a fazer, a menos que a pessoa já tenha escolhido outra
    const atual = sessoes.findIndex((s) => s.some((item) => item.trilha && !trilhaCompleta(progresso, item.trilha)));
    const aberta = sessaoEscolhida[area.id] ?? Math.max(atual, 0);
    const abas = area.sessoes
      .map((nome, k) => {
        const livre = sessaoAberta(sessoes, k);
        return `<button type="button" role="tab" class="aba-sessao${livre ? "" : " trancada"}" id="aba-${area.id}-${k}" data-sessao="${k}"
          aria-selected="${k === aberta}" aria-controls="painel-${area.id}-${k}" tabindex="${k === aberta ? 0 : -1}">
          ${livre ? "" : '<span aria-hidden="true">🔒</span> '}Sessão ${k + 1} · ${escaparHtml(nome)}${livre ? "" : '<span class="sr-only"> (trancada)</span>'}</button>`;
      })
      .join("");
    const paineis = sessoes
      .map((s, k) => {
        const aviso = sessaoAberta(sessoes, k)
          ? ""
          : `<p class="aviso-sessao">Termine os módulos da sessão ${k} para liberar esta sessão. Dá pra espiar o que vem por aí.</p>`;
        return `<div role="tabpanel" class="painel-sessao" id="painel-${area.id}-${k}" aria-labelledby="aba-${area.id}-${k}"${k === aberta ? "" : " hidden"}>
          ${aviso}
          <div class="trilhas trilhas-3" data-carrossel="${escaparHtml(`${NOMES_LINGUA[lingua] || area.nome}, sessão ${k + 1}`)}" data-rotulo="os módulos da sessão ${k + 1}">${s
            .map((item) => item.html(sessaoAberta(sessoes, k) ? null : `Abre quando você terminar a sessão ${k}.`))
            .join("")}</div>
        </div>`;
      })
      .join("");
    return `<div class="abas-sessao" role="tablist" aria-label="Sessões">${abas}</div>${paineis}`;
  };
  const desenharArea = (area) => {
    // "Comece do zero" deixa escolher a linguagem; as outras áreas mostram tudo
    const lingua = area.linguagens ? linguagemZero() : null;
    const daArea = trilhas.filter((t) => t.area === area.id && (!lingua || t.linguagem === lingua));
    // Módulos prontos e módulos "em breve" entram juntos, na ordem do campo ordem
    const itens = [
      ...daArea.map((t) => ({ ordem: t.ordem, trilha: t, html: () => cartao(t) })),
      ...(area.modulos_em_breve || []).map((m, i) => ({
        ordem: m.ordem ?? Infinity,
        html: () => emBreve(m.nome, m.descricao, `${area.id}-breve-${i}`, m.subtitulo),
        modulo: m,
        chave: `${area.id}-breve-${i}`,
      })),
    ].sort((a, b) => a.ordem - b.ordem);
    if (area.sessoes) {
      itens.forEach((item, i) => {
        item.html = item.trilha ? (trava) => cartaoModulo(item.trilha, i + 1, trava) : () => emBreveModulo(item.modulo, item.chave, i + 1);
      });
    }
    const cartoes = area.em_breve
      ? emBreve(`Primeiros passos em ${area.nome}`, area.descricao, area.id)
      : itens.map((item) => item.html()).join("");
    const completa = daArea.length > 0 && daArea.every((t) => trilhaCompleta(progresso, t));
    const seletor = area.linguagens
      ? `<div class="seletor-lingua" role="group" aria-label="Linguagem dos módulos">
          ${area.linguagens
            .map((l) =>
              l.em_breve
                ? `<button type="button" class="lingua trancada" data-lingua="${l.id}" aria-disabled="true"><span aria-hidden="true">🔒</span> ${escaparHtml(l.nome)}<span class="sr-only"> (em breve)</span></button>`
                : `<button type="button" class="lingua" data-lingua="${l.id}" aria-pressed="${l.id === lingua}">${escaparHtml(l.nome)}</button>`
            )
            .join("")}
        </div>
        <p class="aviso-lingua" data-aviso-lingua aria-live="polite"></p>`
      : "";
    return `
      <div class="area-bloco${area.em_breve ? " area-em-breve" : ""}" data-area="${area.id}">
        <div class="area-cabeca">
          <h3 class="area-titulo">${escaparHtml(area.nome)}${completa ? ' <span class="selo-concluida">✓ Área concluída</span>' : ""}</h3>
          ${area.em_breve ? "" : `<p>${escaparHtml(area.descricao)}</p>`}
          ${seletor}
        </div>
        ${area.sessoes ? desenharSessoes(area, itens, lingua) : `<div class="trilhas" data-carrossel="${escaparHtml(lingua ? NOMES_LINGUA[lingua] : area.nome)}">${cartoes}</div>`}
      </div>`;
  };
  document.getElementById("lista-trilhas").innerHTML = areas().map(desenharArea).join("");
  document.querySelectorAll("[data-carrossel]").forEach((lista) => marcarCarrossel(lista, lista.dataset.rotulo || `as trilhas de ${lista.dataset.carrossel}`));

  // Abas das sessões em "Comece do zero"
  const abrirSessao = (aba) => {
    const bloco = aba.closest("[data-area]");
    sessaoEscolhida[bloco.dataset.area] = Number(aba.dataset.sessao);
    bloco.querySelectorAll("[data-sessao]").forEach((a) => {
      const ativa = a === aba;
      a.setAttribute("aria-selected", String(ativa));
      a.tabIndex = ativa ? 0 : -1;
      const painel = document.getElementById(a.getAttribute("aria-controls"));
      painel.hidden = !ativa;
      if (ativa) painel.classList.add("aparece");
    });
  };
  document.getElementById("lista-trilhas").addEventListener("keydown", (e) => {
    const aba = e.target.closest("[data-sessao]");
    if (!aba || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
    const todas = [...aba.parentElement.querySelectorAll("[data-sessao]")];
    const proxima = todas[(todas.indexOf(aba) + (e.key === "ArrowRight" ? 1 : todas.length - 1)) % todas.length];
    abrirSessao(proxima);
    proxima.focus();
  });

  // Troca de linguagem em "Comece do zero"
  document.getElementById("lista-trilhas").addEventListener("click", (e) => {
    const aba = e.target.closest("[data-sessao]");
    if (aba) {
      abrirSessao(aba);
      return;
    }
    const botao = e.target.closest("[data-lingua]");
    if (!botao) return;
    const bloco = botao.closest("[data-area]");
    const area = areas().find((a) => a.id === bloco.dataset.area);
    const escolhida = area.linguagens.find((l) => l.id === botao.dataset.lingua);
    if (escolhida.em_breve) {
      bloco.querySelector("[data-aviso-lingua]").textContent = `${escolhida.nome} ainda está trancado. Os módulos chegam em breve.`;
      return;
    }
    escolherLinguagemZero(escolhida.id);
    const novo = document.createElement("div");
    novo.innerHTML = desenharArea(area);
    const blocoNovo = novo.firstElementChild;
    bloco.replaceWith(blocoNovo);
    blocoNovo.classList.add("aparece");
    blocoNovo.querySelectorAll("[data-carrossel]").forEach((lista) => marcarCarrossel(lista, lista.dataset.rotulo || `as trilhas de ${lista.dataset.carrossel}`));
    blocoNovo.querySelector(`[data-lingua="${escolhida.id}"]`).focus();
  });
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
