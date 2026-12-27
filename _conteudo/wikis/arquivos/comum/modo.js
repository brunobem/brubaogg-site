// Modo claro / modo escuro nas paginas de jogo da Wiki. A escolha e a MESMA do resto do site (localStorage "bgg-tema", valor "claro"; padrao: escuro).
// Aqui o <html> ganha data-modo="claro", e nao data-tema: assim as regras do claro do site (roxo e amarelo) nao entram, e cada jogo fica com as cores dele nos dois modos.
// A linha do <head> (LINHA_DO_MODO, gerar.py) le a escolha antes do CSS, para nao piscar.
(function () {
  'use strict';
  var CHAVE = 'bgg-tema', raiz = document.documentElement, botoes = document.querySelectorAll('.tema-botao'), aviso = null, semGuardar = false;
  function claro() { return raiz.getAttribute('data-modo') === 'claro'; }
  function guardado() { try { return window.localStorage.getItem(CHAVE) === 'claro'; } catch (e) { return null; } }
  function aplicar(sim) {
    if (sim) raiz.setAttribute('data-modo', 'claro'); else raiz.removeAttribute('data-modo');
    var nome = sim ? 'Mudar para o modo escuro' : 'Mudar para o modo claro';
    for (var i = 0; i < botoes.length; i++) {
      botoes[i].setAttribute('aria-label', nome);
      botoes[i].setAttribute('title', nome);
      var r = botoes[i].querySelector('.tema-rotulo');
      if (r) r.textContent = sim ? 'Modo escuro' : 'Modo claro';
    }
  }
  function trocar() {
    var sim = !claro();
    raiz.setAttribute('data-trocando', ''); // troca tudo de uma vez: sem isto as letras do menu mudavam aos poucos e sumiam no fundo novo por um instante
    aplicar(sim);
    void raiz.offsetWidth;
    raiz.removeAttribute('data-trocando');
    try { if (sim) window.localStorage.setItem(CHAVE, 'claro'); else window.localStorage.removeItem(CHAVE); semGuardar = false; } catch (e) { semGuardar = true; }
    if (!aviso) { aviso = document.createElement('span'); aviso.className = 'sr-only'; aviso.setAttribute('role', 'status'); document.body.appendChild(aviso); }
    aviso.textContent = sim ? 'Modo claro ligado.' : 'Modo escuro ligado.';
  }
  // outra aba trocou, ou o "voltar" trouxe a pagina guardada no modo antigo
  function conferir() { var g = guardado(); if (g !== null && !semGuardar && g !== claro()) aplicar(g); }
  for (var i = 0; i < botoes.length; i++) botoes[i].addEventListener('click', trocar);
  window.addEventListener('storage', function (e) { if (e.key === CHAVE || e.key === null) conferir(); });
  window.addEventListener('pageshow', conferir);
  aplicar(claro());
})();
