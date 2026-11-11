/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');
const { swaggerSpec } = require('../config/swagger');

// Ensure output directories exist
const backendDocsDir = path.join(__dirname, '../docs');
const rootDocsDir = path.join(__dirname, '../../../../docs');

if (!fs.existsSync(backendDocsDir)) fs.mkdirSync(backendDocsDir, { recursive: true });
if (!fs.existsSync(rootDocsDir)) fs.mkdirSync(rootDocsDir, { recursive: true });

const jsonStr = JSON.stringify(swaggerSpec, null, 2);
fs.writeFileSync(path.join(backendDocsDir, 'openapi.json'), jsonStr);
fs.writeFileSync(path.join(rootDocsDir, 'openapi.json'), jsonStr);

console.log(`OpenAPI 3.0.3 specification with ${Object.keys(swaggerSpec.paths).length} paths generated successfully.`);
