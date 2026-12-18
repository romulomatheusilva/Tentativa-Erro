// Teste de nivelamento: uma pergunta sobre o nível declarado e 2 perguntas por trilha.
// Cada acerto numa trilha libera desafios dela (sem XP), para quem já sabe não começar do zero.

import { carregar, mostrarPlacar, registrarNivelamento } from "./progresso.js";
import { carregarTrilhas, proximoDesafio, linkDesafio, escaparHtml } from "./desafios.js";

const NIVEIS = [
  { id: "nunca", rotulo: "Nunca programei", detalhe: "Começo do primeiro desafio, sem pressa." },
  { id: "pouco", rotulo: "Já vi um pouco", detalhe: "Fiz um curso, um tutorial ou mexi em algum código." },
  { id: "sites", rotulo: "Já faço sites", detalhe: "Escrevo HTML, CSS e um pouco de JavaScript." },
];

const PERGUNTAS = [
  {
    trilha: "html",
    texto: "Qual tag cria o título principal de uma página?",
    opcoes: ["<title>", "<h1>", "<head>", "<p>"],
    certa: 1,
    explicacao: "O <h1> é o título que aparece na página. O <title> é o nome que aparece na aba do navegador.",
  },
  {
    trilha: "html",
    texto: "Para que serve a tag <header>?",
    opcoes: [
      "Guardar o título que aparece na aba do navegador",
      "Marcar o cabeçalho da página ou de uma seção, como logo e menu",
      "Deixar o texto maior e em negrito",
      "Carregar o arquivo de CSS",
    ],
    certa: 1,
    explicacao: "O <header> é o cabeçalho visível (logo, menu, título). Não confunda com o <head>, que guarda informações da página e não aparece.",
  },
  {
    trilha: "css",
    texto: "Qual propriedade muda a cor do texto?",
    opcoes: ["font-color", "text-color", "color", "background"],
    certa: 2,
    explicacao: "É só color. A background muda a cor do fundo.",
  },
  {
    trilha: "css",
    texto: 'Como selecionar no CSS os elementos com class="aviso"?',
    opcoes: ["#aviso", ".aviso", "aviso", "*aviso"],
    certa: 1,
    explicacao: "Classe usa ponto (.aviso). O # é para id, e só o nome (aviso) seleciona uma tag <aviso>.",
  },
  {
    trilha: "js",
    texto: "O que o return faz dentro de uma função?",
    opcoes: [
      "Mostra o valor na tela",
      "Devolve um valor e encerra a função",
      "Repete a função de novo",
      "Cria uma variável nova",
    ],
    certa: 1,
    explicacao: "O return entrega o resultado para quem chamou a função e para a execução ali. Quem mostra na tela é o console.log.",
  },
  {
    trilha: "js",
    texto: "Quanto vale 7 % 2 em JavaScript?",
    opcoes: ["3.5", "1", "0", "14"],
    certa: 1,
    explicacao: "O % dá o resto da divisão: 7 dividido por 2 dá 3 e sobra 1.",
  },
  {
    trilha: "py",
    texto: "Em Python, o que mostra que uma linha está dentro de uma função?",
    opcoes: ["As chaves { }", "O recuo (espaços no começo da linha)", "O ponto e vírgula no fim", "A palavra end"],
    certa: 1,
    explicacao: "O Python usa o recuo, normalmente 4 espaços, para saber o que está dentro da função, do if ou do for.",
  },
  {
    trilha: "py",
    texto: "Qual comando mostra um texto na tela em Python?",
    opcoes: ["console.log()", "echo", "print()", "System.out.println()"],
    certa: 2,
    explicacao: "É o print(). console.log() é do JavaScript, echo é do PHP e System.out.println() é do Java.",
  },
];

/** Quantos desafios de uma trilha liberar para cada número de acertos (de 2 perguntas). */
const LIBERAR_POR_ACERTOS = { 0: 0, 1: 2, 2: 4 };

const cartao = document.getElementById("cartao");
const progresso = carregar();
mostrarPlacar(document.getElementById("placar"), progresso);
const trilhas = await carregarTrilhas();

const estado = { nivel: null, passo: 0, respostas: [] };

function focar() {
  cartao.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}

function telaNivel() {
  cartao.innerHTML = `
    <p class="passo">Antes de começar</p>
    <h1>Qual é o seu nível em programação?</h1>
    <p>São 8 perguntas rápidas, 2 de cada trilha. Pelo resultado, liberamos os desafios que você já sabe e indicamos por onde começar. Leva uns 2 minutos.</p>
    <form id="form-nivel">
      <fieldset>
        <legend class="sr-only">Seu nível</legend>
        <div class="opcoes">
          ${NIVEIS.map(
            (n) => `<label class="opcao"><input type="radio" name="nivel" value="${n.id}" required>
              <span><strong>${n.rotulo}</strong><br><small>${n.detalhe}</small></span></label>`
          ).join("")}
        </div>
      </fieldset>
      <div class="acoes">
        <button class="botao botao-principal" type="submit">Continuar</button>
        <button class="botao-texto" type="button" id="pular">Pular o teste e começar do zero</button>
      </div>
    </form>`;

  cartao.querySelector("#form-nivel").addEventListener("submit", (e) => {
    e.preventDefault();
    estado.nivel = new FormData(e.target).get("nivel");
    if (estado.nivel === "nunca") {
      concluir();
    } else {
      estado.passo = 0;
      telaPergunta();
    }
  });
  cartao.querySelector("#pular").addEventListener("click", () => {
    estado.nivel = "pulou";
    concluir();
  });
}

function telaPergunta() {
  const i = estado.passo;
  const p = PERGUNTAS[i];
  const nomeTrilha = trilhas.find((t) => t.id === p.trilha)?.nome ?? p.trilha;
  cartao.innerHTML = `
    <p class="passo">Pergunta ${i + 1} de ${PERGUNTAS.length} · ${escaparHtml(nomeTrilha)}</p>
    <form id="form-pergunta">
      <fieldset>
        <legend>${formatarPergunta(p.texto)}</legend>
        <div class="opcoes">
          ${p.opcoes
            .map(
              (o, j) => `<label class="opcao" data-opcao="${j}"><input type="radio" name="resposta" value="${j}" required>
                <span>${formatarOpcao(o)}</span></label>`
            )
            .join("")}
        </div>
      </fieldset>
      <div id="retorno" aria-live="polite"></div>
      <div class="acoes">
        <button class="botao botao-principal" type="submit" id="responder">Responder</button>
        <button class="botao-texto" type="button" id="nao-sei">Não sei</button>
      </div>
    </form>`;

  const form = cartao.querySelector("#form-pergunta");
  let respondida = false;

  function responder(escolha) {
    respondida = true;
    const acertou = escolha === p.certa;
    estado.respostas[i] = acertou;
    form.querySelectorAll("input").forEach((inp) => (inp.disabled = true));
    form.querySelector(`[data-opcao="${p.certa}"]`).classList.add("certa");
    if (escolha !== null && !acertou) form.querySelector(`[data-opcao="${escolha}"]`).classList.add("errada");
    cartao.querySelector("#retorno").innerHTML = `<p class="retorno"><strong>${
      acertou ? "Isso mesmo!" : escolha === null ? "Tudo bem, é pra isso que o jogo existe." : "Não foi dessa vez."
    }</strong>${escaparHtml(p.explicacao)}</p>`;
    cartao.querySelector("#nao-sei").remove();
    const botao = cartao.querySelector("#responder");
    botao.textContent = i + 1 < PERGUNTAS.length ? "Próxima pergunta" : "Ver resultado";
    botao.focus();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!respondida) {
      responder(Number(new FormData(form).get("resposta")));
      return;
    }
    avancar();
  });
  cartao.querySelector("#nao-sei").addEventListener("click", () => responder(null));
}

function avancar() {
  estado.passo++;
  if (estado.passo < PERGUNTAS.length) {
    telaPergunta();
    focar();
  } else {
    concluir();
  }
}

function concluir() {
  const acertos = {};
  for (const t of trilhas) acertos[t.id] = 0;
  PERGUNTAS.forEach((p, i) => {
    if (estado.respostas[i]) acertos[p.trilha]++;
  });

  const dominados = [];
  for (const t of trilhas) {
    const n = LIBERAR_POR_ACERTOS[acertos[t.id]] ?? 0;
    t.desafios.slice(0, n).forEach((d) => dominados.push(d.id));
  }

  registrarNivelamento(progresso, { nivelDeclarado: estado.nivel, acertos, dominados });
  mostrarPlacar(document.getElementById("placar"), progresso);

  const proximo = proximoDesafio(progresso, trilhas);
  const fezTeste = estado.nivel !== "nunca" && estado.nivel !== "pulou";

  const linhas = trilhas
    .map((t) => {
      const liberados = LIBERAR_POR_ACERTOS[acertos[t.id]] ?? 0;
      const total = PERGUNTAS.filter((p) => p.trilha === t.id).length;
      const pct = Math.round((liberados / t.desafios.length) * 100);
      const legenda =
        liberados === 0 ? "Começa do primeiro desafio." : `${liberados} desafios liberados. Você pode refazer eles quando quiser.`;
      return `<div class="linha">
          <b>${escaparHtml(t.nome)}</b>
          <div class="barra" role="img" aria-label="${acertos[t.id]} de ${total} acertos"><span style="width:${pct}%"></span></div>
          <small>${acertos[t.id]} de ${total} acertos. ${legenda}</small>
        </div>`;
    })
    .join("");

  cartao.innerHTML = `
    <p class="passo">Resultado</p>
    <h1>${fezTeste ? "Pronto, já sabemos por onde começar" : "Vamos do começo, um passo de cada vez"}</h1>
    ${fezTeste ? `<p>Os desafios liberados não dão XP, mas ficam abertos pra você treinar.</p><div class="resultado-nivel">${linhas}</div>` : "<p>Cada desafio é curto e, se errar, você vê o porquê explicado em português.</p>"}
    <div class="acoes">
      ${proximo ? `<a class="botao botao-principal" href="${linkDesafio(proximo.id)}">Começar por “${escaparHtml(proximo.titulo)}”</a>` : ""}
      <a class="botao botao-secundario" href="./#trilhas">Ver as trilhas</a>
    </div>`;
  focar();
}

/** Mostra trechos com < > como código. */
function formatarPergunta(texto) {
  return escaparHtml(texto).replace(/(&lt;[a-z0-9]+&gt;|return|7 % 2|class=&quot;aviso&quot;|print\(\))/g, "<code>$1</code>");
}

function formatarOpcao(texto) {
  const seguro = escaparHtml(texto);
  return /^[<#.*a-z0-9-]+$|^&lt;|^\d/.test(texto) && texto.length < 16 ? `<code>${seguro}</code>` : seguro;
}

telaNivel();
