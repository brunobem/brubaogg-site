// Modelos de HTML reutilizados pelo gerador: cabecalho (com a faixa de secoes), rodape, pagina completa, cartao.
// Dependem do estado do site (abas visiveis, se ha tags), por isso recebem o contexto.
import { DOMINIO, GTA6, SOCIAIS, abas, categorias } from './config.mjs';
import { LINK_DE_PREFERENCIAS } from './anuncio.mjs';
import { SIZES_CARTAO, SIZES_CARTAO_DESTAQUE, SIZES_CARTAO_GRANDE, SIZES_CARTAO_PEQUENO, cortar, dataCurta, dataLonga, esc, imagemDoCartao, urlDe } from './util.mjs';

export function criarModelos(ctx) {
  const { icone } = ctx;

  // ---- dados que se repetem em varias paginas escritas a mao: um valor so (config.mjs), preenchido por marcadores ----
  const diaMes = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' });
  const DADOS = {
    'gta6-data': dataLonga(GTA6.alvo),          // 19 de novembro de 2026
    'gta6-dia-mes': diaMes(GTA6.alvo),          // 19 de novembro
    'gta6-preload': diaMes(GTA6.preload),       // 12 de novembro
    'gta6-plataformas': GTA6.plataformas,
    'gta6-plataformas-curto': GTA6.plataformasCurto,
  };
  const dado = (nome) => DADOS[nome]; // undefined se o nome nao existe
  // modelo de texto com {nome}: usado em atributos (ex.: <meta name="description" data-modelo="GTA 6 chega em {gta6-data}.">)
  const modelo = (texto) => texto.replace(/\{([\w-]+)\}/g, (todo, nome) => (nome in DADOS ? DADOS[nome] : todo));

  // dados estruturados da home, a partir da lista de redes (config.mjs)
  function jsonLd() {
    const obj = {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'WebSite', '@id': `${DOMINIO}/#site`, url: `${DOMINIO}/`, name: 'BRUBAOGG', alternateName: 'Brubão Good Game', inLanguage: 'pt-BR', publisher: { '@id': `${DOMINIO}/#canal` } },
        { '@type': 'Organization', '@id': `${DOMINIO}/#canal`, name: 'BRUBAOGG', alternateName: 'Brubão Good Game', url: `${DOMINIO}/`, logo: `${DOMINIO}/assets/img/logo.png`, sameAs: SOCIAIS.map((s) => s.url) },
      ],
    };
    return `<script type="application/ld+json">
${JSON.stringify(obj, null, 2)}
</script>`;
  }

  // titulo como aparece no <title> e nas previas: sem o " | BRUBAOGG" quando fica comprido, e nunca absurdo
  const prepararTitulo = (t) => {
    if (t.endsWith(' | BRUBAOGG') && t.length > 62) t = t.slice(0, -' | BRUBAOGG'.length);
    return cortar(t, 100);
  };
  // previa de compartilhamento (Discord, WhatsApp, TikTok, Facebook...): MESMO bloco para as paginas geradas e as escritas a mao
  function social({ titulo, descricao, og, url, tipo = 'website', publicado }) {
    const imagem0 = og ?? `${DOMINIO}/assets/img/compartilhar.jpg`; // sem imagem propria: cartao padrao 1200x630 (o logo quadrado de 800 px sai cortado)
    const imagem = imagem0.startsWith('/') ? `${DOMINIO}${imagem0}` : imagem0; // imagem do proprio site (conteudo da Wiki sem video): a previa precisa do endereco inteiro
    return [
      `<meta property="og:title" content="${esc(prepararTitulo(titulo))}">`,
      `<meta property="og:description" content="${esc(cortar(descricao, 160))}">`,
      `<meta property="og:type" content="${tipo}">`,
      ...(tipo === 'article' && publicado ? [`<meta property="article:published_time" content="${esc(publicado)}">`] : []),
      '<meta property="og:site_name" content="BRUBAOGG">',
      ...(url ? [`<meta property="og:url" content="${esc(url)}">`] : []),
      '<meta property="og:locale" content="pt_BR">',
      `<meta property="og:image" content="${esc(imagem)}">`,
      ...(/i\.ytimg\.com\/vi\/[^/]+\/hqdefault\.jpg$/.test(imagem) ? ['<meta property="og:image:width" content="480">', '<meta property="og:image:height" content="360">'] : []),
      ...(/i\.ytimg\.com\/vi\/[^/]+\/maxresdefault\.jpg$/.test(imagem) ? ['<meta property="og:image:width" content="1280">', '<meta property="og:image:height" content="720">'] : []),
      ...(imagem.endsWith('/assets/img/compartilhar.jpg') ? ['<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">'] : []),
      '<meta name="twitter:card" content="summary_large_image">',
    ].join('\n');
  }

  // dados estruturados (schema.org) de uma pagina: JSON em <script type="application/ld+json">, com "<" escapado para nunca fechar o script
  const dadosEstruturados = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, String.fromCharCode(92) + 'u003c')}</script>`;
  // trilha de navegacao (Pagina inicial > Categoria > Pagina) para o Google: itens [{ nome, url }] (url absoluta; o ultimo pode ficar sem url)
  const trilha = (itens) => ({ '@type': 'BreadcrumbList', itemListElement: itens.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.nome, ...(it.url ? { item: it.url } : {}) })) });

  // FICHA: a moeda amarela com volume onde fica o icone do titulo de uma secao ou de uma pagina (visual novo, 22/12/2026; style.css, secao 19). O texto vem colado nela.
  const ficha = (nome) => `<span class="sec-ficha">${icone(nome)}</span>`;

  // BOTAO DE MODO (claro / escuro; 22/12/2026). O padrao e o escuro; so o botao troca (assets/js/tema.js) e a escolha fica no navegador da pessoa (chave "bgg-tema").
  // Sao TRES botoes iguais por pagina, sempre em sincronia: no cabecalho (aparece de 1025 px em diante, no espaco livre ao lado das redes, sem tirar largura da busca),
  // no alto do painel do Menu (celular e tablet) e no rodape. O desenho esta no style.css (secao 33); sol = leva ao claro, lua = leva ao escuro.
  // Nasce no lugar, sem `hidden`: nada pula quando o script chega. Sem JavaScript, o <noscript> do saida.mjs esconde os tres.
  const SOL = '<svg class="ico ico-bgg tema-sol" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4.600"/><path fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round" d="M12 2.300v2.100M12 19.600v2.100M2.300 12h2.100M19.600 12h2.100M5.100 5.100l1.500 1.500M17.400 17.400l1.500 1.500M5.100 18.900l1.500-1.500M17.400 6.600l1.500-1.500"/></svg>';
  const LUA = '<svg class="ico ico-bgg tema-lua" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path stroke="currentColor" stroke-width="1.800" stroke-linejoin="round" d="M20.200 14.200A8.170 8.170 0 0 1 9.800 3.800 8.900 8.900 0 1 0 20.200 14.200Z"/></svg>';
  const botaoTema = () => `<button class="tema-botao" type="button" aria-label="Mudar para o modo claro" title="Mudar para o modo claro">${SOL}${LUA}<span class="tema-rotulo">Modo claro</span></button>`;

  const redesHtml = () =>
    `<div class="social-bar">${SOCIAIS.map((s) => `<a href="${s.url}" target="_blank" rel="noopener" aria-label="${s.nome}" title="${s.nome}" data-rede="${s.icone}">${icone(s.icone)}${s.etiqueta ? `<span class="social-tag" aria-hidden="true">${s.etiqueta}</span>` : ''}</a>`).join('')}</div>`;

  function formBusca(base) {
    return `<form class="search" role="search" action="${base}busca.html" method="get" data-base="${base}">
        <svg class="s-ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 2a8 8 0 1 0 4.900 14.300l5.400 5.400 1.400-1.400-5.400-5.400A8 8 0 0 0 10 2zm0 2a6 6 0 1 1 0 12 6 6 0 0 1 0-12z"/></svg>
        <input type="search" name="q" placeholder="Buscar matérias..." data-curto="Buscar…" aria-label="Buscar no site" maxlength="200" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="search-results" aria-autocomplete="list">
        <button type="submit" class="sr-only" tabindex="-1">Buscar</button>
        <div class="search-results" id="search-results" role="listbox" hidden></div>
        <span class="sr-only" id="search-status" role="status" aria-live="polite"></span>
      </form>`;
  }

  // Cabecalho de TODAS as paginas: marca com o nome, busca e redes e, embaixo, a faixa de secoes em texto (as mesmas abas de config.mjs, na mesma ordem; a aba de
  // categoria so aparece depois da primeira materia). A secao da pagina atual fica marcada (class "ativo"; aria-current na propria pagina). As maiusculas e a barra
  // amarela do mouse estao no style.css (secao 5). Quando as secoes NAO cabem numa linha (celular, texto aumentado), assets/js/nav.js mostra o botao "Menu", que abre o
  // painel <dialog> com todas as secoes e mais Inicio, Tags, Arquivo e Sobre e contato; ele mede o conteudo, nao o aparelho. Sem JavaScript fica so a faixa, que rola.
  // Visual novo (22/12/2026): ate 820 px o cabecalho e uma linha so (marca, busca e Menu; style.css, secao 20). Junto do nav.js entram dois scripts pequenos de toda pagina:
  // fileira.js (fecha a ultima fileira das listas) e ajustes.js (texto de exemplo curto no campo de busca em tela estreita).
  // A home e linkada como "/" (o canonical dela ja e "/"): o arquivo continua sendo index.html, so o link interno muda (BL-03).
  const paraHome = (base, href) => (href === 'index.html' ? '/' : `${base}${href}`);
  function headerHtml(base, rel = '') {
    const dentroDe = (pasta) => !!pasta && rel.startsWith(`${pasta}/`);
    // a categoria pode morar na aba de outra pagina (`aba` em config.mjs: as Series ficam na Wiki): a lista e as materias dela marcam essa aba
    const secaoDe = (a) => rel === a.href || dentroDe(a.pasta) || dentroDe(a.dentro) || categorias.some((c) => ((c.lista ?? `${c.pasta}.html`) === a.href && dentroDe(c.pasta)) || (c.aba === a.href && (rel === (c.lista ?? `${c.pasta}.html`) || dentroDe(c.pasta))));
    const link = (href, nome, ativo) => `<a href="${paraHome(base, href)}"${ativo ? ` class="ativo"${rel === href ? ' aria-current="page"' : ''}` : ''}>${nome}</a>`;
    const secoes = abasVisiveis().map((a) => ({ href: a.href, nome: a.nome, ativo: secaoDe(a) }));
    const extras = [
      { href: 'index.html', nome: 'Início', ativo: rel === 'index.html' },
      ...(ctx.temTags ? [{ href: 'tags.html', nome: 'Tags', ativo: rel === 'tags.html' || rel.startsWith('tag/') }] : []),
      ...(ctx.temArquivo ? [{ href: 'arquivo.html', nome: 'Arquivo', ativo: rel === 'arquivo.html' || rel.startsWith('arquivo/') }] : []),
      { href: 'sobre.html', nome: 'Sobre e contato', ativo: rel === 'sobre.html' },
    ];
    const lis = (itens, recuo) => itens.map((it) => `${recuo}<li>${link(it.href, it.nome, it.ativo)}</li>`).join('\n');
    return `<header class="topbar">
      <a class="brand" href="/" aria-label="BRUBAOGG, página inicial"><img src="${base}assets/img/logo-96.png" alt="" width="44" height="44"> BRUBAOGG</a>
      ${formBusca(base)}
      ${botaoTema()}
      ${redesHtml()}
    </header>
    <nav class="nav-site" aria-label="Seções do site">
      <button class="nav-menu" type="button" aria-haspopup="dialog" aria-controls="menu-painel" aria-expanded="false" hidden>${icone('menu')} Menu</button>
      <ul class="nav-site-links">
        <li><a class="nav-casa${rel === 'index.html' ? ' ativo' : ''}" href="/" aria-label="Início"${rel === 'index.html' ? ' aria-current="page"' : ''}>${icone('house')}</a></li>
${lis(secoes, '        ')}
      </ul>
    </nav>
    <dialog class="menu-painel" id="menu-painel" aria-label="Menu do site">
      <div class="menu-caixa">
        <div class="menu-topo">
          <a class="menu-marca" href="/" aria-label="BRUBAOGG, página inicial"><img src="${base}assets/img/logo-96.png" alt="" width="56" height="56"></a>
          ${botaoTema()}
          <button class="menu-fechar" type="button" aria-label="Fechar menu" autofocus>${icone('x')}</button>
        </div>
        <ul class="menu-lista">
${lis(secoes, '          ')}
        </ul>
        <ul class="menu-lista menu-extras">
${lis(extras, '          ')}
        </ul>
      </div>
    </dialog>
    <script src="${base}assets/js/nav.js" defer></script>
    <script src="${base}assets/js/fileira.js" defer></script>
    <script src="${base}assets/js/ajustes.js" defer></script>
    <script src="${base}assets/js/tema.js" defer></script>`;
  }

  // O rodape tem 3 colunas (marca, Navegar e Legal) em TODAS as paginas; a lista de Navegar e longa e corre em duas colunas. As paginas do MCP TikTok e do MCP YouTube (mcp-*.html, termos-*.html e privacidade-*.html)
  // continuam no ar, no mesmo endereco (estao cadastradas no TikTok e no Google Cloud), mas nenhuma pagina do site leva a elas nem a busca as mostra.
  function footerHtml(base) {
    const navegar = [{ href: 'index.html', nome: 'Início' }, ...abas.filter((a) => !a.pasta || ctx.visiveis.has(a.pasta)), ...(ctx.temTags ? [{ href: 'tags.html', nome: 'Tags' }] : []), ...(ctx.temArquivo ? [{ href: 'arquivo.html', nome: 'Arquivo' }] : []), { href: 'feed.xml', nome: 'Feed RSS' }, { href: 'sobre.html', nome: 'Sobre e contato' }] // feed.xml: gerado por feedRss (saida.mjs)
      .map((a) => `<a href="${paraHome(base, a.href)}">${a.nome}</a>`).join('\n        ');
    return `<footer class="site-footer">
    <div class="footer-faixa" aria-hidden="true">
      <span class="footer-marca"><img class="footer-barba" src="${base}assets/img/marca/barba.svg" alt="" width="37" height="58" loading="lazy">BRUBAOGG</span>
    </div>
    <div class="footer-body">
      <div class="wrap footer-grid">
        <div class="footer-col footer-brand">
          <p>Notícias, reviews, lançamentos e cortes de games.</p>
          ${redesHtml()}
          ${botaoTema()}
        </div>
        <nav class="footer-col footer-navegar" aria-label="Navegar">
          <p class="footer-titulo">Navegar</p>
          <div class="footer-links">
        ${navegar}
          </div>
        </nav>
        <nav class="footer-col" aria-label="Legal">
          <p class="footer-titulo">Legal</p>
          <a href="${base}termos.html">Termos de Serviço</a>
          <a href="${base}privacidade.html">Política de Privacidade</a>
          <a href="${base}${LINK_DE_PREFERENCIAS}" data-cookies-preferencias>Preferências de cookies</a>
        </nav>
      </div>
      <p class="wrap footer-copy">&copy; 2026 BRUBAOGG</p>
    </div>
  </footer>`;
  }

  // scripts: JavaScript so desta pagina (alem do busca.js, que todas carregam), por nome de arquivo em assets/js (ex.: ['compartilhar.js'])
  // `materia: true` = pagina de materia: o <body> leva a classe pg-materia (o molde da materia, style.css, secao 27)
  function pagina({ base, titulo, descricao, og, corpo, caminho, noindex = false, tipo = 'website', publicado, estruturados = [], scripts = [], materia = false }) {
    // protecao contra texto absurdo: o <title> e a descricao do Google nunca passam desses limites (texto normal nao muda)
    const previa = social({ titulo, descricao, og, url: caminho ? `${DOMINIO}/${urlDe(caminho)}` : undefined, tipo, publicado });
    titulo = cortar(prepararTitulo(titulo), 70); // <title>: ate 70 letras (o Google mostra uns 60); a previa de compartilhamento aceita 100
    descricao = cortar(descricao, 160);
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(descricao)}">
<meta name="theme-color" content="#302D33">
${previa}${noindex ? `\n<meta name="robots" content="${noindex === 'follow' ? 'noindex, follow' : 'noindex'}">` : ''}${caminho ? `\n<link rel="canonical" href="${DOMINIO}/${urlDe(caminho)}">` : ''}${estruturados.map((o) => `\n${dadosEstruturados(o)}`).join('')}
<link rel="icon" type="image/png" href="${base}assets/img/logo-96.png">
<link rel="stylesheet" href="${base}assets/css/style.css">
</head>
<body${materia ? ' class="pg-materia"' : ''}>
  <div class="wrap">
    <!--site:header--><!--/site:header-->

${corpo}
  </div>
  <!--site:footer--><!--/site:footer-->
  <script src="${base}assets/js/busca.js" defer></script>${scripts.map((s) => `\n  <script src="${base}assets/js/${s}" defer></script>`).join('')}
</body>
</html>
`;
  }

  // abas que aparecem: so as de categoria que tem materia publicada (as de player sempre aparecem)
  const abasVisiveis = () => abas.filter((a) => !a.pasta || ctx.visiveis.has(a.pasta));

  // destaque: false (cartao normal), 'pequeno' (cartao pequeno ao lado do grande nos blocos da home: igual ao normal, so a imagem pede menos pixels), true (cartao em destaque das listas, imagem ao lado do texto) ou 'grande' (cartao grande dos blocos da home: 1 grande + 3 pequenos; so titulo, resumo e data, sem o paragrafo da materia, para o bloco ficar baixo)
  const capaDeFundo = (im) => { const src = im.atributos.match(/\bsrc="([^"]+)"/)?.[1]; return src ? ` style="--capa:url('${src}')"` : ''; };
  function cartao(m, cat, base, destaque = false) {
    const href = `${base}${urlDe(`${cat.pasta}/${m.slug}.html`)}`;
    const im = imagemDoCartao(m.id, destaque === 'grande' ? SIZES_CARTAO_GRANDE : destaque === 'pequeno' ? SIZES_CARTAO_PEQUENO : destaque === true ? SIZES_CARTAO_DESTAQUE : SIZES_CARTAO);
    return `          <a class="news-card${destaque === 'grande' ? ' grande' : destaque === true ? ' featured' : ''}" href="${href}">
            <span class="thumb${im.vertical ? ' vert' : ''}"${im.vertical ? capaDeFundo(im) : ''}><img ${im.atributos} alt="${esc(im.alt)}" loading="lazy"></span>
            <span class="news-body">
              <span class="tag">${icone(cat.icone)} ${esc(m.rotulo ?? cat.rotulo)}</span>
              <b class="news-title">${esc(m.titulo)}</b>
              ${m.resumo ? `<span class="news-excerpt">${esc(m.resumo)}</span>` : ''}
              <small class="news-date">${dataCurta(m.publicado)}</small>
            </span>
          </a>`;
  }

  // pagina que leva para outro endereco (o GitHub Pages nao tem redirecionamento no servidor). O Google trata o refresh imediato como
  // redirecionamento e passa a valer o endereco do canonical.
  function redirecionamento({ para, titulo, descricao = '', imagem = '' }) {
    const destino = `/${urlDe(para)}`, semAncora = destino.split('#')[0]; // a ancora (#v-ID: o bloco do video numa pagina de assunto) vale no refresh; o canonical e a pagina inteira
    // os servicos de compartilhamento (Discord, WhatsApp...) nao seguem o refresh: por isso a pagina traz a previa da materia de destino
    const previa = [['og:title', cortar(titulo, 100)], ['og:description', cortar(descricao, 160)], ['og:image', imagem.startsWith('/') ? `${DOMINIO}${imagem}` : imagem]].filter(([, v]) => v)
      .map(([k, v]) => `<meta property="${k}" content="${esc(v)}">`).join('\n');
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(cortar(titulo, 100))}</title>
<meta http-equiv="refresh" content="0; url=${destino}">
${previa}
<link rel="canonical" href="${DOMINIO}${semAncora}">
<link rel="icon" type="image/png" href="/assets/img/logo-96.png">
</head>
<body>
<p>Esta página mudou de endereço. <a href="${destino}">Clique aqui para continuar</a>.</p>
</body>
</html>
`;
  }

  return { redesHtml, formBusca, headerHtml, footerHtml, pagina, cartao, ficha, redirecionamento, social, jsonLd, dado, modelo, dadosEstruturados, trilha };
}
