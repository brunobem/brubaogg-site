// Modo claro / modo escuro (22/12/2026), em todas as paginas.
// O padrao e o escuro. So o botao troca: o tema do navegador e o do sistema nao entram na conta (este arquivo nao le nenhum dos dois).
// A escolha fica guardada no navegador da pessoa (localStorage, chave "bgg-tema", valor "claro"); quem volta ao escuro apaga a chave. Nao e cookie e nao vai a servidor nenhum.
// Quem ja escolheu o claro abre no claro sem piscar: a linha que le a chave fica no <head>, antes do CSS (LINHA_DO_TEMA, gerador/saida.mjs).
// Sao tres botoes iguais por pagina (cabecalho, painel do Menu e rodape; botaoTema, gerador/modelos.mjs): todos trocam e todos mudam de nome juntos.
// Sem innerHTML: so troca atributos e texto.
(function () {
  'use strict';
  var CHAVE = 'bgg-tema';
  var COR_DA_BARRA = { escuro: '#302D33', claro: '#eeede6' }; // a cor da barra do navegador do celular (meta theme-color): o fundo da pagina em cada modo
  var raiz = document.documentElement;
  var botoes = document.querySelectorAll('.tema-botao');
  var corDaBarra = document.querySelector('meta[name="theme-color"]');
  var aviso = null; // frase so para leitor de tela, criada na primeira troca
  var semGuardar = false; // o navegador nao deixou guardar: a troca vale so nesta pagina, e a pagina nao volta atras sozinha

  function claroLigado() { return raiz.getAttribute('data-tema') === 'claro'; }
  // true = claro guardado; false = nada guardado (escuro); null = o navegador nao deixa ler
  function guardado() {
    try { return window.localStorage.getItem(CHAVE) === 'claro'; } catch (e) { return null; }
  }

  function mostrar() {
    var claro = claroLigado();
    var nome = claro ? 'Mudar para o modo escuro' : 'Mudar para o modo claro';
    for (var i = 0; i < botoes.length; i++) {
      botoes[i].setAttribute('aria-label', nome);
      botoes[i].setAttribute('title', nome);
      var rotulo = botoes[i].querySelector('.tema-rotulo');
      if (rotulo) rotulo.textContent = claro ? 'Modo escuro' : 'Modo claro';
    }
    if (corDaBarra) corDaBarra.setAttribute('content', claro ? COR_DA_BARRA.claro : COR_DA_BARRA.escuro);
  }

  function aplicar(claro) {
    if (claro) raiz.setAttribute('data-tema', 'claro'); else raiz.removeAttribute('data-tema');
    mostrar();
  }

  // o nome do botao diz o que ele FAZ; depois da troca, o leitor de tela ouve em que modo o site ficou
  function falar(texto) {
    if (!aviso) {
      aviso = document.createElement('span');
      aviso.className = 'sr-only';
      aviso.setAttribute('role', 'status');
      aviso.setAttribute('aria-live', 'polite');
      document.body.appendChild(aviso);
    }
    aviso.textContent = texto;
  }

  function trocar() {
    var claro = !claroLigado();
    aplicar(claro);
    try {
      if (claro) window.localStorage.setItem(CHAVE, 'claro'); else window.localStorage.removeItem(CHAVE);
      semGuardar = false;
    } catch (e) { semGuardar = true; }
    falar(claro ? 'Modo claro ligado.' : 'Modo escuro ligado.');
  }
  for (var i = 0; i < botoes.length; i++) botoes[i].addEventListener('click', trocar);

  // confere a escolha guardada de novo e acerta a pagina (sem mexer se o navegador nao deixa ler ou nao deixou guardar)
  function conferir() {
    var g = guardado();
    if (g === null || semGuardar) return;
    if (g !== claroLigado()) aplicar(g);
  }
  // outra aba do site trocou o modo: esta acompanha
  window.addEventListener('storage', function (e) { if (e.key === CHAVE || e.key === null) conferir(); });
  // "voltar" do navegador: muitos celulares guardam a pagina anterior pronta e nao a carregam de novo; ela pode ter ficado no modo antigo
  window.addEventListener('pageshow', conferir);

  mostrar();
})();
