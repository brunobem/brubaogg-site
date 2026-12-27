// A busca dentro da wiki de um jogo: nome, apelido e nome original, sem ligar para acento. O indice (busca.json) so e baixado quando a pessoa toca no campo.
(function () {
  const form = document.querySelector('.w-busca');
  if (!form) return;
  const campo = form.querySelector('input'), lista = form.querySelector('.w-achados'), fala = form.querySelector('[role="status"]');
  const raiz = form.dataset.raiz, MAX = 8;
  let indice = null, pedido = null, achados = [], atual = -1;
  // sem acento, a sigla junta (S.T.A.R.S. vira stars) e o resto da pontuacao vira espaco
  const simples = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/(?<![a-z0-9])([a-z])\.(?=[^a-z0-9]|$|[a-z](?![a-z0-9]))/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim();

  function baixar() {
    pedido = pedido || fetch(raiz + 'busca.json').then(r => r.json()).then(x => {
      indice = x.map(i => Object.assign({ s: simples(i.n), o: (i.a || '').split(' | ').map(simples).filter(Boolean) }, i));
      procurar();
    }).catch(() => { pedido = null; });
  }
  function nota(i, q) { // quanto menor, melhor; -1 e nao serve
    const palavras = q.split(' '), outros = ' ' + i.o.join(' | '), tudo = ' ' + i.s + ' |' + outros;
    if (!palavras.every(p => tudo.includes(' ' + p))) return -1; // so vale comeco de palavra: "ada" nao acha "espada"
    if (i.s === q || i.o.includes(q)) return 0;
    if (i.s.startsWith(q)) return 1;
    if (i.s.includes(' ' + q)) return 2;
    if (palavras.every(p => (' ' + i.s).includes(' ' + p))) return 3;
    return outros.includes(' ' + q) ? 4 : 5;
  }
  function distancia(a, b) { // quantas letras mudam de uma palavra para a outra
    let l = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) l = l.reduce((r, _, j) => { r.push(j ? Math.min(l[j] + 1, r[j - 1] + 1, l[j - 1] + (a[i - 1] !== b[j - 1])) : i); return r; }, []);
    return l[b.length];
  }
  function parecido(q) { // o nome mais perto do que foi digitado, ou nada
    const perto = (a, b) => { const d = distancia(a, b); return d <= (a.length < 4 ? 0 : a.length < 7 ? 1 : 2) ? d : 99; };
    const notas = indice.flatMap(i => [i.s, ...i.o].map(n => {
      const soma = q.split(' ').reduce((s, p) => s + Math.min(...n.split(' ').map(x => perto(p, x))), 0);
      return [Math.min(soma, perto(q.replaceAll(' ', ''), n.replaceAll(' ', ''))), i];
    })).filter(x => x[0] < 99);
    return notas.sort((a, b) => a[0] - b[0] || PESO[a[1].t] - PESO[b[1].t] || a[1].s.length - b[1].s.length).map(x => x[1])[0];
  }
  const PESO = { Aba: -.5, Personagem: 0, Chefe: 0, Inimigo: 0, Item: .1, Puzzle: .2, Detonado: .2, Mapa: 0, 'O jogo': .3, Sala: .4 };
  function fechar() {
    lista.hidden = true;
    atual = -1;
    campo.setAttribute('aria-expanded', 'false');
    campo.removeAttribute('aria-activedescendant');
  }
  function procurar() {
    const q = simples(campo.value);
    if (!indice || q.length < 2) { fechar(); fala.textContent = ''; return; }
    achados = indice.map(i => [nota(i, q), i]).filter(x => x[0] >= 0).sort((a, b) => a[0] + PESO[a[1].t] - b[0] - PESO[b[1].t] || a[1].n.localeCompare(b[1].n, 'pt')).slice(0, MAX).map(x => x[1]);
    const quase = achados.length ? null : parecido(q);
    lista.replaceChildren(...(quase ? [quase] : achados).map((i, k) => {
      const li = document.createElement('li'), a = document.createElement('a'), b = document.createElement('b'), t = document.createElement('i');
      li.id = 'w-achado-' + k;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', 'false');
      a.href = raiz + i.u;
      a.tabIndex = -1;
      b.textContent = quase ? 'Você quis dizer ' + i.n + '?' : i.n;
      t.textContent = i.t;
      a.append(b, t);
      if (i.d) { const d = document.createElement('span'); d.textContent = i.d; a.append(d); }
      li.append(a);
      return li;
    }));
    if (!achados.length) lista.append(Object.assign(document.createElement('li'), { className: 'nada', textContent: 'Nada com esse nome nesta wiki. Aperte Enter para buscar em toda a wiki.' }));
    atual = -1;
    campo.removeAttribute('aria-activedescendant');
    lista.hidden = false;
    campo.setAttribute('aria-expanded', 'true');
    fala.textContent = achados.length ? achados.length + (achados.length > 1 ? ' resultados' : ' resultado') : 'Nenhum resultado' + (quase ? '. Você quis dizer ' + quase.n + '?' : '');
  }
  function andar(p) {
    const li = [...lista.querySelectorAll('[role="option"]')];
    if (!li.length || lista.hidden) return;
    if (atual >= 0) li[atual].setAttribute('aria-selected', 'false');
    atual = (atual + p + li.length + (atual < 0 && p < 0 ? 1 : 0)) % li.length;
    li[atual].setAttribute('aria-selected', 'true');
    li[atual].scrollIntoView({ block: 'nearest' });
    campo.setAttribute('aria-activedescendant', li[atual].id);
  }
  campo.addEventListener('focus', () => { baixar(); procurar(); });
  campo.addEventListener('input', () => { baixar(); procurar(); });
  campo.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); andar(e.key === 'ArrowDown' ? 1 : -1); }
    else if (e.key === 'Escape' && !lista.hidden) { e.preventDefault(); fechar(); }
  });
  form.addEventListener('submit', e => { // Enter abre o escolhido, ou o primeiro; sem nenhum, a busca de toda a wiki
    if (simples(campo.value).length < 2) { e.preventDefault(); return; } // vazio nao tira a pessoa do jogo
    if (lista.hidden || (!achados.length && atual < 0)) return;
    e.preventDefault();
    lista.children[Math.max(0, atual)].querySelector('a').click();
  });
  form.addEventListener('focusout', e => { if (!form.contains(e.relatedTarget)) setTimeout(() => { if (!form.contains(document.activeElement)) fechar(); }, 150); });
})();
