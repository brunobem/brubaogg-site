// Cria o arquivo modelo de uma materia: _conteudo/materias/<tipo>/<ID>/<ID>.json (tipo: noticias, reviews, lancamentos ou opiniao; GTA 6 e noticia)
// Opiniao: npm run nova -- <ID> --categoria opiniao  (vale mesmo que o video esteja numa playlist de outra categoria)
// Uso: npm run nova -- <ID ou link do video>      (os IDs saem de: npm run pendentes)
// Ja grava o "formato" (short ou horizontal), consultando o YouTube na hora; sem resposta clara, nao cria o arquivo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { categorias } from './gerador/config.mjs';
import { TEXTO_DE_MODELO, lerJson, normalizarId } from './gerador/util.mjs';
import { arquivoParaNova, arquivoDaMateria, tipoDaCategoria } from './gerador/pastas.mjs';
import { formatoDe } from './gerador/youtube.mjs';

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const id = normalizarId(process.argv[2]);
if (!id) { console.error(`Informe o ID do video (11 caracteres) ou o link dele${process.argv[2] ? `; nao entendi "${process.argv[2]}"` : ''}. Veja os IDs com: npm run pendentes`); process.exit(1); }

const playlists = lerJson(path.join(site, 'assets', 'data', 'playlists.json'), 'assets/data/playlists.json');
const arg = (nome) => { const i = process.argv.indexOf(`--${nome}`); return i > 0 ? process.argv[i + 1] : undefined; };
let video = Object.values(playlists).flat().find((v) => v.id === id);
let extra = {};
if (!video) {
  // video antigo (fora dos 15 mais recentes da playlist): informe categoria e data de publicacao
  const categoria = arg('categoria'), publicado = arg('publicado'), titulo = arg('titulo');
  if (!categoria || !publicado || !titulo) {
    console.error(`O video ${id} nao esta entre os 15 mais recentes das playlists. Informe:\n  npm run nova -- ${id} --categoria noticias --publicado 2026-09-30 --titulo "Titulo do video"\n(categorias: ${categorias.map((c) => c.pasta).join(", ")})`);
    process.exit(1);
  }
  video = { id, title: titulo };
  extra = { categoria, publicado };
} else if (categorias.some((c) => c.peloArquivo && c.pasta === arg('categoria'))) {
  extra = { categoria: arg('categoria') }; // video no feed de outra categoria: a opiniao e decidida pelo JSON
}

// a pasta de tipo vem da categoria: a do feed (playlist em que o video esta) ou a que foi informada em --categoria
const categoriaDoVideo = extra.categoria ?? categorias.find((c) => (playlists[c.playlist] ?? []).some((v) => v.id === id))?.pasta;
if (!categoriaDoVideo) { console.error(`Nao consegui descobrir a categoria do video ${id}. Informe: --categoria noticias (ou reviews, lancamentos...)`); process.exit(1); }
const existente = arquivoDaMateria(site, id);
if (existente) { console.error(`Ja existe: ${existente}`); process.exit(1); }
const arq = arquivoParaNova(site, categoriaDoVideo, id);

const f = await formatoDe(id);
if (f.erro) { console.error(`Nao criei o arquivo: nao consegui confirmar o formato do video ${id} (${f.erro}). Tente de novo com internet.`); process.exit(1); }

fs.mkdirSync(path.dirname(arq), { recursive: true });
fs.writeFileSync(arq, JSON.stringify({
  formato: f.formato,
  status: 'rascunho',
  ...extra,
  titulo: video.title.replace(/(\s+#\w+)+\s*$/u, '').trim(),
  ...TEXTO_DE_MODELO,
}, null, 2) + '\n', 'utf8');
console.log(`Criado: _conteudo/materias/${tipoDaCategoria(categoriaDoVideo)}/${id}/${id}.json (formato: ${f.formato})\nPreencha o texto, revise e aprove com: npm run aprovar -- ID (depois npm run gerar)`);
