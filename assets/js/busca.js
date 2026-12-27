/* Busca do BRUBAOGG.
 *  - Em toda pagina: sugestoes ao digitar no campo do cabecalho (matérias pelo Pagefind; tags e paginas pelo atalhos.json).
 *  - Em busca.html: lista de resultados com filtro por categoria e "Ver mais" (30 a cada clique). Sem texto digitado mostra as
 *    materias mais recentes (arquivos por mes em assets/data/lista/). O estado fica na URL (?q=&cat=&n=).
 *  Nada e baixado ate a pessoa digitar (ou abrir busca.html). Falha de rede nunca fica "gravada": a proxima tentativa baixa de novo.
 *  Todo texto entra na pagina por textContent/createTextNode (nunca innerHTML). Funcoes puras ficam em window.BrubaoBusca (testes). */
(function () {
  'use strict';

  const PASSO = 30;
  const MAX_N = 1500;
  const MAX_Q = 200;
  const MAX_SUGESTOES = 5;
  const MAX_ATALHOS = 3;
  const MAX_PERSONAGENS = 3; // entram a mais: nao tiram o lugar das sugestoes de jogo, tag e materia

  /* ---------------- funcoes puras ---------------- */
  // sem acento, minusculo
  function norm(s) {
    return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }
  // texto comparavel: sem acento, sem pontuacao, espacos unicos ("gta-6" e "GTA 6" viram "gta 6")
  // a sigla vira uma palavra so ("S.T.A.R.S." = "stars"): sem isto, os pontos a partem em letras soltas
  function chave(s) {
    return norm(s).replace(/(^|[^a-z0-9])((?:[a-z]\.){2,}[a-z]?)(?![a-z0-9])/g, (m, antes, sigla) => antes + sigla.replace(/\./g, '')).replace(/[\s!-/:-@[-`{-~]+/g, ' ').trim();
  }
  // formas de escrever a mesma coisa: "gta6" tambem vale "gta 6", "ps5" vale "ps 5". A primeira e a que a pessoa digitou.
  function variantes(q) {
    const base = chave(q);
    if (!base) return [];
    const separado = base.replace(/([a-z])(\d)/g, '$1 $2').replace(/(\d)([a-z])/g, '$1 $2');
    return separado === base ? [base] : [base, separado];
  }
  // 1 letra so (ou nada) nao e busca: mostra os mais recentes
  function consultaValida(q) {
    return chave(q).length >= 2;
  }
  // "forte" = pontuacao de pelo menos 40% da melhor da busca SEM filtro de categoria. Os fortes vem primeiro (mais novo na frente);
  // depois os fracos (tambem do mais novo para o mais velho). rel e dat tem os mesmos resultados: rel por relevancia, dat por data.
  function combinar(rel, dat, topo) {
    const corte = topo * 0.4, fortes = {};
    rel.forEach((x) => { if (x.score >= corte) fortes[x.id] = true; });
    return dat.filter((x) => fortes[x.id]).concat(dat.filter((x) => !fortes[x.id]));
  }
  // O Pagefind, quando nao acha a palavra, tenta pedacos cada vez menores dela ate sobrar uma letra ("xyzqwk" virava "x" e trazia 38 materias).
  // Aqui se confere, nos primeiros resultados (ate CONFERE), se cada palavra digitada existe mesmo nas materias. Se alguma nao existe em
  // nenhuma delas, a busca nao tem resultado.
  // O Pagefind procura pela RAIZ da palavra ("jogando" vira "jog" e acha "jogo", "jogar", "jogador"): por isso duas palavras sao a mesma
  // quando uma e o comeco da outra, quando so as 2 ultimas letras mudam ("jogos" e "jogo", "residnt" e "resident"), ou quando tem o mesmo
  // comeco (3 letras ou mais) e o que sobra de cada uma e um fim comum do portugues ("jog|ando" e "jog|o", "anunci|ando" e "anunci|ou").
  // "bananada" nao vale "bananza": "za" nao e fim de palavra.
  const CONFERE = 10;
  const NO_TITULO = 24;
  const FIM_DE_PALAVRA = /^[aeiou]{0,2}(?:s|r|m|u|i|l|ndo|d[ao]s?|v[ae][ms]?|ri[ao]m?|mos|r[ae]m|ss[ae]m?|ment[eo]s?|dor(?:[ae]s?)?|vel|veis|c[ao]o|coes|nt[ae]s?|dades?|is|ns|[rl]es)?$/;
  function mesmaPalavra(w, x) {
    if (x.indexOf(w) === 0) return true;
    let igual = 0;
    while (igual < w.length && igual < x.length && w[igual] === x[igual]) igual++;
    if (igual < 3) return false;
    if (igual >= w.length - 2) return true;
    return FIM_DE_PALAVRA.test(w.slice(igual)) && FIM_DE_PALAVRA.test(x.slice(igual));
  }
  // das palavras digitadas (ja em "chave"), devolve as que NAO existem no texto
  function palavrasQueFaltam(palavras, textoDaPagina) {
    const nomes = chave(textoDaPagina).split(' ');
    return palavras.filter((w) => !nomes.some((x) => mesmaPalavra(w, x)));
  }
  function casaDeVerdade(q, textoDaPagina) {
    return !palavrasQueFaltam(chave(q).split(' ').filter(Boolean), textoDaPagina).length;
  }
  // G6 (22/12/2026): o titulo "tem tudo o que foi digitado" quando cada palavra digitada e o comeco de uma palavra do titulo; NUMERO tem de ser igual
  // ("resident evil 4" casa "Resident Evil 4 Remake", nao "Resident Evil Requiem" nem "Resident Evil 2"). Essas materias vao para a frente da lista.
  function tituloTemTudo(q, titulo) {
    const nomes = chave(titulo).split(' ');
    return variantes(q).some((v) => { const toks = v.split(' ').filter(Boolean); return toks.length > 0 && toks.every((t) => nomes.some((w) => (/^\d+$/.test(t) ? w === t : w.indexOf(t) === 0))); });
  }
  // M10: nome mais parecido com o que foi digitado (erro de digitacao): distancia de edicao entre os textos sem espaco; so vale se for pequena
  function distancia(a, b) {
    if (Math.abs(a.length - b.length) > 3) return 99;
    let ant = []; for (let j = 0; j <= b.length; j++) ant[j] = j;
    for (let i = 1; i <= a.length; i++) {
      const atual = [i];
      for (let j = 1; j <= b.length; j++) atual[j] = Math.min(ant[j] + 1, atual[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      ant = atual;
    }
    return ant[b.length];
  }
  function parecidos(nomes, q, max) {
    const alvo = chave(q).replace(/ /g, '');
    if (alvo.length < 4) return [];
    const limite = alvo.length <= 6 ? 1 : alvo.length <= 12 ? 2 : 3, vistos = {};
    return nomes.map((t) => ({ t: t, d: distancia(alvo, chave(t).replace(/ /g, '')) })).filter((x) => x.d <= limite && !vistos[chave(x.t)] && (vistos[chave(x.t)] = true)).sort((a, b) => a.d - b.d).slice(0, max || 3).map((x) => x.t);
  }
  // estado da pagina de resultados <-> URL
  function estadoDaUrl(search) {
    const p = new URLSearchParams(search);
    let n = parseInt(p.get('n'), 10);
    if (!(n >= PASSO)) n = PASSO;
    n = Math.min(Math.ceil(n / PASSO) * PASSO, MAX_N);
    return { q: (p.get('q') || '').slice(0, MAX_Q), cat: (p.get('cat') || '').slice(0, 40), n: n };
  }
  function urlDoEstado(e) {
    const p = new URLSearchParams();
    if (e.q.trim()) p.set('q', e.q.trim());
    if (e.cat) p.set('cat', e.cat);
    if (e.n > PASSO) p.set('n', String(e.n));
    const s = p.toString();
    return s ? '?' + s : '';
  }
  // atalho (tag ou pagina) casa quando TODAS as palavras digitadas sao comeco de alguma palavra do nome
  function casaAtalho(atalho, variante) {
    const toks = variante.split(' '), nomes = chave(atalho.t).split(' ');
    return toks.every((t) => nomes.some((w) => w.indexOf(t) === 0));
  }
  function atalhosPara(lista, q) {
    const vs = variantes(q), exato = chave(q);
    return lista.filter((a) => vs.some((v) => casaAtalho(a, v)))
      // P2: nome igual ao digitado primeiro; depois a Wiki do jogo (a pagina que junta tudo); depois o nome mais curto
      .sort((a, b) => (chave(b.t) === exato) - (chave(a.t) === exato) || (b.c === 'Wiki') - (a.c === 'Wiki') || chave(a.t).split(' ').length - chave(b.t).split(' ').length);
  }
  // personagens da wiki (assets/data/personagens.json, um por pessoa): casa pelo nome ou por um apelido; o nome exato primeiro, depois quem esta em mais jogos
  function personagensPara(lista, q) {
    const vs = variantes(q), exato = chave(q);
    if (!consultaValida(q)) return [];
    const nomes = (p) => [p.t].concat(p.a || []);
    const e = (p) => nomes(p).some((n) => chave(n) === exato);
    return lista.filter((p) => nomes(p).some((n) => vs.some((v) => casaAtalho({ t: n }, v))))
      .sort((a, b) => e(b) - e(a) || b.n - a.n || chave(a.t).localeCompare(chave(b.t), 'pt-BR'));
  }
  // a busca de /wiki tem resultado para o digitado? Mesma regra do secao.js: cada palavra e o comeco de uma palavra do nome ou de um apelido
  function temNaWiki(d, q) {
    if (!d || !consultaValida(q)) return false;
    const nomesDe = (i) => [i.n].concat(i.a ? i.a.split(' | ') : []);
    const tem = (texto, jogo) => {
      const palavras = texto.split(' ');
      const casa = (nomes) => { const t = ' ' + nomes.map(chave).join(' | '); return palavras.every((w) => t.indexOf(' ' + w) >= 0); };
      return (d.itens || []).some((i) => (jogo === undefined || i.j === jogo) && casa(nomesDe(i))) || (d.pessoas || []).some((p) => (jogo === undefined || p.g.some((g) => g[0] === jogo)) && [p.n].concat(p.a || []).some((n) => casa([n])));
    };
    const texto = chave(q);
    if (tem(texto)) return true;
    // como no secao.js: o nome de um jogo junto ("nemesis re3") vale o resto dentro daquele jogo
    const nomes = [].concat(...(d.itens || []).filter((i) => i.t === 'Jogo').map((i) => nomesDe(i).map((n) => ({ n: ' ' + chave(n) + ' ', j: i.j })))).sort((a, b) => b.n.length - a.n.length);
    const achado = nomes.find((x) => (' ' + texto + ' ').indexOf(x.n) >= 0);
    const resto = achado ? (' ' + texto + ' ').replace(achado.n, ' ').trim() : '';
    return consultaValida(resto) && tem(resto, achado.j);
  }
  function fmtData(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Sao_Paulo' });
  }
  // so caminhos do proprio site (letras, numeros, - _ . /, sem comecar por barra) e imagens https
  const caminhoSeguro = (u) => typeof u === 'string' && /^[\w-][\w\-./]*(?:#[\w-]+)?$/.test(u) && u.indexOf('..') < 0; // pode terminar numa ancora (#gta-6: a lista da tag dentro da Wiki) // nunca comeca com / (// e outro site)
  // destino de uma sugestao: um caminho do site, ou a busca da Wiki ja com o nome (quem esta em mais de um jogo)
  const destinoSeguro = (u) => caminhoSeguro(u) || (typeof u === 'string' && /^wiki\?q=[\w%.\-]+$/.test(u));
  const imagemSegura = (u) => typeof u === 'string' && (/^https:\/\/[\w.\-]+\/[\w\-./]+$/.test(u) || /^\/assets\/img\/(?:m\/[a-z0-9_-]+\/)?[\w\-.]+$/.test(u)); // https ou uma imagem do proprio site (capa da Wiki, imagem propria de uma materia em /assets/img/m/<id>/); nunca //outro-site

  const api = { temNaWiki: temNaWiki, personagensPara: personagensPara,destinoSeguro: destinoSeguro, PASSO: PASSO, norm: norm, chave: chave, variantes: variantes, consultaValida: consultaValida, combinar: combinar, estadoDaUrl: estadoDaUrl, urlDoEstado: urlDoEstado, atalhosPara: atalhosPara, casaAtalho: casaAtalho, casaDeVerdade: casaDeVerdade, tituloTemTudo: tituloTemTudo, parecidos: parecidos, mesmaPalavra: mesmaPalavra, palavrasQueFaltam: palavrasQueFaltam, fmtData: fmtData, caminhoSeguro: caminhoSeguro, imagemSegura: imagemSegura };
  // o navegador de verdade importa modulos assim; os testes trocam esta funcao por uma de mentira
  api.importar = (url) => import(url);
  window.BrubaoBusca = api;

  const form = document.querySelector('form.search');
  if (!form) return;
  const base = form.getAttribute('data-base') || '';
  const input = form.querySelector('input');
  const box = form.querySelector('.search-results');
  const aviso = document.getElementById('search-status');
  const url = (rel) => new URL(base + rel, document.baseURI).href;

  /* ---------------- carregamento (sem gravar falha) ---------------- */
  // devolve uma funcao que baixa uma vez e guarda o RESULTADO; se falhar, a proxima chamada tenta de novo
  function umaVez(fn) {
    let prom = null;
    return function () {
      if (!prom) prom = fn().catch((e) => { prom = null; throw e; });
      return prom;
    };
  }
  const lerJson = (rel) => fetch(url(rel), { cache: 'default' }).then((r) => { if (!r.ok) throw new Error(rel + ': ' + r.status); return r.json(); });
  const carregarAtalhos = umaVez(() => lerJson('assets/data/atalhos.json'));
  const carregarPersonagens = umaVez(() => lerJson('assets/data/personagens.json'));
  const carregarWiki = umaVez(() => lerJson('assets/data/secao/wiki-paginas.json'));
  // o caminho para a busca da Wiki, quando ela tem o que mostrar (a busca do site so le materias)
  const wikiTem = (q) => carregarWiki().then((d) => temNaWiki(d, q), () => false);
  const paginaDaWiki = (q) => base + 'wiki?q=' + encodeURIComponent(q.trim());
  const carregarManifesto =umaVez(() => lerJson('assets/data/lista/manifesto.json'));
  const carregarPagefind = umaVez(() => api.importar(url('pagefind/pagefind.js')).then((pf) => Promise.resolve(pf.options ? pf.options({ excerptLength: 22 }) : null).then(() => pf)));

  // busca no Pagefind: devolve { lista: [{ id, score, data }], totais: { categoria: n } }.
  // O Pagefind so devolve contagens de um filtro quando o pedido usa esse filtro: por isso, sem categoria escolhida, o pedido filtra por
  // "qualquer uma das categorias" (resultado igual ao sem filtro) so para trazer as contagens dos botoes.
  function pesquisarVariante(pf, q, categoria, todasCats) {
    const doTodas = todasCats && todasCats.length ? { categoria: { any: todasCats } } : {};
    const filtros = categoria ? { categoria: { any: [categoria] } } : doTodas;
    const buscas = [pf.search(q, { filters: filtros }), pf.search(q, { filters: filtros, sort: { data: 'desc' } })];
    if (categoria) buscas.push(pf.search(q, { filters: doTodas })); // a regua de "forte" vem da busca sem filtro de categoria
    return Promise.all(buscas).then((r) => {
      const todas = categoria ? r[2] : r[0];
      const topo = todas.results.length ? todas.results[0].score : 0;
      const lista = combinar(r[0].results, r[1].results, topo);
      const totais = (todas.totalFilters && todas.totalFilters.categoria) || {};
      if (!r[0].results.length) return { lista: lista, totais: totais };
      // titulo igual ao digitado vai para o topo, mesmo que haja materia mais nova tambem forte
      const melhor = r[0].results[0];
      return melhor.data().then((d) => {
        const meta = d.meta || {};
        return existeMesmo(q, r[0].results).then((existe) => {
          if (!existe) return { lista: [], totais: {} }; // a palavra nao existe: o Pagefind so casou um pedaco dela
          // G6: entre os NO_TITULO mais relevantes, quem tem no titulo tudo o que foi digitado vai para a frente (na ordem em que ja estava: o mais novo primeiro)
          return Promise.all(r[0].results.slice(0, NO_TITULO).map((x) => x.data().then((dx) => (tituloTemTudo(q, (dx.meta || {}).title) ? x.id : null), () => null))).then((ids) => {
            const noTitulo = {};
            ids.forEach((id) => { if (id) noTitulo[id] = true; });
            const ordenada = lista.filter((x) => noTitulo[x.id]).concat(lista.filter((x) => !noTitulo[x.id]));
            return { lista: chave(meta.title) === chave(q) ? [melhor].concat(ordenada.filter((x) => x.id !== melhor.id)) : ordenada, totais: totais };
          });
        });
      });
    });
  }
  // Cada palavra digitada tem de existir em alguma das primeiras materias (titulo, resumo, endereco ou texto). Olha uma por vez e para
  // assim que todas as palavras apareceram: na busca comum basta a primeira materia, que ja esta baixada.
  function existeMesmo(q, resultados) {
    let faltam = chave(q).split(' ').filter(Boolean);
    const olhar = (i) => {
      if (!faltam.length) return Promise.resolve(true);
      if (i >= resultados.length || i >= CONFERE) return Promise.resolve(false);
      return resultados[i].data().then((d) => {
        const meta = d.meta || {};
        faltam = palavrasQueFaltam(faltam, [meta.title, meta.resumo, meta.end, d.content].join(' '));
        return olhar(i + 1);
      });
    };
    return olhar(0);
  }
  function pesquisar(q, categoria, todasCats) {
    const vs = variantes(q);
    return carregarPagefind().then((pf) => {
      const tenta = (i) => pesquisarVariante(pf, vs[i], categoria, todasCats).then((r) => (r.lista.length || i + 1 >= vs.length ? r : tenta(i + 1)));
      return tenta(0);
    });
  }
  // dados de um resultado do Pagefind no formato dos arquivos de lista
  function itemDoPagefind(d) {
    const meta = d.meta || {}, filtros = d.filters || {};
    return { t: meta.title || '', u: String(meta.end || d.url || '').replace(/^\//, ''), /* meta "end" = o endereco publico (sem .html nas paginas novas); o Pagefind so sabe o nome do arquivo */ c: (filtros.categoria && filtros.categoria[0]) || '', i: meta.image || '', dt: meta.data || '', r: meta.resumo || '', ex: d.excerpt || '' };
  }
  api.itemDoPagefind = itemDoPagefind;

  /* ---------------- pecas de tela ---------------- */
  function el(tag, props, filhos) {
    const e = document.createElement(tag);
    Object.keys(props || {}).forEach((k) => { e[k] = props[k]; });
    (filhos || []).forEach((f) => { if (f) e.appendChild(typeof f === 'string' ? document.createTextNode(f) : f); });
    return e;
  }
  // trecho do Pagefind: so texto e <mark>; qualquer outra coisa vira texto puro
  function trechoComDestaque(destino, html) {
    const doc = new DOMParser().parseFromString('<body>' + html, 'text/html');
    doc.body.childNodes.forEach((n) => {
      if (n.nodeName === 'MARK') destino.appendChild(el('mark', { textContent: n.textContent }));
      else destino.appendChild(document.createTextNode(n.textContent));
    });
  }
  const icones = {};
  const modeloIcones = document.getElementById('busca-icones');
  if (modeloIcones) modeloIcones.content.querySelectorAll('[data-cat]').forEach((s) => { icones[s.getAttribute('data-cat')] = s.firstElementChild; });

  // mesmo desenho do cartao gerado no HTML (modelos.mjs, cartao)
  function cartao(it) {
    if (!caminhoSeguro(it.u)) return null;
    const a = el('a', { className: 'news-card', href: base + it.u });
    const thumb = el('span', { className: 'thumb' });
    if (imagemSegura(it.i)) thumb.appendChild(el('img', { src: it.i, alt: '', loading: 'lazy' }));
    const tag = el('span', { className: 'tag' });
    if (icones[it.c]) tag.appendChild(icones[it.c].cloneNode(true));
    tag.appendChild(document.createTextNode(' ' + it.c));
    const corpo = el('span', { className: 'news-body' }, [tag, el('b', { className: 'news-title', textContent: it.t })]);
    if (it.ex || it.r) {
      const ex = el('span', { className: 'news-excerpt' });
      if (it.ex) trechoComDestaque(ex, it.ex); else ex.textContent = it.r;
      corpo.appendChild(ex);
    }
    if (it.dt) corpo.appendChild(el('small', { className: 'news-date', textContent: fmtData(it.dt) }));
    a.appendChild(thumb);
    a.appendChild(corpo);
    return a;
  }

  api.cartao = cartao;

  // linha da lista de sugestoes (miniatura, titulo e "Categoria · data")
  function linhaSugestao(it, indice) {
    if (!destinoSeguro(it.u)) return null;
    const a = el('a', { href: base + it.u, id: 'sug-' + indice, tabIndex: -1 });
    a.setAttribute('role', 'option');
    if (imagemSegura(it.i)) a.appendChild(el('img', { src: it.i, alt: '', loading: 'lazy' }));
    a.appendChild(el('span', { className: 'sr-txt' }, [el('b', { textContent: it.t }), el('small', { textContent: it.c + (it.dt ? ' · ' + fmtData(it.dt) : '') })]));
    return a;
  }

  /* ---------------- sugestoes (caixa abaixo do campo, em todas as paginas) ---------------- */
  const sug = { seq: 0, ativo: -1, itens: [], q: '', pronta: Promise.resolve() };
  const naPaginaDeBusca = !!document.getElementById('busca-lista');
  let atraso = null;

  function anunciar(texto) { if (aviso) aviso.textContent = texto; }
  function abrir(sim) {
    box.hidden = !sim;
    input.setAttribute('aria-expanded', sim ? 'true' : 'false');
    if (!sim) { sug.ativo = -1; input.removeAttribute('aria-activedescendant'); }
  }
  function marcar() {
    const opcoes = box.querySelectorAll('[role="option"]');
    opcoes.forEach((a, i) => {
      a.classList.toggle('on', i === sug.ativo);
      a.setAttribute('aria-selected', i === sug.ativo ? 'true' : 'false');
    });
    if (sug.ativo >= 0 && opcoes[sug.ativo]) {
      input.setAttribute('aria-activedescendant', opcoes[sug.ativo].id);
      if (opcoes[sug.ativo].scrollIntoView) opcoes[sug.ativo].scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  }
  function mensagemNaCaixa(texto, tentarDeNovo) {
    box.textContent = '';
    const p = el('p', { className: 'sr-empty', textContent: texto });
    if (tentarDeNovo) {
      p.appendChild(document.createTextNode(' '));
      const b = el('button', { type: 'button', className: 'sr-retry', textContent: 'Tentar de novo' });
      b.addEventListener('click', () => { input.focus(); sugerir(input.value); });
      p.appendChild(b);
    }
    box.appendChild(p);
    abrir(true);
  }

  function sugerir(valor) {
    const minha = ++sug.seq;
    sug.itens = []; sug.q = valor;
    if (!consultaValida(valor)) { box.classList.remove('carregando'); box.textContent = ''; abrir(false); anunciar(''); sug.pronta = Promise.resolve(); return sug.pronta; }
    box.classList.add('carregando'); // P4: as sugestoes da busca anterior ficam apagadas ate as novas chegarem
    const naWiki = wikiTem(valor);
    // o ultimo item da caixa, quando a Wiki tem resultado; chega depois das sugestoes, sem atrasa-las
    const linkDaWiki = () => naWiki.then((tem) => {
      if (!tem || minha !== sug.seq) return;
      const a = el('a', { href: paginaDaWiki(valor), className: 'sr-all', id: 'sug-wiki', tabIndex: -1, textContent: 'Procurar na wiki' });
      a.setAttribute('role', 'option');
      box.appendChild(a);
    });
    sug.pronta = Promise.all([carregarAtalhos().catch(() => []), pesquisar(valor, ''), carregarPersonagens().catch(() => [])]).then((r) => {
      if (minha !== sug.seq) return;
      box.classList.remove('carregando');
      const atalhos = atalhosPara(r[0], valor).slice(0, MAX_ATALHOS).map((a) => ({ t: a.t, u: a.u, c: a.c, i: '', dt: '' }));
      const pessoas = personagensPara(r[2], valor).slice(0, MAX_PERSONAGENS).map((p) => ({ t: p.t, u: p.u, c: p.c, i: '', dt: '' }));
      return Promise.all(r[1].lista.slice(0, Math.max(2, MAX_SUGESTOES - atalhos.length)).map((x) => x.data())).then((dados) => {
        if (minha !== sug.seq) return;
        // o atalho de nome igual ao digitado continua em 1o; depois as pessoas; depois o resto, na ordem de sempre
        const vs = variantes(valor), iguais = atalhos.filter((a) => vs.indexOf(chave(a.t.replace(/ \(Wiki\)$/, ''))) >= 0);
        const outros = atalhos.filter((a) => iguais.indexOf(a) < 0).concat(dados.map(itemDoPagefind)).slice(0, MAX_SUGESTOES - iguais.length);
        sug.itens = iguais.concat(pessoas, outros);
        box.textContent = '';
        sug.ativo = -1;
        if (!sug.itens.length) { mensagemNaCaixa('Nenhum resultado para "' + valor.trim() + '".'); anunciar('Nenhum resultado'); return linkDaWiki(); }
        sug.itens.forEach((it, i) => { const l = linhaSugestao(it, i); if (l) box.appendChild(l); });
        const todos = el('a', { href: paginaDeResultados(valor.trim()), className: 'sr-all', id: 'sug-todos', tabIndex: -1, textContent: 'Ver todos os resultados para "' + valor.trim() + '"' });
        todos.setAttribute('role', 'option');
        box.appendChild(todos);
        abrir(true);
        anunciar(sug.itens.length + (sug.itens.length === 1 ? ' sugestão' : ' sugestões') + '. Use as setas para cima e para baixo e Enter.');
        return linkDaWiki();
      });
    }).catch(() => {
      if (minha !== sug.seq) return;
      box.classList.remove('carregando');
      mensagemNaCaixa('Não foi possível carregar a busca agora.', true);
      anunciar('Não foi possível carregar a busca');
    });
    return sug.pronta;
  }
  const paginaDeResultados = (q) => base + 'busca.html' + urlDoEstado({ q: q, cat: '', n: PASSO });

  // Enter: sugestao marcada -> vai para ela; nome igual ao digitado (materia, tag ou pagina) -> vai direto; senao -> pagina de resultados
  function irParaBusca() {
    const q = input.value.trim();
    if (!q) return;
    const marcada = sug.ativo >= 0 ? box.querySelectorAll('[role="option"]')[sug.ativo] : null;
    if (marcada) { window.location.href = marcada.href; return; }
    (sug.q === input.value ? sug.pronta : sugerir(input.value)).catch(() => {}).then(() => {
      const vs = variantes(q);
      const exato = sug.itens.filter((it) => vs.indexOf(chave(it.t)) >= 0)[0];
      window.location.href = exato && destinoSeguro(exato.u) ? base + exato.u : paginaDeResultados(q);
    });
  }

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (naPaginaDeBusca) { clearTimeout(atraso); estadoBusca.q = input.value; estadoBusca.n = PASSO; desenhar(false); return; }
    irParaBusca();
  });
  input.addEventListener('input', () => {
    if (naPaginaDeBusca) { clearTimeout(atraso); atraso = setTimeout(() => { estadoBusca.q = input.value; estadoBusca.n = PASSO; desenhar(false); }, 200); return; }
    clearTimeout(atraso);
    atraso = setTimeout(() => sugerir(input.value), 120);
  });
  input.addEventListener('focus', () => { if (!naPaginaDeBusca && consultaValida(input.value) && box.hidden) sugerir(input.value); });
  input.addEventListener('keydown', (ev) => {
    const n = box.querySelectorAll('[role="option"]').length;
    if (ev.key === 'ArrowDown' && n && !box.hidden) { ev.preventDefault(); sug.ativo = (sug.ativo + 1) % n; marcar(); }
    else if (ev.key === 'ArrowUp' && n && !box.hidden) { ev.preventDefault(); sug.ativo = sug.ativo < 0 ? n - 1 : (sug.ativo - 1 + n) % n; marcar(); } // P24: sem nada marcado, a seta para cima comeca pelo ultimo
    else if (ev.key === 'ArrowDown' && box.hidden && !naPaginaDeBusca && consultaValida(input.value)) { ev.preventDefault(); sugerir(input.value); }
    else if (ev.key === 'Escape' && !box.hidden) { ev.preventDefault(); abrir(false); }
  });
  // sair do campo com Tab (ou ir para fora do formulario por qualquer caminho) fecha a lista
  form.addEventListener('focusout', (ev) => { if (ev.relatedTarget && !form.contains(ev.relatedTarget)) abrir(false); });
  document.addEventListener('click', (ev) => { if (!form.contains(ev.target)) abrir(false); });
  box.tabIndex = -1; // clicar na barra de rolagem da lista nao tira o foco do formulario

  /* ---------------- G5: "voltar" devolve a pessoa ao lugar da lista ---------------- */
  // As listas crescem por JavaScript ("Ver mais", resultados da busca). Ao voltar de uma materia, o navegador recarrega a pagina com a lista curta, tenta
  // devolver a rolagem antes de a lista crescer e a pessoa cai no topo. Aqui a altura e guardada ao sair e devolvida quando a lista termina de montar.
  // So age quando a pessoa chegou pelo voltar/avancar e ainda nao rolou a pagina por conta propria.
  const chaveDaRolagem = 'rolagem:' + window.location.pathname;
  let voltou = false;
  try { const nav = performance.getEntriesByType('navigation')[0]; voltou = !!nav && nav.type === 'back_forward'; } catch (e) { /* navegador antigo: sem devolucao */ }
  // guarda a altura e, mais firme que ela, o primeiro cartao que estava na tela e a que distancia do alto (a lista pode remontar com uma fileira diferente)
  window.addEventListener('pagehide', () => {
    try {
      const g = { u: window.location.search, y: Math.round(window.scrollY) };
      const cartoes = document.querySelectorAll('[data-lista] .news-card, #busca-lista .news-card');
      for (let i = 0; i < cartoes.length; i++) {
        const r = cartoes[i].getBoundingClientRect();
        if (r.height && r.bottom > 0) { g.h = cartoes[i].getAttribute('href'); g.t = Math.round(r.top); break; }
      }
      sessionStorage.setItem(chaveDaRolagem, JSON.stringify(g));
    } catch (e) { /* armazenamento bloqueado */ }
  });
  let mexeu = false;
  ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach((t) => window.addEventListener(t, () => { mexeu = true; }, { passive: true, once: true }));
  function devolverRolagem() {
    if (!voltou || mexeu) return;
    voltou = false; // uma vez so
    let g = null;
    try { g = JSON.parse(sessionStorage.getItem(chaveDaRolagem) || 'null'); } catch (e) { g = null; }
    if (!g || g.u !== window.location.search || !(g.y > 0)) return;
    const ir = () => {
      if (mexeu) return;
      let y = g.y;
      if (typeof g.h === 'string') {
        const cartoes = document.querySelectorAll('[data-lista] .news-card, #busca-lista .news-card');
        for (let i = 0; i < cartoes.length; i++) {
          if (cartoes[i].getAttribute('href') !== g.h) continue;
          const r = cartoes[i].getBoundingClientRect();
          if (r.height) y = Math.round(window.scrollY + r.top - g.t);
          break;
        }
      }
      window.scrollTo({ top: y, left: 0, behavior: 'instant' });
    };
    ir();
    setTimeout(ir, 80); // de novo depois de a ultima fileira ser acertada (fileira.js)
    setTimeout(ir, 400);
  }

  /* ---------------- busca.html: resultados e "mais recentes" ---------------- */
  const lista = document.getElementById('busca-lista');
  const estadoBusca = estadoDaUrl(window.location.search);
  let desenhar = () => {};
  if (lista) {
    const titulo = document.getElementById('busca-titulo');
    const status = document.getElementById('busca-status');
    const filtros = document.getElementById('busca-filtros');
    const atalhosEl = document.getElementById('busca-atalhos');
    const maisBtn = document.getElementById('busca-mais');
    const raiz = document.documentElement;
    let sequencia = 0, desenhados = 0, meses = null, proximoMes = 0, carregadas = [], ultima = null, resultados = [], totais = {};
    let assentou = Date.now(), doHistorico = false; // P3: desde quando a busca da URL esta na tela; e se o desenho de agora veio do voltar/avancar
    let categorias = (filtros.getAttribute('data-categorias') || '').split('|').filter(Boolean); // vem pronto no HTML: os botoes nao "pulam" na tela
    if (estadoBusca.cat && categorias.indexOf(estadoBusca.cat) < 0) estadoBusca.cat = ''; // categoria inventada na URL

    const dizer = (t) => { frase = null; if (status.textContent !== t) status.textContent = t; };
    // quantos cartoes estao mesmo na tela: os da ultima fileira incompleta ficam guardados (fileira.js) ate o proximo "Ver mais"
    const naTela = () => lista.querySelectorAll('.news-card:not([data-sobra])').length;
    let frase = null; // a frase do alto depende de quantos cartoes estao na tela: e refeita quando a fileira e acertada
    const dizerContando = (fn) => { dizer(fn()); frase = fn; };
    document.addEventListener('fileira', () => { if (frase) { const t = frase(); if (status.textContent !== t) status.textContent = t; } });
    function falhou(retentar) {
      dizer('Não foi possível carregar agora. ');
      const b = el('button', { type: 'button', className: 'btn', textContent: 'Tentar de novo' });
      b.addEventListener('click', retentar);
      status.appendChild(b);
      maisBtn.hidden = true;
    }

    let focoNoFiltro = null;
    // chips de categoria (Todas + as que existem)
    function desenharFiltros(contagens) {
      filtros.textContent = '';
      if (categorias.length < 2) { filtros.hidden = true; return; }
      const itens = [''].concat(categorias);
      itens.forEach((c) => {
        const n = contagens ? (c ? contagens[c] || 0 : Object.keys(contagens).reduce((s, k) => s + contagens[k], 0)) : null;
        if (contagens && c && !n && c !== estadoBusca.cat) return; // categoria sem resultado nao aparece
        const b = el('button', { type: 'button', className: 'busca-chip', textContent: (c || 'Todas') + (n !== null ? ' (' + n + ')' : '') });
        b.setAttribute('aria-pressed', String(estadoBusca.cat === c));
        b.addEventListener('click', () => { estadoBusca.cat = c; estadoBusca.n = PASSO; focoNoFiltro = c; desenhar(false); });
        filtros.appendChild(b);
        // M18: os botoes sao refeitos a cada busca; o foco volta para o filtro que a pessoa escolheu
        if (focoNoFiltro === c && contagens !== undefined && estadoBusca.cat === c) { focoNoFiltro = null; b.focus({ preventScroll: true }); }
      });
      filtros.hidden = false;
    }

    // modo "mais recentes": arquivos por mes, do mais novo para o mais velho, ate ter o suficiente
    const doFiltro = () => (estadoBusca.cat ? carregadas.filter((x) => x.c === estadoBusca.cat) : carregadas);
    function garantir(qtd) {
      return carregarManifesto().then((m) => {
        meses = m.meses;
        const passo = () => (doFiltro().length >= qtd || proximoMes >= meses.length ? doFiltro() : lerJson('assets/data/lista/' + meses[proximoMes].m + '.json').then((l) => { carregadas = carregadas.concat(l); proximoMes++; return passo(); }));
        return passo();
      });
    }

    // a lista pronta no HTML (pagina 1, tudo, sem filtro) so e refeita se a URL pedir outra coisa
    desenhar = function (manter) {
      const minha = ++sequencia;
      estadoBusca.q = estadoBusca.q.slice(0, MAX_Q);
      const busca = consultaValida(estadoBusca.q);
      let primeiroNovo = manter ? lista.querySelector('.news-card[data-sobra]') : null;
      const adicionar = (itens) => {
        if (!manter) { lista.textContent = ''; desenhados = 0; }
        const antes = lista.children.length;
        itens.forEach((it) => { const c = cartao(it); if (c) lista.appendChild(c); });
        desenhados = lista.children.length;
        raiz.classList.remove('com-busca');
        return antes;
      };
      const fim = (antes, total, mais) => {
        maisBtn.hidden = !mais;
        if (!mais) estadoBusca.n = Math.max(PASSO, Math.ceil(total / PASSO) * PASSO); // nao deixa "n=90" na URL de uma lista de 37
        // P3: busca nova depois de a anterior ter ficado na tela (2 s ou mais): entra no historico, e o "voltar" devolve a busca anterior. Enquanto a pessoa
        // digita, a URL so e trocada (senao cada letra viraria um passo do voltar). O nome da aba acompanha a busca.
        const qNaUrl = estadoDaUrl(window.location.search).q.trim(), qAgora = estadoBusca.q.trim();
        const destino = window.location.pathname + urlDoEstado(estadoBusca);
        if (!doHistorico && qNaUrl !== qAgora && consultaValida(qNaUrl) && Date.now() - assentou >= 2000) history.pushState(null, '', destino);
        else if (!doHistorico) history.replaceState(null, '', destino);
        if (qNaUrl !== qAgora) assentou = Date.now();
        doHistorico = false;
        document.title = (qAgora ? 'Busca: ' + qAgora : 'Busca') + ' | BRUBAOGG';
        // P21: o foco vai para o primeiro cartao que APARECEU (pode ser um que estava guardado da fileira anterior), nao para o primeiro acrescentado
        if (manter) { const alvo = primeiroNovo && primeiroNovo.isConnected && !primeiroNovo.hasAttribute('data-sobra') ? primeiroNovo : lista.children[antes]; if (alvo) alvo.focus(); }
        primeiroNovo = null;
        devolverRolagem();
        return total;
      };
      if (!busca) {
        titulo.textContent = estadoBusca.cat ? 'Mais recentes: ' + estadoBusca.cat : 'Matérias mais recentes';
        atalhosEl.hidden = true;
        dizer('');
        return garantir(estadoBusca.n + 1).then((todos) => {
          if (minha !== sequencia) return;
          desenharFiltros(null);
          const fatia = todos.slice(manter ? desenhados : 0, estadoBusca.n);
          const antes = adicionar(fatia);
          if (!todos.length) dizer('Nenhuma matéria encontrada.');
          else if (manter) dizerContando(() => 'Mostrando ' + naTela() + ' matérias.');
          fim(antes, todos.length, todos.length > estadoBusca.n || proximoMes < meses.length);
        }).catch(() => { if (minha === sequencia) falhou(() => desenhar(manter)); });
      }
      titulo.textContent = 'Resultados para "' + estadoBusca.q.trim() + '"';
      dizer('Buscando...');
      const chaveBusca = chave(estadoBusca.q) + '|' + estadoBusca.cat;
      const pronto = ultima && ultima.chave === chaveBusca ? Promise.resolve(ultima) : pesquisar(estadoBusca.q, estadoBusca.cat, categorias).then((r) => { ultima = { chave: chaveBusca, lista: r.lista, totais: r.totais }; return ultima; });
      return Promise.all([pronto, carregarAtalhos().catch(() => [])]).then((p) => {
        if (minha !== sequencia) return;
        resultados = p[0].lista; totais = p[0].totais;
        const fatia = resultados.slice(manter ? desenhados : 0, estadoBusca.n);
        return Promise.all(fatia.map((x) => x.data())).then((dados) => {
          if (minha !== sequencia) return;
          desenharFiltros(totais);
          if (!Object.keys(totais).length || (!resultados.length && !estadoBusca.cat)) filtros.hidden = true; // nada encontrado: sem botoes de filtro ("Todas (0)" nao ajuda; P5)
          const tags = atalhosPara(p[1], estadoBusca.q).filter((a) => a.c === 'Tag').slice(0, 5);
          atalhosEl.textContent = '';
          if (tags.length) {
            atalhosEl.appendChild(document.createTextNode('Ir para a tag: '));
            tags.forEach((a) => { if (caminhoSeguro(a.u)) atalhosEl.appendChild(el('a', { href: base + a.u, className: 'busca-atalho', textContent: a.t })); });
          }
          // M10: nada encontrado e nenhum atalho: se o que foi digitado parece o nome de uma tag ou pagina (erro de digitacao), oferece a busca certa
          const quis = !resultados.length && !tags.length && !estadoBusca.cat ? parecidos(p[1].map((a) => a.t.replace(/ \(Wiki\)$/, '')), estadoBusca.q, 3) : [];
          if (quis.length) {
            atalhosEl.appendChild(document.createTextNode('Você quis dizer: '));
            quis.forEach((t) => atalhosEl.appendChild(el('a', { href: paginaDeResultados(t), className: 'busca-atalho', textContent: t })));
          }
          atalhosEl.hidden = !tags.length && !quis.length;
          const q1 = estadoBusca.q;
          wikiTem(q1).then((tem) => {
            if (!tem || minha !== sequencia || atalhosEl.querySelector('.busca-wiki')) return;
            if (atalhosEl.firstChild) atalhosEl.appendChild(document.createTextNode(' '));
            atalhosEl.appendChild(el('a', { href: paginaDaWiki(q1), className: 'busca-atalho busca-wiki', textContent: 'Procurar na wiki' }));
            atalhosEl.hidden = false;
          });
          const antes = adicionar(dados.map(itemDoPagefind));
          const total = resultados.length;
          if (!total) dizer('Nenhum resultado ' + (estadoBusca.cat ? 'em ' + estadoBusca.cat + ' ' : '') + 'para "' + estadoBusca.q.trim() + '". ' + (estadoBusca.cat ? 'Escolha outra categoria ou tente outra palavra.' : 'Tente outra palavra.'));
          else { const q0 = estadoBusca.q.trim(), cat0 = estadoBusca.cat; dizerContando(() => total + (total === 1 ? ' resultado' : ' resultados') + (cat0 ? ' em ' + cat0 : '') + ' para "' + q0 + '"' + (naTela() < total ? ' (mostrando ' + naTela() + ')' : '')); }
          fim(antes, total, estadoBusca.n < total);
        });
      }).catch(() => { if (minha === sequencia) falhou(() => desenhar(manter)); });
    };

    maisBtn.addEventListener('click', () => { estadoBusca.n += PASSO; desenhar(true); });
    // P3: voltar/avancar entre buscas feitas nesta pagina
    window.addEventListener('popstate', () => { const e = estadoDaUrl(window.location.search); estadoBusca.q = e.q; estadoBusca.cat = categorias.indexOf(e.cat) >= 0 ? e.cat : ''; estadoBusca.n = e.n; input.value = e.q; doHistorico = true; desenhar(false); });
    input.value = estadoBusca.q;
    document.title = (estadoBusca.q.trim() ? 'Busca: ' + estadoBusca.q.trim() : 'Busca') + ' | BRUBAOGG';
    const pedido = estadoBusca.q.trim() || estadoBusca.cat || estadoBusca.n > PASSO;
    if (pedido) desenhar(false);
    else {
      // pagina 1 ja veio no HTML: so liga o botao (o total vem do atributo, sem baixar nada)
      desenhados = lista.children.length;
      raiz.classList.remove('com-busca'); // P1: "/busca?q=" (campo vazio) e a pagina 1 de sempre: a lista que veio no HTML aparece
      maisBtn.hidden = !(Number(maisBtn.getAttribute('data-total')) > desenhados);
      desenharFiltros(null);
    }
  }

  /* ---------------- "Ver mais" nas listas (categorias, tags grandes, hub do GTA 6) ---------------- */
  // A pagina traz os 30 primeiros no HTML; o resto esta em assets/data/colecao/<id>/<k>.json (blocos de 90). Cada clique acrescenta 30.
  const BLOCO = 90;
  document.querySelectorAll('button[data-colecao]').forEach((botao) => {
    const id = botao.getAttribute('data-colecao'), total = Number(botao.getAttribute('data-total')) || 0;
    const grade = document.querySelector('[data-lista="' + id + '"]');
    if (!grade || !total || !/^[\w-]+$/.test(id)) return;
    const blocos = {};
    let mostrados = 0; // itens da colecao (depois da pagina 1) ja na tela
    const pegar = (k) => blocos[k] || (blocos[k] = lerJson('assets/data/colecao/' + id + '/' + k + '.json').catch((e) => { delete blocos[k]; throw e; }));
    // garante que `qtd` itens da colecao estejam na tela (de 30 em 30)
    function ate(qtd) {
      const alvo = Math.min(qtd, total);
      if (mostrados >= alvo) return Promise.resolve();
      return pegar(Math.floor(mostrados / BLOCO) + 1).then((itens) => {
        const dentro = mostrados % BLOCO, fatia = itens.slice(dentro, dentro + Math.min(PASSO, alvo - mostrados));
        if (!fatia.length) throw new Error('bloco vazio');
        fatia.forEach((it) => { const c = cartao(it); if (c) grade.appendChild(c); });
        mostrados += fatia.length;
        return ate(qtd);
      });
    }
    const atualizar = (antes, guardado) => {
      botao.hidden = mostrados >= total;
      history.replaceState(null, '', window.location.pathname + urlDoEstado({ q: '', cat: '', n: PASSO + mostrados }) + window.location.hash);
      // P21: conta so os cartoes que estao mesmo na tela (os da ultima fileira incompleta ficam guardados ate o proximo "Ver mais": fileira.js) e leva o
      // foco ao primeiro que apareceu, que pode ser um dos guardados da vez anterior
      const naTela = grade.querySelectorAll('.news-card:not([data-sobra])').length || PASSO + mostrados;
      anunciar('Mostrando ' + naTela + ' de ' + (PASSO + total) + ' matérias.');
      const alvo = guardado && guardado.isConnected && !guardado.hasAttribute('data-sobra') ? guardado : antes !== undefined ? grade.children[antes] : null;
      if (alvo) alvo.focus();
      if (antes === undefined) devolverRolagem(); // G5: chegou pelo "voltar" com ?n=: a lista voltou ao tamanho de antes; agora a altura
    };
    botao.hidden = false;
    botao.addEventListener('click', () => {
      const antes = grade.children.length, guardado = grade.querySelector('.news-card[data-sobra]');
      botao.disabled = true;
      ate(mostrados + PASSO).then(() => new Promise((ok) => setTimeout(ok, 0))).then(() => atualizar(antes, guardado)).catch(() => anunciar('Não foi possível carregar mais agora. Toque em "Ver mais" para tentar de novo.')).then(() => { botao.disabled = false; });
    });
    const pedido = estadoDaUrl(window.location.search).n; // voltou para a pagina (?n=90): mostra de novo ate onde a pessoa estava
    if (pedido > PASSO) ate(pedido - PASSO).then(() => atualizar()).catch(() => {});
  });
})();
