// Animações que dependem de script. Nada aqui roda para quem pede menos movimento no sistema.

const semMovimento = matchMedia("(prefers-reduced-motion: reduce)");
const parado = () => semMovimento.matches;

// ---------- Cards e títulos aparecendo ao rolar ----------
const observador =
  "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entradas) => {
          for (const e of entradas) {
            if (!e.isIntersecting) continue;
            e.target.classList.remove("esperando");
            e.target.classList.add("aparece");
            observador.unobserve(e.target);
          }
        },
        { threshold: 0.15 }
      )
    : null;

function prepararRevelar(el, ordem = 0) {
  if (!observador || parado() || el.dataset.revelado) return;
  el.dataset.revelado = "1";
  // Só esconde o que ainda está fora da tela: o que já aparece na primeira tela nunca pisca.
  if (el.getBoundingClientRect().top < innerHeight) return;
  el.style.setProperty("--ordem", ordem);
  el.classList.add("esperando");
  observador.observe(el);
}

function prepararTudo() {
  document.querySelectorAll(".secao > h2, .secao > .secao-intro").forEach((el) => {
    el.classList.add("revelar");
    prepararRevelar(el);
  });
  document.querySelectorAll(".revelar-filhos").forEach((lista) => {
    [...lista.children].forEach((filho, i) => prepararRevelar(filho, i));
  });
}
prepararTudo();
// As trilhas chegam depois (vêm do desafios.json)
document.querySelectorAll(".revelar-filhos").forEach((lista) =>
  new MutationObserver(prepararTudo).observe(lista, { childList: true })
);

// ---------- Placar: a ficha de XP pula quando o XP muda ----------
const placar = document.getElementById("placar");
if (placar) {
  let xpAntes = placar.textContent.match(/(\d+)\s*XP/)?.[1];
  new MutationObserver(() => {
    const xp = placar.textContent.match(/(\d+)\s*XP/)?.[1];
    if (xpAntes !== undefined && xp !== xpAntes && !parado()) {
      const ficha = [...placar.querySelectorAll(".ficha")].find((f) => /XP/.test(f.textContent));
      ficha?.classList.add("pulo");
      ficha?.addEventListener("animationend", () => ficha.classList.remove("pulo"), { once: true });
    }
    xpAntes = xp;
  }).observe(placar, { childList: true, subtree: true });
}

// ---------- Tela de desafio ----------
const area = document.getElementById("conteudo");
if (area && document.querySelector("#modelo-desafio")) {
  new MutationObserver(ligarDesafio).observe(area, { childList: true });
  ligarDesafio();
}

function ligarDesafio() {
  const botao = area.querySelector("[data-executar]");
  const resultado = area.querySelector("[data-resultado]");
  const vitoria = area.querySelector("[data-vitoria]");
  if (!botao || botao.dataset.animado) return;
  botao.dataset.animado = "1";

  // Botão Executar ganha um girador enquanto roda
  new MutationObserver(() => botao.classList.toggle("executando", botao.disabled && !botao.dataset.esgotado)).observe(botao, {
    attributes: true,
    attributeFilter: ["disabled"],
  });

  // Saída do terminal aparece linha a linha; erro faz o editor tremer
  new MutationObserver(() => {
    const linhas = resultado.querySelectorAll(":scope > .falhou, :scope > .explicacao, ul > li, .resumo");
    linhas.forEach((l, i) => l.style.setProperty("--i", i));
    const falhou = resultado.querySelector(".resumo.ruim, :scope > .falhou");
    if (falhou && !parado()) {
      const editor = area.querySelector(".editor-janela");
      editor.classList.remove("tremer");
      void editor.offsetWidth; // reinicia a animação
      editor.classList.add("tremer");
    }
  }).observe(resultado, { childList: true });

  // Vitória: XP contando e confete
  new MutationObserver(() => {
    if (vitoria.hidden || parado()) return;
    const xp = vitoria.querySelector(".xp-ganho");
    if (xp) contar(xp);
    confete(vitoria);
  }).observe(vitoria, { attributes: true, attributeFilter: ["hidden"] });
}

function contar(el) {
  const alvo = Number(el.textContent.replace(/\D/g, "")) || 0;
  const inicio = performance.now();
  const duracao = 700;
  const passo = (agora) => {
    const t = Math.min((agora - inicio) / duracao, 1);
    el.textContent = `+${Math.round(alvo * (1 - (1 - t) ** 3))} XP`;
    if (t < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

const PECAS = ["✓", "+", "&", "{ }", "</>", "★"];
const CORES = ["#D7263D", "#2B1A24", "#FFFFFF", "#F7B8D2"];
function confete(origem) {
  const r = origem.getBoundingClientRect();
  const cx = r.left + 80;
  const cy = r.top + r.height / 2;
  for (let i = 0; i < 26; i++) {
    const p = document.createElement("span");
    p.className = "confete";
    p.setAttribute("aria-hidden", "true");
    p.textContent = PECAS[i % PECAS.length];
    p.style.color = CORES[i % CORES.length];
    p.style.textShadow = "0 2px 0 #2B1A24";
    document.body.append(p);
    const ang = Math.random() * Math.PI * 2;
    const dist = 80 + Math.random() * 160;
    const dx = Math.cos(ang) * dist;
    const dy = Math.sin(ang) * dist - 60;
    p.animate(
      [
        { transform: `translate(${cx}px, ${cy}px) scale(0.6) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${cx + dx}px, ${cy + dy}px) scale(1) rotate(${Math.random() * 360 - 180}deg)`, opacity: 1, offset: 0.6 },
        { transform: `translate(${cx + dx * 1.1}px, ${cy + dy + 120}px) scale(0.9)`, opacity: 0 },
      ],
      { duration: 1100 + Math.random() * 400, easing: "cubic-bezier(.2,.8,.3,1)" }
    ).onfinish = () => p.remove();
  }
}
