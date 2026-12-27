// Troca a ordem das caixas na estante. As caixas andam ate o lugar novo quando o navegador sabe animar.
(function () {
  const estante = document.querySelector('.e-estante');
  const botoes = [...document.querySelectorAll('.e-ordem button')];
  const CHAVE = 'estante-' + location.pathname; // a ordem escolhida vale ate fechar a aba
  function arrumar(ordem) {
    const caixas = [...estante.children];
    caixas.sort((a, b) => a.dataset[ordem] - b.dataset[ordem] || a.dataset.historia - b.dataset.historia);
    estante.append(...caixas);
    estante.dataset.ordem = ordem;
    botoes.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ordem === ordem)));
    try { sessionStorage.setItem(CHAVE, ordem); } catch (e) {}
  }
  let guardada;
  try { guardada = sessionStorage.getItem(CHAVE); } catch (e) {}
  if (guardada !== estante.dataset.ordem && botoes.some(b => b.dataset.ordem === guardada)) arrumar(guardada);
  botoes.forEach(b => b.addEventListener('click', () => {
    const ordem = b.dataset.ordem;
    if (ordem === estante.dataset.ordem) return;
    const parado = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || parado) return arrumar(ordem);
    // o nome so existe durante a troca, para nao entrar na passagem de uma pagina para outra
    [...estante.children].forEach(c => { c.style.viewTransitionName = 'caixa-' + c.dataset.historia; });
    const t = document.startViewTransition(() => arrumar(ordem));
    t.finished.finally(() => [...estante.children].forEach(c => { c.style.viewTransitionName = ''; }));
  }));
})();
