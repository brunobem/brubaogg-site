// Filtro e ordem das listas da wiki (inimigos, itens, personagens, puzzles, curiosidades). Uma barra cuida das listas que vem depois dela.
(function () {
  document.querySelectorAll('.w-lista-barra').forEach(barra => {
    const listas = [...document.querySelectorAll('[data-lista]')].filter(l => barra.compareDocumentPosition(l) & Node.DOCUMENT_POSITION_FOLLOWING);
    const botoes = [...barra.querySelectorAll('.w-filtro')], ordem = barra.querySelector('select'), fala = barra.querySelector('[role="status"]');
    function filtrar(f) {
      let n = 0;
      listas.forEach(l => {
        let aqui = 0;
        [...l.children].forEach(x => {
          x.hidden = !!f && !x.dataset.f.split(' ').includes(f);
          if (!x.hidden) aqui++;
        });
        const secao = l.closest('.w-bolsa'); // a secao de item que ficou vazia sai junto com o titulo
        if (secao) secao.hidden = !aqui;
        n += aqui;
      });
      fala.textContent = n + (n === 1 ? ' resultado' : ' resultados');
    }
    function ordenar() {
      listas.forEach(l => l.append(...[...l.children].sort((a, b) => ordem.value === 'n' ? a.dataset.n.localeCompare(b.dataset.n, 'pt') : a.dataset.o - b.dataset.o)));
    }
    function ligar(b) {
      botoes.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      filtrar(b.dataset.f);
    }
    botoes.forEach(b => b.addEventListener('click', () => {
      ligar(b);
      history.replaceState(Object.assign({}, history.state, { filtro: b.dataset.f }), ''); // ao voltar de uma pagina, a lista abre no mesmo filtro
    }));
    const antes = history.state && history.state.filtro && botoes.find(b => b.dataset.f === history.state.filtro);
    if (antes) ligar(antes);
    ordem.addEventListener('change', ordenar);
    barra.hidden = false;
  });
})();
