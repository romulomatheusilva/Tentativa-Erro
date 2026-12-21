import {
  carregar,
  mostrarPlacar,
  registrarConclusao,
  registrarFalha,
  estaConcluido,
  dicasAbertas,
  abrirDica,
  premioAtual,
  CUSTO_DICA,
} from "./progresso.js";
import {
  carregarTrilhas,
  carregarTreino,
  moduloDoTreino,
  modulosDoTreino,
  trilhaCompleta,
  acharDesafio,
  estaLiberado,
  estaDominado,
  trilhaRequerida,
  escolherLinguagemZero,
  proximoDesafio,
  linkDesafio,
  listaDaTrilha,
  formatarEnunciado,
  escaparHtml,
} from "./desafios.js";
import { mostrarApresentacao, jaViu } from "./apresentacao.js";
import { executarJS, executarWeb, executarPython, prepararPython, acompanharPython, executarJava, prepararJava, acompanharJava } from "./executores.js";

const FALHAS_PARA_PISCAR = 3;
const ENVIOS_PROVA = 3;
const NOMES_TIPO = { escrever: "Escrever", consertar: "Consertar", completar: "Completar" };
const ARQUIVOS = { html: "index.html", css: "estilo.css", js: "script.js", py: "main.py", java: "Main.java" };
const MODOS = { html: "htmlmixed", css: "css", js: "javascript", py: "python", java: "text/x-java" };
// Python e Java usam 4 espaços de recuo; o resto, 2
const RECUO = { py: 4, java: 4 };
const CHAVE_RASCUNHO = (id) => `tentativa-e-erro:rascunho:${id}`;

const area = document.getElementById("conteudo");
const placar = document.getElementById("placar");
const progresso = carregar();
mostrarPlacar(placar, progresso);

function avisar(titulo, html) {
  area.innerHTML = `<div class="adesivo aviso-tela"><h1>${titulo}</h1>${html}</div>`;
}

const id = new URLSearchParams(location.search).get("id") || "html-1";

// Módulos que já têm treino: no fim de um módulo do zero, a vitória oferece o treino e a prova dele
let modulosComTreino = [];
modulosDoTreino()
  .then((lista) => (modulosComTreino = lista))
  .catch(() => {});

let trilhas;
try {
  // Desafios do treino ficam num arquivo por módulo: só carrega quando o id é de treino
  const moduloTreino = moduloDoTreino(id);
  trilhas = moduloTreino ? await carregarTreino(moduloTreino) : await carregarTrilhas();
} catch (erro) {
  avisar("Ops", `<p>${escaparHtml(erro.message)}</p>`);
  throw erro;
}
const achado = acharDesafio(trilhas, id);

if (!achado) {
  avisar("Desafio não encontrado", `<p>Não existe um desafio com esse endereço.</p><p><a class="botao botao-principal" href="./#trilhas">Ver as trilhas</a></p>`);
} else {
  const { trilha, desafio, indice } = achado;
  const ehProva = trilha.area === "prova";
  const ehTreino = trilha.area === "treino" || ehProva;
  document.getElementById("nome-trilha").textContent = ehProva
    ? `Prova: ${trilha.nome}`
    : ehTreino
      ? `Treino: ${trilha.nome}`
      : trilha.aula
        ? `Módulo ${trilha.nome}`
        : `Trilha ${trilha.nome}`;
  if (trilha.area === "zero" || ehTreino) escolherLinguagemZero(trilha.linguagem);
  if (ehTreino) {
    const voltar = document.createElement("a");
    voltar.className = "link-aula";
    voltar.href = "treino.html";
    voltar.textContent = "Voltar ao treino";
    document.getElementById("nome-trilha").after(voltar);
  }
  // Primeira vez no módulo: card de apresentação por cima da página
  if (trilha.apresentacao && !jaViu(trilha) && estaLiberado(progresso, trilha, indice)) {
    mostrarApresentacao(trilha, trilhas, {
      principal: "Começar o módulo",
      secundario: trilha.aula ? { texto: "Ler a aula antes", href: `aula.html?trilha=${encodeURIComponent(trilha.id)}` } : null,
    });
  }
  if (trilha.aula) {
    // Módulos do zero: link para rever a aula
    const link = document.createElement("a");
    link.className = "link-aula";
    link.href = `aula.html?trilha=${encodeURIComponent(trilha.id)}`;
    link.textContent = "Rever a aula";
    document.getElementById("nome-trilha").after(link);
  }
  atualizarLista();

  if (!estaLiberado(progresso, trilha, indice) && indice === 0) {
    // Nível de Python ainda fechado: manda terminar o nível anterior
    const nivelAnterior = trilhaRequerida(trilha);
    const falta = nivelAnterior?.desafios.find((d) => !estaConcluido(progresso, d.id) && !estaDominado(progresso, d.id));
    const ehModulo = trilha.area === "zero";
    avisar(
      ehModulo ? "Esse módulo ainda está trancado" : "Esse nível ainda está trancado",
      `<p>Termine ${ehModulo ? "o módulo" : "a trilha"} <strong>${escaparHtml(nivelAnterior?.nome ?? "anterior")}</strong> para abrir ${ehModulo ? "este" : "esta"}.</p>
       ${falta ? `<p><a class="botao botao-principal" href="${linkDesafio(falta.id)}">Continuar em “${escaparHtml(falta.titulo)}”</a></p>` : ""}`
    );
  } else if (!estaLiberado(progresso, trilha, indice)) {
    const anterior = trilha.desafios[indice - 1];
    avisar(
      "Esse ainda está trancado",
      `<p>Conclua <strong>${escaparHtml(anterior.titulo)}</strong> para liberar este desafio.</p>
       <p><a class="botao botao-principal" href="${linkDesafio(anterior.id)}">Ir para o anterior</a></p>`
    );
  } else {
    montarDesafio(trilha, desafio);
  }

  function atualizarLista() {
    document.getElementById("lista-trilha").innerHTML = listaDaTrilha(progresso, trilha, desafio.id);
  }

  function montarDesafio(trilha, desafio) {
    document.title = `${desafio.titulo} · tentativa&erro`;
    area.replaceChildren(document.getElementById("modelo-desafio").content.cloneNode(true));
    const $ = (sel) => area.querySelector(sel);

    $("[data-tipo]").textContent = ehProva
      ? `Questão ${desafio.ordem} de ${trilha.desafios.length} · ${desafio.nivel}`
      : NOMES_TIPO[desafio.tipo] || desafio.tipo;
    const atualizarSeloXp = () => {
      $("[data-xp]").textContent = estaConcluido(progresso, desafio.id)
        ? "Concluído"
        : `+${premioAtual(progresso, desafio)} XP`;
    };
    atualizarSeloXp();
    $("[data-titulo]").textContent = desafio.titulo;
    $("[data-enunciado]").innerHTML = formatarEnunciado(desafio.enunciado);
    // A linguagem do editor e dos testes (as trilhas de Python em níveis usam a mesma: py)
    const lang = trilha.linguagem || trilha.id;
    $("[data-arquivo]").textContent = ARQUIVOS[lang] || "codigo.txt";

    const ehWeb = lang === "html" || lang === "css";
    const previa = $("[data-previa]");
    const iframe = $("[data-iframe]");
    const resultado = $("[data-resultado]");
    const vitoria = $("[data-vitoria]");
    const botao = $("[data-executar]");
    const seloTentativas = $("[data-tentativas]");
    // Prova: sem dicas e com 3 envios por questão. O contador vive só enquanto a página está aberta:
    // quem gastar os 3 pode fechar, treinar e voltar para tentar de novo.
    const ROTULO_BOTAO = ehProva ? "Enviar resposta" : "Executar";
    let envios = 0;
    let semEnvios = false;
    botao.textContent = ROTULO_BOTAO;

    // ---------- Editor ----------
    const textarea = $("[data-editor]");
    textarea.value = lerRascunho(desafio.id) ?? desafio.codigo_inicial;
    let editor = null;
    if (window.CodeMirror) {
      editor = window.CodeMirror.fromTextArea(textarea, {
        mode: MODOS[lang],
        lineNumbers: true,
        tabSize: RECUO[lang] || 2,
        indentUnit: RECUO[lang] || 2,
        indentWithTabs: false,
        // Fecha sozinho aspas, parênteses, colchetes e chaves, com o cursor no meio (no JS, a crase também)
        autoCloseBrackets: lang === "js" ? "()[]{}''\"\"``" : true,
        // No HTML, ao digitar <p> o editor já escreve o </p>
        autoCloseTags: lang === "html" ? { indentTags: [] } : false,
        lineWrapping: true,
        viewportMargin: Infinity,
        screenReaderLabel: "Seu código",
        extraKeys: {
          "Ctrl-Enter": () => executar(),
          "Cmd-Enter": () => executar(),
          Tab: (cm) => cm.replaceSelection(" ".repeat(RECUO[lang] || 2)),
          // Esc libera o foco do editor para quem navega pelo teclado
          Esc: (cm) => cm.getInputField().blur(),
        },
      });
      editor.on("change", () => salvarRascunho(desafio.id, editor.getValue()));
    } else {
      textarea.addEventListener("input", () => salvarRascunho(desafio.id, textarea.value));
      textarea.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) executar();
      });
    }
    const lerCodigo = () => (editor ? editor.getValue() : textarea.value);

    $("[data-recomecar]").addEventListener("click", () => {
      if (editor) editor.setValue(desafio.codigo_inicial);
      else textarea.value = desafio.codigo_inicial;
      salvarRascunho(desafio.id, desafio.codigo_inicial);
      (editor || textarea).focus();
    });
    botao.addEventListener("click", () => executar());

    // ---------- Lâmpada de dicas ----------
    const lampada = $("[data-lampada]");
    const painelDicas = $("[data-dicas]");
    const dicas = desafio.dicas || [];
    if (dicas.length === 0) lampada.hidden = true;

    // No editor: dicas 1 e 2 viram um balão colado na linha do problema;
    // a última mostra o código certo em cinza ("fantasma") para o aluno digitar ele mesmo.
    let widgetDica = null;
    let linhaMarcada = null;

    function limparNoEditor() {
      if (widgetDica) widgetDica.clear();
      if (linhaMarcada !== null) editor.removeLineClass(linhaMarcada, "background", "linha-dica");
      widgetDica = null;
      linhaMarcada = null;
    }

    function mostrarNoEditor(abertas) {
      if (!editor) return;
      limparNoEditor();
      if (abertas === 0) return;

      const linha = Math.min(Math.max((desafio.linha_dica || 1) - 1, 0), editor.lineCount() - 1);
      const ultima = abertas >= dicas.length && desafio.codigo_fantasma;
      const vazia = editor.getLine(linha).trim() === "";
      const el = document.createElement("div");

      if (ultima) {
        el.className = "dica-fantasma";
        el.innerHTML = `
          <div class="dica-topo"><strong>Dica ${abertas} de ${dicas.length}</strong>
            <span>${vazia ? `Digite isto na linha ${linha + 1}` : `Troque a linha ${linha + 1} por isto`}, letra por letra:</span>
            <button type="button" class="dica-fechar" aria-label="Esconder dica">×</button></div>
          <pre class="sem-copiar" aria-label="${escaparHtml(desafio.codigo_fantasma)}"></pre>`;
        // O código é desenhado pelo CSS (::before), então não dá pra selecionar, copiar nem arrastar:
        // a ideia da dica é o aluno digitar
        el.querySelector("pre").dataset.codigo = desafio.codigo_fantasma;
        for (const evento of ["copy", "cut", "dragstart", "selectstart", "contextmenu"]) {
          el.addEventListener(evento, (e) => e.preventDefault());
        }
      } else {
        el.className = "dica-balao";
        el.innerHTML = `
          <p><strong>Dica ${abertas} de ${dicas.length}.</strong> ${escaparHtml(dicas[abertas - 1])}</p>
          <button type="button" class="dica-fechar" aria-label="Esconder dica">×</button>`;
      }
      el.querySelector(".dica-fechar").addEventListener("click", () => {
        limparNoEditor();
        editor.focus();
      });

      widgetDica = editor.addLineWidget(linha, el, { noHScroll: true });
      editor.addLineClass(linha, "background", "linha-dica");
      linhaMarcada = linha;
      editor.scrollIntoView({ line: linha, ch: 0 }, 120);
    }

    function mostrarDicas(mostrarNoCodigo = true) {
      const abertas = dicasAbertas(progresso, desafio.id);
      const concluido = estaConcluido(progresso, desafio.id);
      // Sem CodeMirror (ou para leitores de tela) as dicas também ficam em lista
      painelDicas.hidden = abertas === 0;
      painelDicas.classList.toggle("sr-only", Boolean(editor));
      $("[data-lista-dicas]").innerHTML = dicas
        .slice(0, abertas)
        .map((d, i) => `<li><strong>Dica ${i + 1}.</strong> ${escaparHtml(d)}</li>`)
        .join("");
      const restam = dicas.length - abertas;
      $("[data-lampada-texto]").textContent =
        abertas === 0 ? "Dica" : restam === 0 ? "Ver a dica de novo" : `Mais uma dica (${restam})`;
      lampada.setAttribute("aria-expanded", String(abertas > 0));
      const temCusto = CUSTO_DICA > 0 && !concluido;
      $("[data-custo-dica]").textContent = temCusto
        ? `Cada dica tira ${CUSTO_DICA} XP do prêmio deste desafio. Prêmio agora: ${premioAtual(progresso, desafio)} XP.`
        : "As dicas são de graça. Pedir ajuda faz parte de aprender.";
      lampada.title = temCusto ? `Abrir dica (−${CUSTO_DICA} XP no prêmio)` : "Abrir dica";
      if (mostrarNoCodigo) mostrarNoEditor(abertas);
    }

    lampada.addEventListener("click", () => {
      abrirDica(progresso, desafio.id, dicas.length);
      lampada.classList.remove("piscando");
      mostrarDicas();
      atualizarSeloXp();
    });
    mostrarDicas();

    if (ehWeb) {
      previa.hidden = false;
      iframe.srcdoc = "";
    }
    mostrarTentativas();

    // ---------- Executar ----------
    let rodando = false;
    // Python e Java: começam a carregar assim que a tela abre, para o primeiro Executar ser rápido
    let pythonPronto = false;
    let javaPronto = false;
    if (lang === "py") {
      mostrarDownload("Python", acompanharPython);
      prepararPython()
        .then(() => (pythonPronto = true))
        .catch(() => {});
    }
    if (lang === "java") {
      mostrarDownload("Java", acompanharJava);
      prepararJava()
        .then(() => (javaPronto = true))
        .catch(() => {});
    }
    // Barra que mostra o download do Python (uns 12 MB) ou do Java (uns 7,5 MB) na primeira vez; depois vem do cache
    function mostrarDownload(nome, acompanhar) {
      const caixa = area.querySelector("[data-baixando]");
      const texto = area.querySelector("[data-baixando-texto]");
      const pct = area.querySelector("[data-baixando-pct]");
      const trilho = area.querySelector("[data-baixando-trilho]");
      const barra = area.querySelector("[data-baixando-barra]");
      let primeiraVez = true;
      let espera = null;
      let sumir = null;
      const pintar = (fracao) => {
        const valor = Math.round(fracao * 100);
        barra.style.width = valor + "%";
        pct.textContent = valor + "%";
        trilho.setAttribute("aria-valuenow", String(valor));
      };
      trilho.setAttribute("aria-label", `Download do ${nome}`);
      acompanhar((estado) => {
        clearTimeout(sumir);
        if (estado === "pronto") {
          clearTimeout(espera);
          espera = null;
          primeiraVez = false;
          if (caixa.hidden) return;
          pintar(1);
          texto.textContent = `${nome} pronto!`;
          caixa.classList.add("pronto");
          sumir = setTimeout(() => (caixa.hidden = true), 900);
          return;
        }
        if (estado === "falhou") {
          clearTimeout(espera);
          espera = null;
          caixa.hidden = false;
          caixa.classList.add("falhou");
          texto.textContent = `Não consegui baixar o ${nome}. Confira a internet e recarregue a página.`;
          return;
        }
        caixa.classList.remove("pronto", "falhou");
        pintar(estado);
        texto.textContent =
          estado >= 1 ? `Ligando o ${nome}…` : primeiraVez ? `Baixando o ${nome}… (só na primeira vez)` : `Ligando o ${nome} de novo…`;
        // Só aparece se demorar: quando o Python já está no cache, a barra nem pisca
        if (caixa.hidden && !espera) espera = setTimeout(() => (caixa.hidden = false), 250);
      });
    }

    async function executar() {
      if (rodando || semEnvios) return;
      rodando = true;
      botao.disabled = true;
      botao.textContent = "Executando…";
      vitoria.hidden = true;
      esconderSeguir();

      const codigo = lerCodigo();
      let saida;
      try {
        if (ehWeb) {
          const conteudo = lang === "css" ? { html: desafio.html_base || "", css: codigo } : { html: codigo };
          saida = await executarWeb(iframe, conteudo, desafio.casos_teste);
        } else if (lang === "py") {
          if (!pythonPronto) botao.textContent = "Carregando o Python…";
          saida = await executarPython(codigo, desafio.casos_teste);
          pythonPronto = !saida.tempoEsgotado;
        } else if (lang === "java") {
          botao.textContent = javaPronto ? "Compilando…" : "Carregando o Java…";
          saida = await executarJava(codigo, desafio.casos_teste);
          javaPronto = !saida.tempoEsgotado;
        } else {
          saida = await executarJS(codigo, desafio.casos_teste);
        }
      } finally {
        rodando = false;
        botao.disabled = semEnvios;
        botao.textContent = semEnvios ? "Sem envios" : ROTULO_BOTAO;
      }

      const passouTudo = !saida.erroGeral && saida.resultados.every((r) => r.passou);
      mostrarResultado(saida, passouTudo);
      if (ehProva && !passouTudo) contarEnvio(saida);

      if (passouTudo) {
        const ganho = registrarConclusao(progresso, desafio);
        comemorar(ganho);
      } else {
        const falhas = registrarFalha(progresso, desafio.id);
        mostrarTentativas();
        if (falhas >= FALHAS_PARA_PISCAR && dicasAbertas(progresso, desafio.id) < dicas.length) {
          lampada.classList.add("piscando");
        }
      }
      mostrarPlacar(placar, progresso);
      atualizarLista();
      resultado.focus({ preventScroll: true });
      resultado.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }

    function contarEnvio(saida) {
      if (saida.erroGeral || saida.tempoEsgotado) {
        resultado.insertAdjacentHTML("beforeend", `<p class="explicacao">Este não contou como envio: o código nem chegou a rodar.</p>`);
        return;
      }
      envios++;
      mostrarTentativas();
      if (envios < ENVIOS_PROVA) return;
      semEnvios = true;
      botao.dataset.esgotado = "sim";
      botao.disabled = true;
      botao.textContent = "Sem envios";
      resultado.insertAdjacentHTML(
        "beforeend",
        `<div class="sem-envios"><p><strong>Você usou os ${ENVIOS_PROVA} envios desta questão.</strong> Vale voltar pro treino e praticar mais um pouco. Quando quiser tentar de novo, é só fechar e abrir a prova outra vez: você continua desta questão.</p>
          <a class="botao botao-principal botao-pequeno" href="treino.html">Voltar ao treino</a></div>`
      );
    }

    function mostrarTentativas() {
      if (ehProva) {
        seloTentativas.hidden = estaConcluido(progresso, desafio.id);
        seloTentativas.textContent = `${ENVIOS_PROVA - envios} de ${ENVIOS_PROVA} envios restantes`;
        return;
      }
      const n = progresso.falhas[desafio.id] || 0;
      seloTentativas.hidden = n === 0 || estaConcluido(progresso, desafio.id);
      seloTentativas.textContent = `${n} ${n === 1 ? "tentativa" : "tentativas"} até agora`;
    }

    function mostrarResultado(saida, passouTudo) {
      const linhas = [
        `<div class="bolinhas" aria-hidden="true"><span class="bolinha vermelha"></span><span class="bolinha rosa"></span><span class="bolinha"></span></div>`,
        `<div class="linha-comando">$ executar ${escaparHtml(ARQUIVOS[lang])}</div>`,
      ];

      if (saida.erroGeral) {
        linhas.push(`<p class="falhou">✗ ${escaparHtml(saida.erroGeral)}</p>`);
        linhas.push(`<p class="explicacao">Nenhum teste chegou a rodar. Corrija isso e execute de novo.</p>`);
      } else {
        const itens = saida.resultados.map((r, i) => itemDeTeste(desafio.casos_teste[i], r, i + 1));
        linhas.push(`<ul>${itens.join("")}</ul>`);
        const passaram = saida.resultados.filter((r) => r.passou).length;
        const total = saida.resultados.length;
        linhas.push(
          passouTudo
            ? `<p class="resumo bom">✓ ${total} de ${total} testes passaram.</p>`
            : `<p class="resumo ruim">${passaram} de ${total} testes passaram. Errar faz parte: ajuste o código e execute de novo.</p>`
        );
      }

      if (saida.logs && saida.logs.length) {
        const rotulo = lang === "py" ? "print" : lang === "java" ? "System.out.println" : "console.log";
        linhas.push(`<pre class="logs">${rotulo}:\n${escaparHtml(saida.logs.join("\n"))}</pre>`);
      }
      resultado.innerHTML = linhas.join("");
    }

    function itemDeTeste(caso, r, n) {
      const nome = caso.oculto ? `teste ${n} (escondido)` : `teste ${n}`;
      if (r.passou) return `<li class="ok">✓ ${nome} passou</li>`;

      let detalhe = "";
      if (!caso.oculto) {
        const base =
          caso.entrada_ou_verificacao === "@saida"
            ? `o que o programa mostra na tela (${ROTULO_SAIDA[lang] || "saída"})`
            : lang === "java"
              ? descreverJava(caso)
              : typeof caso.entrada_ou_verificacao === "string"
                ? caso.entrada_ou_verificacao
                : descreverVerificacao(caso.entrada_ou_verificacao);
        const entrada = caso.entradas?.length ? `${base}, digitando: ${caso.entradas.join(" ⏎ ")}` : base;
        const esperado =
          r.esperadoLegivel ??
          esperadoPorModo(caso) ??
          (lang === "py"
            ? comoPython(caso.esperado)
            : lang === "java"
              ? esperadoJava(caso)
              : typeof caso.esperado === "string" && lang === "js"
                ? JSON.stringify(caso.esperado)
                : String(caso.esperado));
        detalhe = `<dl class="detalhe">
            <dt>${lang === "js" || lang === "py" || lang === "java" ? "entrada" : "conferi"}</dt><dd>${escaparHtml(entrada)}</dd>
            <dt>esperado</dt><dd>${escaparHtml(esperado)}</dd>
            <dt>obtido</dt><dd>${escaparHtml(r.obtido)}</dd>
          </dl>`;
      }
      const extras = [];
      if (r.erro) extras.push(r.erro);
      if (r.devolveuUndefined) {
        extras.push(lang === "py" ? "A função devolveu None. Faltou um return?" : "A função devolveu undefined. Faltou um return?");
      }
      if (r.semElemento && caso.entrada_ou_verificacao.verificar !== "existe") {
        extras.push(`Ainda não existe nenhum ${caso.entrada_ou_verificacao.seletor}, então não deu pra conferir este teste. Resolva o de cima primeiro.`);
      } else if (!ehProva) {
        extras.push(caso.explicacao_erro);
      }
      return `<li><span class="falhou">✗ ${nome} falhou</span>${detalhe}${extras.map((t) => `<p class="explicacao">${escaparHtml(t)}</p>`).join("")}</li>`;
    }

    // Ao passar, o caminho para o próximo desafio aparece ao lado do Executar, sem precisar rolar a página
    function mostrarSeguir() {
      esconderSeguir();
      const alvo = vitoria.querySelector(":scope > a.botao-principal") || vitoria.querySelector(":scope > a.botao");
      if (!alvo) return;
      const seguir = document.createElement("a");
      seguir.className = "botao botao-principal botao-seguir";
      seguir.href = alvo.getAttribute("href");
      seguir.dataset.seguir = "";
      seguir.textContent = `${alvo.textContent.trim()} →`;
      botao.after(seguir);
      botao.classList.replace("botao-principal", "botao-secundario");
    }

    function esconderSeguir() {
      document.querySelector("[data-seguir]")?.remove();
      botao.classList.replace("botao-secundario", "botao-principal");
    }

    function comemorar(ganho) {
      const proximo = proximoDesafio(progresso, trilhas, trilha.id);
      const partes = [];
      if (ganho.primeiraVez) {
        partes.push(`<span class="xp-ganho">+${ganho.xpGanho} XP</span>`);
        let texto = `Passou em todos os testes! Sequência de ${ganho.sequencia} ${ganho.sequencia === 1 ? "dia" : "dias"}.`;
        if (!ganho.usouDica && !ehProva) texto += " E sem nenhuma dica!";
        if (ganho.subiuNivel) texto += ` Você chegou ao nível ${ganho.nivel}!`;
        partes.push(`<p>${texto}</p>`);
      } else {
        partes.push(`<p>Passou de novo! O XP deste desafio já tinha sido contado.</p>`);
      }
      if (ehProva) {
        if (proximo) {
          partes.push(`<p>Questão ${desafio.ordem} aprovada! Falta${trilha.desafios.length - desafio.ordem > 1 ? "m" : ""} ${trilha.desafios.length - desafio.ordem}.</p>`);
          partes.push(`<a class="botao botao-principal" href="${linkDesafio(proximo.id)}">Ir para a questão ${proximo.ordem} (${escaparHtml(proximo.nivel)})</a>`);
        } else {
          partes.push(`<p class="selo-prova"><span aria-hidden="true">🏅</span> <strong>Prova de ${escaparHtml(trilha.nome)} aprovada!</strong> Você passou nas ${trilha.desafios.length} questões sem nenhuma dica.</p>`);
        }
        partes.push(`<a class="botao botao-secundario" href="treino.html">Voltar ao treino</a>`);
      } else if (trilha.area === "treino") {
        const feitos = trilha.desafios.filter((d) => estaConcluido(progresso, d.id)).length;
        if (proximo) {
          partes.push(`<p>${feitos} de ${trilha.desafios.length} do treino feitos.</p>`);
          partes.push(`<a class="botao botao-principal" href="${linkDesafio(proximo.id)}">Próximo desafio</a>`);
        } else {
          partes.push(`<p><strong>Você fez os ${trilha.desafios.length} desafios deste treino.</strong> Quando se sentir pronto, faça a prova do módulo.</p>`);
        }
        partes.push(`<a class="botao botao-secundario" href="treino.html">Voltar ao treino</a>`);
      } else if (proximo) {
        const mesmaTrilha = trilha.desafios.some((d) => d.id === proximo.id);
        if (trilha.area === "zero" && !mesmaTrilha && trilhaCompleta(progresso, trilha) && modulosComTreino.includes(trilha.modulo)) {
          const base = `${trilha.modulo}-${trilha.linguagem}`;
          partes.push(`<div class="fim-modulo">
            <p><strong>Você terminou o módulo ${escaparHtml(trilha.nome)}!</strong> Quer fixar antes de seguir? Tem 20 desafios de treino deste módulo e uma prova de 3 questões, sem dicas.</p>
            <div class="treino-acoes">
              <a class="botao botao-treino botao-pequeno" href="${linkDesafio(`tr-${base}-1`)}">Treinar este módulo</a>
              <a class="botao botao-secundario botao-pequeno" href="${linkDesafio(`pv-${base}-1`)}">Ir direto pra prova</a>
            </div>
          </div>`);
        }
        const rotulo = mesmaTrilha ? "Próximo desafio" : trilha.area === "zero" ? "Próximo módulo" : "Começar a próxima trilha";
        partes.push(`<a class="botao botao-principal" href="${linkDesafio(proximo.id)}">${rotulo}</a>`);
      } else {
        partes.push(`<p><strong>Você concluiu todos os desafios.</strong> Novos desafios chegam nas próximas fases.</p>`);
      }
      vitoria.innerHTML = partes.join("");
      vitoria.hidden = false;
      mostrarSeguir();
      atualizarSeloXp();
      mostrarDicas(false);
      if (editor) limparNoEditor();
      seloTentativas.hidden = true;
    }
  }
}

function descreverVerificacao(v) {
  switch (v.verificar) {
    case "existe":
      return `existe ${v.seletor}?`;
    case "contagem":
      return `quantos ${v.seletor}?`;
    case "texto":
      return `texto de ${v.seletor}`;
    case "texto_preenchido":
      return `${v.seletor} tem texto?`;
    case "atributo":
    case "atributo_preenchido":
      return `${v.atributo} de ${v.seletor}`;
    case "estilo":
      return `${v.propriedade} de ${v.seletor}`;
    default:
      return v.seletor;
  }
}

function lerRascunho(id) {
  try {
    return localStorage.getItem(CHAVE_RASCUNHO(id));
  } catch {
    return null;
  }
}

function salvarRascunho(id, codigo) {
  try {
    localStorage.setItem(CHAVE_RASCUNHO(id), codigo);
  } catch {
    // sem storage: o rascunho só não sobrevive ao recarregar
  }
}

const ROTULO_SAIDA = { js: "console.log", py: "print", java: "System.out" };

/** Modos de comparar que valem para qualquer linguagem, em palavras. */
function esperadoPorModo(caso) {
  if (caso.comparar === "numeros") {
    return caso.esperado.length === 1
      ? `o número ${caso.esperado[0]} na tela (o texto em volta é livre)`
      : `os números ${caso.esperado.join(", ")}, nessa ordem (o texto em volta é livre)`;
  }
  if (caso.comparar === "contem") return `um texto com “${caso.esperado}”`;
  if (caso.comparar === "preenchida") return "qualquer texto (só não pode ficar vazio)";
  return null;
}

/** O que um teste de Java confere, em palavras. */
function descreverJava(caso) {
  if (caso.entrada_ou_verificacao === "@saida") return "o que o programa mostra na tela (System.out)";
  if (caso.entrada_ou_verificacao === "@fonte") return "o seu código";
  return caso.entrada_ou_verificacao;
}

/** O valor esperado de um teste de Java, do jeito que o Java escreveria. */
function esperadoJava(caso) {
  if (caso.comparar === "preenchida") return "qualquer texto (só não pode ficar vazio)";
  if (caso.entrada_ou_verificacao === "@fonte") return caso.descricao_fonte || "encontrado no código";
  if (caso.comparar === "contem") return `um texto com “${caso.esperado}”`;
  return comoJava(caso.esperado);
}

function comoJava(valor) {
  if (valor === null) return "null";
  if (typeof valor === "string") return `"${valor}"`;
  if (Array.isArray(valor)) return `[${valor.map((v) => (typeof v === "string" ? v : comoJava(v))).join(", ")}]`;
  return String(valor);
}

/** Mostra um valor do desafios.json do jeito que o Python escreveria. */
function comoPython(valor) {
  if (valor === true) return "True";
  if (valor === false) return "False";
  if (valor === null) return "None";
  if (typeof valor === "string") return `'${valor}'`;
  if (Array.isArray(valor)) return `[${valor.map(comoPython).join(", ")}]`;
  if (valor && typeof valor === "object") {
    return `{${Object.entries(valor).map(([k, v]) => `${comoPython(k)}: ${comoPython(v)}`).join(", ")}}`;
  }
  return String(valor);
}
