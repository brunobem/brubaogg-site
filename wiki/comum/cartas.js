// A volta inteira da carta de curiosidade. Sem este arquivo ela ainda vira (e um <details>), so que de uma vez.
(function () {
  const parado = matchMedia('(prefers-reduced-motion: reduce)');
  function virar(c) {
    if (c.classList.contains('indo')) return;
    if (parado.matches) { c.open = !c.open; return; }
    c.classList.add('indo');
    setTimeout(() => {
      const antes = c.offsetHeight;
      c.open = !c.open;
      c.classList.replace('indo', 'vindo');
      const depois = c.offsetHeight; // no celular a frente e baixa e o verso cresce: a altura vai junto com a volta
      if (antes !== depois) c.animate([{ height: antes + 'px', minHeight: 0, overflow: 'hidden' }, { height: depois + 'px', minHeight: 0, overflow: 'hidden' }], { duration: 260, easing: 'ease-out' });
      setTimeout(() => c.classList.remove('vindo'), 260);
    }, 170);
  }
  document.querySelectorAll('.w-carta').forEach(c => {
    c.classList.add('viva');
    c.querySelector('summary').addEventListener('click', e => { e.preventDefault(); virar(c); });
    c.querySelector('.w-carta-verso').addEventListener('click', e => { // tocar no verso tambem desvira, menos em link ou texto selecionado
      if (!e.target.closest('a') && !String(getSelection())) virar(c);
    });
  });
})();
