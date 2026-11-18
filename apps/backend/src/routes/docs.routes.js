const express = require('express');
const swaggerUi = require('swagger-ui-express');
const { swaggerSpec } = require('../config/swagger');

const docsRouter = express.Router();

// 1. Raw OpenAPI JSON spec endpoints
docsRouter.get('/api-docs.json', (_req, res) => {
  res.setHeader('Content-Type', 'application/json');
  return res.json(swaggerSpec);
});

// Alias for existing tooling / backward compatibility
docsRouter.get('/api-docs/openapi.json', (_req, res) => {
  res.setHeader('Content-Type', 'application/json');
  return res.json(swaggerSpec);
});

// 2. Swagger UI interactive documentation
const swaggerUiOptions = {
  customSiteTitle: 'Younora Luxury Fashion API Documentation',
  customCss: `
    .swagger-ui .topbar { display: none !important; }
    .swagger-ui .info .title { color: #1a1a1a; font-family: serif; }
  `,
  swaggerOptions: {
    persistAuthorization: true,
    displayRequestDuration: true,
    filter: true,
  },
};

docsRouter.use('/api-docs', swaggerUi.serve);
docsRouter.get('/api-docs', swaggerUi.setup(swaggerSpec, swaggerUiOptions));

// 3. User friendly redirect alias /docs -> /api-docs
docsRouter.get('/docs', (_req, res) => {
  return res.redirect('/api-docs');
});

module.exports = docsRouter;
