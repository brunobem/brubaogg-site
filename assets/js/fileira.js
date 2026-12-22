/* A ultima fileira das listas sempre fecha, em qualquer numero de colunas, com ou sem "Ver mais".
   - Com "Ver mais" a mostra: os cartoes que sobrariam na ultima fileira ficam guardados (data-sobra) e aparecem com os proximos.
   - Sem botao (a lista acabou, ou nunca teve): os cartoes que sobram na ultima fileira esticam e ocupam a fileira inteira
     (data-fim). Quando ficam com o dobro da largura ou mais, viram cartao deitado, foto de um lado e texto do outro (data-fim="larga").
     A conta: a grade passa a ter colunas x sobra trilhos; cada cartao comum ocupa "sobra" trilhos e cada um dos ultimos ocupa "colunas".
   Vale para as grades de cartao (.news-grid), as caixas de jogo da Wiki (.wiki-lista), os "Ultimos videos" (.pl-videos) e,
   no tablet, os cartoes pequenos dos blocos da inicial (.bloco-lista).
   Refaz a conta quando a tela muda de largura ou a lista muda. Depois de cada conta avisa com o evento "fileira" (as buscas usam para dizer quantos cartoes estao na tela). */
(function () {
  'use strict';
  var GRADES = '.news-grid, .wiki-lista, .pl-videos, .bloco-lista';
  function botaoDe(grade) {
    var no = grade.nextElementSibling;
    while (no && !(no.classList && no.classList.contains('busca-mais'))) no = no.nextElementSibling;
    if (!no && grade.parentElement) no = grade.parentElement.querySelector(':scope > .busca-mais');
    return no;
  }
  function aMostra(caixa) {
    if (!caixa || caixa.hidden) return false;
    var b = caixa.querySelector('button, a');
    return !!b && !b.hidden;
  }
  function limpar(grade) {
    grade.removeAttribute('data-fecha');
    grade.style.removeProperty('--fecha-trilhos');
    grade.style.removeProperty('--fecha-comum');
    grade.style.removeProperty('--fecha-fim');
    Array.prototype.forEach.call(grade.children, function (c) { c.removeAttribute('data-sobra'); c.removeAttribute('data-fim'); });
  }
  function acertar(grade) {
    limpar(grade);
    if (grade.hidden || !grade.getClientRects().length) return;
    var cartoes = Array.prototype.filter.call(grade.children, function (c) {
      return (c.classList.contains('news-card') || c.classList.contains('bloco-vazio') || c.tagName === 'LI') && !c.classList.contains('featured') && !c.hidden;
    });
    if (!cartoes.length) return;
    var colunas = getComputedStyle(grade).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
    if (colunas < 2) return;
    var sobra = cartoes.length % colunas;
    if (!sobra) return;
    if (aMostra(botaoDe(grade))) {
      if (cartoes.length <= colunas) return;
      for (var i = 0; i < sobra; i++) cartoes[cartoes.length - 1 - i].setAttribute('data-sobra', '');
      return;
    }
    grade.style.setProperty('--fecha-trilhos', String(colunas * sobra));
    grade.style.setProperty('--fecha-comum', String(sobra));
    grade.style.setProperty('--fecha-fim', String(colunas));
    grade.setAttribute('data-fecha', '');
    for (var j = 0; j < sobra; j++) cartoes[cartoes.length - 1 - j].setAttribute('data-fim', colunas / sobra >= 2 ? 'larga' : '');
  }
  function tudo() {
    document.querySelectorAll(GRADES).forEach(acertar);
    document.dispatchEvent(new CustomEvent('fileira'));
  }
  var espera;
  function depois() { clearTimeout(espera); espera = setTimeout(tudo, 60); }
  window.addEventListener('resize', depois);
  new MutationObserver(function (lista) {
    for (var i = 0; i < lista.length; i++) {
      var m = lista[i];
      if (m.type === 'childList' || m.attributeName === 'hidden') { depois(); return; }
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tudo); else tudo();
  window.addEventListener('load', depois);
})();
