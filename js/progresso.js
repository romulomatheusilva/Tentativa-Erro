// Progresso do aluno sem conta: tudo fica no localStorage do navegador.
// Na Fase 2 este mesmo objeto sobe para a API quando o aluno criar conta.

const CHAVE = "tentativa-e-erro:progresso";

/** Quanto cada dica aberta tira do prêmio do desafio. Hoje as dicas são de graça. */
export const CUSTO_DICA = 0;

function vazio() {
  return {
    versao: 1,
    xp: 0,
    concluidos: {}, // { [desafioId]: { concluido_em, usou_dica } }
    falhas: {}, // { [desafioId]: número de execuções que falharam }
    dicas: {}, // { [desafioId]: quantas dicas foram abertas }
    dominados: {}, // { [desafioId]: true } liberados pelo teste de nivelamento, sem XP
    nivelamento: null, // { feito_em, nivel_declarado, acertos: { html, css, js } }
    sequencia_dias: 0,
    ultimo_dia: null, // "AAAA-MM-DD" do último desafio concluído
  };
}

export function carregar() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE));
    if (salvo && salvo.versao === 1) return { ...vazio(), ...salvo };
  } catch {
    // localStorage indisponível ou corrompido: começa do zero
  }
  return vazio();
}

export function salvar(progresso) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(progresso));
  } catch {
    // modo privado sem storage: o progresso vale só para esta aba
  }
}

/** Data local no formato AAAA-MM-DD. */
export function diaLocal(data = new Date()) {
  const a = data.getFullYear();
  const m = String(data.getMonth() + 1).padStart(2, "0");
  const d = String(data.getDate()).padStart(2, "0");
  return `${a}-${m}-${d}`;
}

function ontem(data = new Date()) {
  const d = new Date(data);
  d.setDate(d.getDate() - 1);
  return diaLocal(d);
}

/**
 * Fórmula de nível: para sair do nível N e chegar ao N+1 são necessários 100 × N XP.
 * Total acumulado para alcançar o nível L = 50 × L × (L − 1).
 */
export function nivelDe(xp) {
  let nivel = 1;
  while (50 * (nivel + 1) * nivel <= xp) nivel++;
  const inicio = 50 * nivel * (nivel - 1);
  const custo = 100 * nivel;
  return { nivel, xpNoNivel: xp - inicio, xpParaProximo: custo };
}

/** Sequência que vale hoje: zera se o aluno pulou um dia. */
export function sequenciaAtual(progresso, hoje = new Date()) {
  const { ultimo_dia } = progresso;
  if (ultimo_dia === diaLocal(hoje) || ultimo_dia === ontem(hoje)) return progresso.sequencia_dias;
  return 0;
}

export function estaConcluido(progresso, id) {
  return Boolean(progresso.concluidos[id]);
}

export function dicasAbertas(progresso, id) {
  return progresso.dicas[id] || 0;
}

/** Abre a próxima dica do desafio. Devolve quantas estão abertas agora. */
export function abrirDica(progresso, id, total) {
  progresso.dicas[id] = Math.min(dicasAbertas(progresso, id) + 1, total);
  salvar(progresso);
  return progresso.dicas[id];
}

/** XP que o desafio ainda paga, descontadas as dicas abertas antes de concluir. */
export function premioAtual(progresso, desafio) {
  return Math.max(desafio.xp - dicasAbertas(progresso, desafio.id) * CUSTO_DICA, 0);
}

export function registrarNivelamento(progresso, { nivelDeclarado, acertos, dominados }) {
  progresso.nivelamento = { feito_em: new Date().toISOString(), nivel_declarado: nivelDeclarado, acertos };
  progresso.dominados = {};
  for (const id of dominados) progresso.dominados[id] = true;
  salvar(progresso);
}

export function registrarFalha(progresso, id) {
  progresso.falhas[id] = (progresso.falhas[id] || 0) + 1;
  salvar(progresso);
  return progresso.falhas[id];
}

/**
 * Marca o desafio como concluído. XP só conta na primeira vez.
 * Devolve o que mudou para a tela comemorar.
 */
export function registrarConclusao(progresso, desafio, agora = new Date()) {
  if (estaConcluido(progresso, desafio.id)) {
    return { primeiraVez: false, xpGanho: 0, subiuNivel: false, sequencia: sequenciaAtual(progresso, agora) };
  }

  const nivelAntes = nivelDe(progresso.xp).nivel;
  const ganho = premioAtual(progresso, desafio);
  progresso.xp += ganho;
  progresso.concluidos[desafio.id] = { concluido_em: agora.toISOString(), usou_dica: dicasAbertas(progresso, desafio.id) > 0 };

  const hoje = diaLocal(agora);
  if (progresso.ultimo_dia !== hoje) {
    progresso.sequencia_dias = progresso.ultimo_dia === ontem(agora) ? progresso.sequencia_dias + 1 : 1;
    progresso.ultimo_dia = hoje;
  }

  salvar(progresso);
  const nivelDepois = nivelDe(progresso.xp).nivel;
  return {
    primeiraVez: true,
    xpGanho: ganho,
    usouDica: dicasAbertas(progresso, desafio.id) > 0,
    subiuNivel: nivelDepois > nivelAntes,
    nivel: nivelDepois,
    sequencia: progresso.sequencia_dias,
  };
}

/** Preenche o placar do topo (nível, XP e sequência). */
export function mostrarPlacar(elemento, progresso) {
  if (!elemento) return;
  const { nivel, xpNoNivel, xpParaProximo } = nivelDe(progresso.xp);
  const seq = sequenciaAtual(progresso);
  elemento.innerHTML = `
    <span class="ficha">Nível <b>${nivel}</b></span>
    <span class="ficha" title="${xpNoNivel} de ${xpParaProximo} XP para o próximo nível"><b>${progresso.xp}</b> XP</span>
    <span class="ficha">Sequência <b>${seq}</b> ${seq === 1 ? "dia" : "dias"}</span>`;
}
