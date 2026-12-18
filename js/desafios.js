// Carrega desafios.json e responde perguntas sobre a ordem e o desbloqueio.
// Na Fase 2 só a função carregarTrilhas() muda: passa a buscar na API.

import { estaConcluido } from "./progresso.js";

let cache = null;

export async function carregarTrilhas() {
  if (!cache) {
    const resposta = await fetch("data/desafios.json");
    if (!resposta.ok) throw new Error(`Não consegui carregar os desafios (${resposta.status}).`);
    const dados = await resposta.json();
    cache = dados.trilhas
      .slice()
      .sort((a, b) => a.ordem - b.ordem)
      .map((t) => ({ ...t, desafios: t.desafios.slice().sort((a, b) => a.ordem - b.ordem) }));
  }
  return cache;
}

export function acharDesafio(trilhas, id) {
  for (const trilha of trilhas) {
    const indice = trilha.desafios.findIndex((d) => d.id === id);
    if (indice !== -1) return { trilha, desafio: trilha.desafios[indice], indice };
  }
  return null;
}

/** O primeiro desafio de cada trilha está sempre liberado; os outros abrem quando o anterior é concluído. */
export function estaLiberado(progresso, trilha, indice) {
  return indice === 0 || estaConcluido(progresso, trilha.desafios[indice - 1].id);
}

/** Próximo desafio ainda não concluído: primeiro na mesma trilha, depois nas seguintes. */
export function proximoDesafio(progresso, trilhas, trilhaAtualId = null) {
  const ordem = trilhaAtualId
    ? [...trilhas.filter((t) => t.id === trilhaAtualId), ...trilhas.filter((t) => t.id !== trilhaAtualId)]
    : trilhas;
  for (const trilha of ordem) {
    const d = trilha.desafios.find((x) => !estaConcluido(progresso, x.id));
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
      const marca = feito ? "✓" : i + 1;
      const extra = feito ? '<span class="sr-only"> (concluído)</span>' : "";
      return `<li><a href="${linkDesafio(d.id)}"${atual}><span class="estado${feito ? " feito" : ""}" aria-hidden="true">${marca}</span>${titulo}${extra}</a></li>`;
    })
    .join("");
}
