import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: process.env.ALLOWED_ORIGIN
    ? process.env.ALLOWED_ORIGIN.split(',').map((item) => item.trim())
    : true
}));
app.use(express.json({ limit: '20kb' }));
app.use('/api/', rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false
}));

const GNEWS_API_KEY = process.env.GNEWS_API_KEY;
const NEWS_API_KEY = process.env.NEWS_API_KEY;

function normalizarGNews(artigo) {
  return {
    title: artigo.title || 'Título indisponível',
    description: artigo.description || '',
    content: artigo.content || '',
    url: artigo.url || '',
    image: artigo.image || null,
    publishedAt: artigo.publishedAt || null,
    source: { name: artigo.source?.name || 'GNews' },
    provider: 'GNews'
  };
}

function normalizarNewsAPI(artigo) {
  return {
    title: artigo.title || 'Título indisponível',
    description: artigo.description || '',
    content: artigo.content || '',
    url: artigo.url || '',
    image: artigo.urlToImage || null,
    publishedAt: artigo.publishedAt || null,
    source: { name: artigo.source?.name || 'NewsAPI' },
    provider: 'NewsAPI'
  };
}

async function consultarGNews(termo) {
  if (!GNEWS_API_KEY) throw new Error('Chave GNews não configurada no servidor.');
  const params = new URLSearchParams({
    q: termo.slice(0, 200),
    lang: 'pt',
    country: 'br',
    max: '10',
    apikey: GNEWS_API_KEY
  });
  const response = await fetch(`https://gnews.io/api/v4/search?${params}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = Array.isArray(data.errors) ? data.errors.join(' ') : (data.message || '');
    throw new Error(`GNews (${response.status}): ${detail || 'Falha na consulta.'}`);
  }
  return (data.articles || []).map(normalizarGNews);
}

async function consultarNewsAPI(termo) {
  if (!NEWS_API_KEY) throw new Error('Chave NewsAPI não configurada no servidor.');
  const params = new URLSearchParams({
    q: termo.slice(0, 500),
    language: 'pt',
    sortBy: 'publishedAt',
    pageSize: '50',
    apiKey: NEWS_API_KEY
  });
  const response = await fetch(`https://newsapi.org/v2/everything?${params}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.status === 'error') {
    throw new Error(`NewsAPI (${response.status}): ${data.message || 'Falha na consulta.'}`);
  }
  return (data.articles || []).map(normalizarNewsAPI);
}

app.get('/', (_req, res) => {
  res.json({ status: 'ok', service: 'backend-noticias' });
});

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    configured: {
      gnews: Boolean(GNEWS_API_KEY),
      newsapi: Boolean(NEWS_API_KEY)
    }
  });
});

app.get('/api/noticias', async (req, res) => {
  const termo = String(req.query.q || '').trim();
  if (!termo) return res.status(400).json({ error: 'Informe o termo de pesquisa em ?q=' });
  if (termo.length > 500) return res.status(400).json({ error: 'A pesquisa deve ter até 500 caracteres.' });

  const [gnewsResult, newsApiResult] = await Promise.allSettled([
    consultarGNews(termo),
    consultarNewsAPI(termo)
  ]);

  const gnews = gnewsResult.status === 'fulfilled' ? gnewsResult.value : [];
  const newsapi = newsApiResult.status === 'fulfilled' ? newsApiResult.value : [];
  const articles = [...gnews, ...newsapi];

  const unique = articles
    .filter((article, index, list) =>
      article.url && index === list.findIndex((other) => other.url === article.url)
    )
    .sort((a, b) => {
      const dateA = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
      const dateB = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
      return dateB - dateA;
    });

  const errors = {};
  if (gnewsResult.status === 'rejected') errors.gnews = gnewsResult.reason?.message || 'Erro desconhecido';
  if (newsApiResult.status === 'rejected') errors.newsapi = newsApiResult.reason?.message || 'Erro desconhecido';

  if (unique.length === 0) {
    return res.status(502).json({
      error: 'Nenhuma das APIs conseguiu retornar notícias.',
      details: errors,
      articles: [],
      sources: { gnews: 0, newsapi: 0 }
    });
  }

  return res.json({
    articles: unique,
    sources: {
      gnews: gnews.length,
      newsapi: newsapi.length
    },
    errors
  });
});

app.listen(PORT, () => {
  console.log(`Backend de notícias rodando na porta ${PORT}`);
});
