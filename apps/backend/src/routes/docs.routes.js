const express = require('express');
const path = require('path');
const fs = require('fs');

const docsRouter = express.Router();

// Path to openapi.json
const openApiPath = path.join(__dirname, '../docs/openapi.json');

docsRouter.get('/api-docs/openapi.json', (_req, res) => {
  if (fs.existsSync(openApiPath)) {
    res.setHeader('Content-Type', 'application/json');
    return res.sendFile(openApiPath);
  }
  return res.status(404).json({ error: 'OpenAPI specification not found' });
});

docsRouter.get('/docs', (_req, res) => {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Younora API Documentation (v1.0.0-rc.1)</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css">
  <link rel="icon" type="image/png" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/favicon-32x32.png">
  <style>
    body { margin: 0; background-color: #fafafa; }
    .topbar { display: none !important; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function() {
      SwaggerUIBundle({
        url: '/api-docs/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIBundle.SwaggerUIStandalonePreset
        ],
        layout: "BaseLayout"
      });
    };
  </script>
</body>
</html>`;
  res.setHeader('Content-Type', 'text/html');
  return res.send(html);
});

docsRouter.get('/api-docs', (_req, res) => {
  res.redirect('/docs');
});

module.exports = docsRouter;

