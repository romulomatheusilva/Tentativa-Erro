// Carrega desafios.json e responde perguntas sobre a ordem e o desbloqueio.
// Na Fase 2 só a função carregarTrilhas() muda: passa a buscar na API.

import { estaConcluido } from "./progresso.js";

let cache = null;
let areasCache = [];

/** Áreas da página inicial (Web, Python, Java…), na ordem. Chame depois de carregarTrilhas(). */
export function areas() {
  return areasCache;
}

export async function carregarTrilhas() {
  if (!cache) {
    // no-cache: o navegador sempre confere se há desafios novos (o servidor responde 304 se nada mudou)
    const resposta = await fetch("data/desafios.json", { cache: "no-cache" });
    if (!resposta.ok) throw new Error(`Não consegui carregar os desafios (${resposta.status}).`);
    const dados = await resposta.json();
    areasCache = (dados.areas || []).slice().sort((a, b) => a.ordem - b.ordem);
    cache = dados.trilhas
      .slice()
      .sort((a, b) => a.ordem - b.ordem)
      .map((t) => ({ ...t, desafios: t.desafios.slice().sort((a, b) => a.ordem - b.ordem) }));
  }
  return cache;
}

/** Lista dos módulos que já têm treino (data/treino/indice.json). */
export async function modulosDoTreino() {
  const resposta = await fetch("data/treino/indice.json", { cache: "no-cache" });
  if (!resposta.ok) throw new Error(`Não consegui carregar o treino (${resposta.status}).`);
  return (await resposta.json()).modulos;
}

/**
 * Carrega os desafios de treino de um módulo (data/treino/<modulo>.json) e junta às trilhas.
 * Fica fora do desafios.json para a página inicial não baixar centenas de desafios à toa.
 */
export async function carregarTreino(modulo) {
  const trilhas = await carregarTrilhas();
  if (trilhas.some((t) => (t.area === "treino" || t.area === "prova") && t.modulo === modulo)) return trilhas;
  const resposta = await fetch(`data/treino/${encodeURIComponent(modulo)}.json`, { cache: "no-cache" });
  if (!resposta.ok) throw new Error(`Não consegui carregar o treino (${resposta.status}).`);
  const dados = await resposta.json();
  for (const t of dados.trilhas) {
    cache.push({ ...t, desafios: t.desafios.slice().sort((a, b) => a.ordem - b.ordem) });
  }
  return cache;
}

/** Módulo de treino ou de prova de um id ("tr-variaveis-py-3", "pv-variaveis-py-1" → "variaveis"), ou null. */
export function moduloDoTreino(id) {
  const m = /^(?:tr|pv)-([a-z]+)-/.exec(id || "");
  return m ? m[1] : null;
}

export function acharDesafio(trilhas, id) {
  for (const trilha of trilhas) {
    const indice = trilha.desafios.findIndex((d) => d.id === id);
    if (indice !== -1) return { trilha, desafio: trilha.desafios[indice], indice };
  }
  return null;
}

export function estaDominado(progresso, id) {
  return Boolean(progresso.dominados && progresso.dominados[id]);
}

/**
 * O primeiro desafio de cada trilha está sempre liberado. Os outros abrem quando o anterior é
 * concluído, ou quando o teste de nivelamento mostrou que o aluno já domina o anterior.
 */
export function estaLiberado(progresso, trilha, indice) {
  if (trilha.livre) return true; // treino: todos os desafios abertos, na ordem que a pessoa quiser
  if (estaDominado(progresso, trilha.desafios[indice].id)) return true;
  if (indice === 0) return trilhaAberta(progresso, trilha);
  const anterior = trilha.desafios[indice - 1].id;
  return estaConcluido(progresso, anterior) || estaDominado(progresso, anterior);
}

/** Todos os desafios da trilha concluídos (ou liberados pelo teste de nível). */
export function trilhaCompleta(progresso, trilha) {
  return trilha.desafios.every((d) => estaConcluido(progresso, d.id) || estaDominado(progresso, d.id));
}

/** Trilha que vem depois de outra (os níveis de Python) só abre quando a anterior termina. */
export function trilhaRequerida(trilha) {
  return trilha.requer ? (cache || []).find((t) => t.id === trilha.requer) ?? null : null;
}

export function trilhaAberta(progresso, trilha) {
  const anterior = trilhaRequerida(trilha);
  if (!anterior) return true;
  return trilhaCompleta(progresso, anterior) || trilha.desafios.some((d) => estaDominado(progresso, d.id));
}

// Linguagem escolhida em "Comece do zero" (JavaScript ou Python). Fica salva neste navegador.
const CHAVE_LINGUAGEM = "tentativa-e-erro:linguagem-zero";
export function linguagemZero() {
  try {
    return localStorage.getItem(CHAVE_LINGUAGEM) || "py";
  } catch {
    return "py";
  }
}
export function escolherLinguagemZero(linguagem) {
  try {
    localStorage.setItem(CHAVE_LINGUAGEM, linguagem);
  } catch {
    /* sem localStorage: só não lembra a escolha */
  }
}

/** Próximo desafio ainda não concluído: primeiro na mesma trilha, depois nas seguintes. */
export function proximoDesafio(progresso, todas, trilhaAtualId = null) {
  // No treino e na prova o próximo é sempre do mesmo módulo e linguagem: o primeiro que ainda não passou
  const atual = trilhaAtualId ? todas.find((t) => t.id === trilhaAtualId) : null;
  if (atual?.area === "treino" || atual?.area === "prova") return atual.desafios.find((x) => !estaConcluido(progresso, x.id)) ?? null;
  // Dos módulos do zero, só entram os da linguagem escolhida
  const lingua = linguagemZero();
  const trilhas = todas.filter((t) => t.area !== "treino" && t.area !== "prova" && (t.area !== "zero" || t.linguagem === lingua));
  const ordem = trilhaAtualId
    ? [
        ...trilhas.filter((t) => t.id === trilhaAtualId),
        // Depois do nível que acabou, o próximo nível da mesma linguagem
        ...trilhas.filter((t) => t.requer === trilhaAtualId),
        ...trilhas.filter((t) => t.id !== trilhaAtualId && t.requer !== trilhaAtualId),
      ]
    : trilhas;
  for (const trilha of ordem) {
    if (!trilhaAberta(progresso, trilha)) continue;
    const d = trilha.desafios.find((x) => !estaConcluido(progresso, x.id) && !estaDominado(progresso, x.id));
    if (d) return d;
  }
  return null;
}

export function linkDesafio(id) {
  return `desafio.html?id=${encodeURIComponent(id)}`;
}

export function escaparHtml(texto) {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Markdown mínimo dos enunciados: `código` e **negrito**. */
export function formatarEnunciado(texto) {
  return escaparHtml(texto)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
}

/** Lista de desafios de uma trilha, com o estado de cada um. */
export function listaDaTrilha(progresso, trilha, atualId = null) {
  return trilha.desafios
    .map((d, i) => {
      const feito = estaConcluido(progresso, d.id);
      const liberado = estaLiberado(progresso, trilha, i);
      const titulo = escaparHtml(d.titulo);
      if (!liberado) {
        return `<li><span class="bloqueado"><span class="estado trancado" aria-hidden="true">${i + 1}</span>${titulo}<span class="sr-only"> (bloqueado: conclua o anterior)</span></span></li>`;
      }
      const atual = d.id === atualId ? ' aria-current="page"' : "";
      const dominado = !feito && estaDominado(progresso, d.id);
      const marca = feito ? "✓" : dominado ? "★" : i + 1;
      const classe = feito ? " feito" : dominado ? " dominado" : "";
      const extra = feito
        ? '<span class="sr-only"> (concluído)</span>'
        : dominado
          ? '<span class="sr-only"> (liberado pelo teste de nível)</span>'
          : "";
      return `<li><a href="${linkDesafio(d.id)}"${atual}><span class="estado${classe}" aria-hidden="true">${marca}</span>${titulo}${extra}</a></li>`;
    })
    .join("");
}
