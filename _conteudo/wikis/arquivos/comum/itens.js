// O inventario da wiki, igual para todo jogo. Mostra onde esta o item escolhido; antes do primeiro toque, o painel fica escondido.
(function () {
  const itens = JSON.parse(document.getElementById('dados').textContent);
  const ico = JSON.parse(document.getElementById('icones').textContent);
  const exame = document.getElementById('exame');
  const slots = [...document.querySelectorAll('button.w-slot')];
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x) n.textContent = x; return n; };
  function mostrar(slot) {
    const i = itens[slot.dataset.item];
    slots.forEach(s => s.setAttribute('aria-pressed', String(s === slot)));
    const topo = el('div', 'w-exame-ico');
    topo.innerHTML = ico[i.grupo]; // icone fixo do proprio molde
    const orig = i.original ? el('p', 'w-original', i.original) : '';
    if (orig) orig.lang = 'en';
    const ul = el('ul');
    i.locais.forEach(l => {
      const li = el('li');
      li.append(el('b', '', l.sala + (l.qtd ? ' (' + l.qtd + ')' : '')), el('small', '', l.mapa));
      if (l.onde) li.append(el('span', '', l.onde));
      ul.append(li);
    });
    exame.hidden = false;
    exame.replaceChildren(...[topo, el('h2', '', i.nome), orig, ul].filter(Boolean));
  }
  slots.forEach(s => s.addEventListener('click', () => {
    mostrar(s);
    (matchMedia('(max-width: 820px)').matches ? exame : s).scrollIntoView({ block: 'nearest' });
  }));
  document.querySelectorAll('.w-filtro').forEach(b => b.addEventListener('click', () => { // o item que o filtro esconde sai do painel
    const s = slots.find(x => x.getAttribute('aria-pressed') === 'true');
    if (!s || !b.dataset.f || s.dataset.f.split(' ').includes(b.dataset.f)) return;
    s.setAttribute('aria-pressed', 'false');
    exame.hidden = true;
  }));
})();
