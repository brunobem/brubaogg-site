// Utilitarios sem estado, usados pelo gerador e pelos outros scripts.
import fs from 'node:fs';

/** Erro "esperado" (dado errado do usuario): o gerador mostra a mensagem, sem pilha de erro, e sai com codigo 1. */
export class ErroDeDados extends Error {}

/** Le um JSON. Aceita BOM (o PowerShell 5.1 grava UTF-8 com BOM) e SEMPRE diz de qual arquivo veio o erro. */
export function lerJson(abs, rotulo = abs) {
  let texto;
  try { texto = fs.readFileSync(abs, 'utf8'); }
  catch (e) { throw new ErroDeDados(`${rotulo}: nao consegui abrir o arquivo (${e.code ?? e.message}).`); }
  try { return JSON.parse(texto.replace(/^\uFEFF/, '')); }
  catch (e) { throw new ErroDeDados(`${rotulo}: nao e um JSON valido (${e.message}). Confira virgulas, aspas e chaves.`); }
}

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// o contrario de esc(): texto de atributo/elemento HTML -> texto puro
export const desescapar = (s) => String(s).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
export const limparTitulo = (t) => t.replace(/(\s+#\w+)+\s*$/u, '').trim();
// minusculas, sem acento, palavras ligadas por hifen (sem limite de tamanho)
export function slugBase(t) {
  return String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
export function slugify(t) {
  return slugBase(t).slice(0, 70).replace(/-+$/g, '') || 'materia';
}
export const dataLonga = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' });
export const dataCurta = (iso) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Sao_Paulo' });
export const mesDe = (iso) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }).slice(0, 7); // AAAA-MM no horario de Brasilia
// Imagem de um conteudo sem video do YouTube (a Wiki pode ter so texto): dados.mjs registra aqui id -> caminho ("/assets/img/wiki-capa.svg" ou a imagem do conteudo).
// Todo o resto do site pede a imagem por miniatura(id) e recebe a certa, sem saber de onde ela vem.
export const imagensPropias = new Map();
// Imagem horizontal PROPRIA do cartao (card.jpg da pasta da materia, ou a thumb de uma materia horizontal; imagens.mjs): dados.mjs registra aqui id -> { src (640 px), srcset, w, h, grande }.
// Onde existe, o cartao, o carrossel, as listas e a previa de compartilhamento usam ela em vez da miniatura do YouTube.
export const cartoesPropios = new Map();
// ENDERECO PUBLICO DE UMA PAGINA: nenhuma pagina tem .html no endereco, EXCETO as de _conteudo/paginas-com-html.json (termos, privacidade e MCP, cadastradas em
// servicos externos, e a 404). O GitHub Pages abre /pasta/nome no arquivo pasta/nome.html, entao o arquivo continua o mesmo: so o endereco que aparece nos links,
// no canonical, no sitemap e na busca perde o .html. A home (index.html) e o "/".
export const paginasComHtml = new Set();
export const urlDe = (rel) => {
  const i = rel.indexOf('#'), caminho = i < 0 ? rel : rel.slice(0, i), ancora = i < 0 ? '' : rel.slice(i);
  if (caminho.endsWith('/index.html')) return caminho.slice(0, -'index.html'.length) + ancora; // a capa de um jogo na Wiki: o endereco e a pasta
  return caminho.endsWith('.html') && caminho !== 'index.html' && !paginasComHtml.has(caminho) ? caminho.slice(0, -5) + ancora : rel;
};
export const miniatura = (id) => imagensPropias.get(id) ?? cartoesPropios.get(id)?.src ?? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
// larguras aproximadas em que a imagem aparece na tela (o navegador usa isto para escolher a versao do srcset): cartao de lista, cartao grande da home e slide do carrossel
// (medido no navegador: celular de 390 px = cartao e carrossel com 355 px; computador de 1440 px = carrossel 686, cartao grande 653, destaque da lista 602, cartao de lista 262 a 330, cartao pequeno dos blocos 128 a 150)
// Visual novo (22/12/2026): a pagina cresce com a tela (ate 1760 px), entao as fotos grandes aparecem maiores que os 620 a 700 px de antes; o tamanho declarado acompanha
// (medido no prototipo, item D24 dos testes de tela), senao o navegador baixaria uma versao pequena e a esticaria.
export const SIZES_CARTAO = '(max-width: 700px) calc(100vw - 32px), 300px';
export const SIZES_CARTAO_DESTAQUE = '(max-width: 700px) calc(100vw - 32px), (max-width: 899px) calc(100vw - 48px), min(52vw, 760px)';
export const SIZES_CARTAO_GRANDE = '(max-width: 700px) calc(100vw - 32px), (max-width: 1099px) calc(100vw - 48px), min(58vw, 1040px)';
export const SIZES_CARTAO_PEQUENO = '150px';
export const SIZES_CARTAO_WIKI = '(max-width: 700px) calc(100vw - 32px), 480px'; // o cartao de um jogo na Wiki: sempre a capa deitada (a em pe, pedida com 150 px, saia borrada: D4 e D7)
export const SIZES_CARROSSEL = SIZES_CARTAO_GRANDE;
// CAPA DO YOUTUBE (video sem imagem propria): a de 480 px (hqdefault) era esticada nos lugares grandes (D5). Quando _conteudo/miniaturas-grandes.json diz que o video TEM a capa
// de 1280 px (maxresdefault), o HTML oferece as duas e o navegador escolhe; sem essa certeza fica so a de 480, que todo video tem. Onde a foto e grande, `grande`.
export const SIZES_CAPA_YT_GRANDE = '(max-width: 700px) 100vw, (max-width: 1199px) 60vw, 1000px';
export const SIZES_CAPA_YT_CARTAO = '(min-width: 2200px) 640px, (min-width: 1200px) 300px, 160px';
export function capaDoYouTube(url, grande = false) {
  const m = String(url).match(/^(https:\/\/i\.ytimg\.com\/vi\/([\w-]{11}))\/hqdefault\.jpg$/);
  const tem = m ? miniaturasGrandes.get(m[2]) : false; // true, false, ou undefined = video que a lista nao conhece (os das playlists de Cortes e Lives)
  // sem a certeza, so onde a foto e grande: o HTML oferece as duas e marca data-reserva; se o video nao tiver a capa grande, assets/js/ajustes.js volta para a de 480
  if (!m || tem === false || (tem === undefined && !grande)) return `src="${url}"`;
  return `src="${url}" srcset="${url} 480w, ${m[1]}/maxresdefault.jpg 1280w" sizes="${grande ? SIZES_CAPA_YT_GRANDE : SIZES_CAPA_YT_CARTAO}"${tem === true ? '' : ' data-reserva'}`;
}
/** Os atributos do <img> de um cartao: src (e srcset + sizes + tamanho, quando a imagem e propria; assim o navegador baixa so a largura que a tela precisa). */
export function imagemDoCartao(id, sizes) {
  const c = cartoesPropios.get(id);
  const doYouTube = () => ({ atributos: capaDoYouTube(miniatura(id), sizes === SIZES_CARTAO_GRANDE || sizes === SIZES_CARTAO_DESTAQUE || sizes === SIZES_CARTAO_WIKI), w: 480, h: 360, alt: "" });
  if (imagensPropias.has(id) || !c) return doYouTube();
  // cartao PEQUENO (a lista ao lado do grande, nos blocos da home e da Wiki): a caixa da imagem e quase quadrada ou vertical (128 a 150 px de largura), entao entra a THUMB
  // (vertical nos Shorts) em vez do card horizontal, que ali seria cortado nas laterais
  if (sizes === SIZES_CARTAO_PEQUENO && c.p) return { atributos: `src="${c.p.src}" srcset="${c.p.srcset}" sizes="${sizes}"`, w: c.p.w, h: c.p.h, alt: c.p.alt, vertical: c.p.h > c.p.w };
  if (!c.src) return doYouTube(); // so existe a vertical: a caixa grande fica com a miniatura do YouTube
  return { atributos: `src="${c.src}" srcset="${c.srcset}" sizes="${sizes}"`, w: c.w, h: c.h, alt: c.alt ?? "" };
}
// Imagem GRANDE (maxresdefault, 1280x720) so para a previa de compartilhamento (og:image) e Article.image das materias (BL-05). Os cartoes e as fachadas continuam com a
// miniatura(id) de 480x360. Usa a grande so quando _conteudo/miniaturas-grandes.json (gerado por `npm run miniaturas`) diz que o video a tem; sem a informacao, cai na pequena.
export const miniaturasGrandes = new Map();
// Duracao dos videos (BL-08): _conteudo/duracoes-videos.json, gerado por `npm run duracoes`. `duracaoIso` devolve "PT1M30S" ou undefined (video fora da lista: sem o campo `duration`).
export const duracoesDosVideos = new Map();
export const duracaoIso = (idDoVideo) => {
  const total = duracoesDosVideos.get(idDoVideo);
  if (!Number.isInteger(total) || total <= 0) return undefined;
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  return `PT${h ? `${h}H` : ''}${m ? `${m}M` : ''}${s ? `${s}S` : ''}`;
};
export const miniaturaGrande = (id) => {
  if (!imagensPropias.has(id) && cartoesPropios.get(id)?.grande) return cartoesPropios.get(id).grande; // imagem propria: a maior versao (1200 px)
  const url = miniatura(id);
  const m = url.match(/^(https:\/\/i\.ytimg\.com\/vi\/([\w-]{11}))\/hqdefault\.jpg$/);
  return m && miniaturasGrandes.get(m[2]) === true ? `${m[1]}/maxresdefault.jpg` : url;
};
export const hojeEmSaoPaulo = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }); // AAAA-MM-DD

/** Corta um texto no limite, em palavra inteira, com reticencias. Texto dentro do limite nao muda (so os espacos repetidos). */
export function cortar(texto, max) {
  const t = String(texto).replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const corte = t.slice(0, max - 1);
  const i = corte.lastIndexOf(' ');
  return `${(i > max * 0.6 ? corte.slice(0, i) : corte).replace(/[\s,;:.-]+$/, '')}…`;
}

// Texto que o `npm run nova` coloca como modelo. Se ele chegar ao site, a materia foi esquecida sem escrever.
export const TEXTO_DE_MODELO = { resumo: 'Escreva 1 ou 2 frases que aparecem na lista de matérias.', corpo: ['Primeiro parágrafo.', 'Segundo parágrafo.'] };
export const usaTextoDeModelo = (m) => m.resumo === TEXTO_DE_MODELO.resumo || (Array.isArray(m.corpo) && m.corpo.some((p) => TEXTO_DE_MODELO.corpo.includes(p)));

/** ID do YouTube a partir do que a pessoa colou: o proprio ID (11 caracteres) ou um link (watch?v=, youtu.be/, shorts/, embed/, live/). null se nao der. */
export function normalizarId(arg) {
  const s = String(arg ?? '').trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})(?![\w-])/);
  return m ? m[1] : null;
}

// Reconhece a rede de um link de video/post (campo "embeds" da materia): X, YouTube ou Instagram. Devolve { rede, id, url limpa, ... } ou null.
const REDE_X = /^https:\/\/(?:www\.)?(?:x|twitter)\.com\/(\w{1,15})\/status\/(\d{5,25})(?:[/?#]|$)/i;
const REDE_YOUTUBE = /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?:[/?&#]|$)/i;
const REDE_INSTAGRAM = /^https:\/\/(?:www\.)?instagram\.com\/(p|reel|reels|tv)\/([\w-]{5,30})(?:[/?#]|$)/i;
export function redeDoLink(url) {
  const u = String(url);
  let m;
  if ((m = u.match(REDE_X))) return { rede: 'x', usuario: m[1], id: m[2], url: `https://x.com/${m[1]}/status/${m[2]}` };
  if ((m = u.match(REDE_YOUTUBE))) return { rede: 'youtube', id: m[1], short: /youtube\.com\/shorts\//i.test(u), url: `https://www.youtube.com/${/youtube\.com\/shorts\//i.test(u) ? 'shorts/' : 'watch?v='}${m[1]}` };
  if ((m = u.match(REDE_INSTAGRAM))) { const tipo = m[1] === 'reels' ? 'reel' : m[1]; return { rede: 'instagram', id: m[2], url: `https://www.instagram.com/${tipo}/${m[2]}/` }; }
  return null;
}
