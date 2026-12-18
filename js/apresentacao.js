// Card que apresenta um módulo do "Comece do zero" na primeira vez que o aluno entra nele.
// Parece uma janela do editor, com uma prévia do código, sobre a página desfocada.

import { escaparHtml, formatarEnunciado } from "./desafios.js";

const CHAVE = "tentativa-e-erro:modulo-visto:";
const EXTENSAO = { py: "py", js: "js", java: "java" };
const MODO = { py: "python", js: "javascript", java: "text/x-java" };

export function jaViu(trilha) {
  try {
    return localStorage.getItem(CHAVE + trilha.id) === "1";
  } catch {
    return true;
  }
}

function marcarVisto(trilha) {
  try {
    localStorage.setItem(CHAVE + trilha.id, "1");
  } catch {
    /* sem localStorage: o card só aparece de novo */
  }
}

/**
 * Mostra o card. `principal` é o botão que fecha e segue na página; `secundario` e `sair` são links.
 * Esc ou clicar fora também fecham, como o botão principal.
 */
export function mostrarApresentacao(trilha, trilhas, { principal, secundario, sair = { texto: "Agora não", href: "./#trilhas" } }) {
  const doModulo = trilhas.filter((t) => t.area === trilha.area && t.linguagem === trilha.linguagem);
  const numero = doModulo.indexOf(trilha) + 1;
  const ap = trilha.apresentacao || {};
  const arquivo = `modulo-${numero}-${trilha.modulo || trilha.id}.${EXTENSAO[trilha.linguagem] || "txt"}`;

  const caixa = document.createElement("dialog");
  caixa.className = "apresentacao";
  caixa.setAttribute("aria-labelledby", "apresentacao-titulo");
  caixa.innerHTML = `
    <div class="janela apresentacao-janela">
      <div class="janela-barra">
        <span class="bolinha vermelha"></span><span class="bolinha"></span><span class="bolinha"></span>
        <span class="janela-nome">${escaparHtml(arquivo)}</span>
      </div>
      <div class="apresentacao-corpo">
        <p class="apresentacao-comentario">${trilha.linguagem === "py" ? "#" : "//"} módulo ${numero} de ${doModulo.length}</p>
        <h2 id="apresentacao-titulo">${escaparHtml(trilha.nome)}</h2>
        <p>${formatarEnunciado(ap.resumo || trilha.descricao)}</p>
        ${ap.codigo ? `<pre class="apresentacao-codigo cm-s-default" data-codigo></pre>` : ""}
        <p class="apresentacao-topicos">→ ${escaparHtml(ap.topicos || "")} · ${trilha.desafios.length} desafios</p>
        <div class="apresentacao-acoes">
          <button type="button" class="botao botao-principal" data-principal>${escaparHtml(principal)}</button>
          ${secundario ? `<a class="botao botao-secundario" href="${secundario.href}" data-secundario>${escaparHtml(secundario.texto)}</a>` : ""}
          <a class="botao-texto" href="${sair.href}">${escaparHtml(sair.texto)}</a>
        </div>
      </div>
    </div>`;

  const pre = caixa.querySelector("[data-codigo]");
  if (pre) {
    if (window.CodeMirror?.runMode) window.CodeMirror.runMode(ap.codigo, MODO[trilha.linguagem], pre);
    else pre.textContent = ap.codigo;
  }

  document.body.append(caixa);
  const fechar = () => {
    marcarVisto(trilha);
    const sumir = () => {
      caixa.close();
      caixa.remove();
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return sumir();
    caixa.classList.add("saindo");
    setTimeout(sumir, 200);
  };
  caixa.querySelector("[data-principal]").addEventListener("click", fechar);
  caixa.querySelector("[data-secundario]")?.addEventListener("click", () => marcarVisto(trilha));
  caixa.addEventListener("cancel", (e) => {
    e.preventDefault();
    fechar();
  });
  // Clique no fundo desfocado fecha
  caixa.addEventListener("click", (e) => {
    if (e.target === caixa) fechar();
  });
  caixa.showModal();
  caixa.querySelector("[data-principal]").focus();
}
