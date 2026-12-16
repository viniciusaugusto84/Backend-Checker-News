# Backend de notícias (GNews + NewsAPI)

## Rodar localmente
1. Instale Node.js 20 ou superior.
2. Copie `.env.example` para `.env`.
3. Coloque as chaves novas em `GNEWS_API_KEY` e `NEWS_API_KEY`.
4. Execute `npm install` e `npm start`.
5. Abra `http://localhost:3000/health` para verificar a configuração.
6. Teste `http://localhost:3000/api/noticias?q=elon%20musk`.

## Publicar no Render
1. Envie esta pasta para um repositório GitHub.
2. No Render, crie um **Web Service** conectado ao repositório.
3. Runtime: Node. Build Command: `npm install`. Start Command: `npm start`.
4. Em Environment, adicione `GNEWS_API_KEY` e `NEWS_API_KEY` com suas chaves NOVAS.
5. Faça o deploy. Copie a URL pública gerada pelo Render.
6. Teste `https://SUA-URL.onrender.com/health` e depois `/api/noticias?q=elon%20musk`.

Não coloque as chaves no código do aplicativo nem publique o arquivo `.env`.

## Endpoint
`GET /api/noticias?q=termo`

A resposta contém `articles`, `sources.gnews`, `sources.newsapi` e `errors`.
Se uma das APIs falhar, os artigos da outra continuam sendo retornados.
