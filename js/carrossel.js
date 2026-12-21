// No celular os cards rolam para o lado: mostra "deslize" e bolinhas de posição.
export function marcarCarrossel(lista, rotulo) {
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
