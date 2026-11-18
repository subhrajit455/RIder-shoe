/* eslint-disable no-console */
const fs = require('fs');
const path = require('path');

const postmanCollection = {
  info: {
    name: 'Younora Luxury Fashion Backend API',
    description: 'Postman Collection for Younora Luxury Commerce Backend (v1.0.0-rc.1)',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  variable: [
    { key: 'baseUrl', value: 'http://localhost:5000/api/v1', type: 'string' },
    { key: 'adminToken', value: '', type: 'string' },
    { key: 'customerToken', value: '', type: 'string' },
  ],
  item: [
    {
      name: '00. Health & Probe',
      item: [
        {
          name: 'Health Check probe',
          request: {
            method: 'GET',
            url: { raw: '{{baseUrl}}/health', host: ['{{baseUrl}}'], path: ['health'] },
          },
        },
      ],
    },
    {
      name: '01. Auth',
      item: [
        {
          name: 'Admin Login',
          request: {
            method: 'POST',
            url: { raw: '{{baseUrl}}/auth/admin/login', host: ['{{baseUrl}}'], path: ['auth', 'admin', 'login'] },
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: {
              mode: 'raw',
              raw: JSON.stringify({ email: 'admin@younora.com', password: 'AdminPassword@123' }, null, 2),
            },
          },
        },
        {
          name: 'Customer Register',
          request: {
            method: 'POST',
            url: { raw: '{{baseUrl}}/auth/customer/register', host: ['{{baseUrl}}'], path: ['auth', 'customer', 'register'] },
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: {
              mode: 'raw',
              raw: JSON.stringify({ name: 'Priya Sharma', email: 'priya@example.com', password: 'Customer@1234', phone: '9876543210' }, null, 2),
            },
          },
        },
        {
          name: 'Customer Login',
          request: {
            method: 'POST',
            url: { raw: '{{baseUrl}}/auth/customer/login', host: ['{{baseUrl}}'], path: ['auth', 'customer', 'login'] },
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: {
              mode: 'raw',
              raw: JSON.stringify({ email: 'priya@example.com', password: 'Customer@1234' }, null, 2),
            },
          },
        },
      ],
    },
    {
      name: '02. Storefront Catalog & Search',
      item: [
        {
          name: 'List Storefront Products',
          request: {
            method: 'GET',
            url: { raw: '{{baseUrl}}/store/products?page=1&limit=20', host: ['{{baseUrl}}'], path: ['store', 'products'], query: [{ key: 'page', value: '1' }, { key: 'limit', value: '20' }] },
          },
        },
        {
          name: 'Get Product Detail by Slug',
          request: {
            method: 'GET',
            url: { raw: '{{baseUrl}}/store/products/royal-chanderi-silk-anarkali', host: ['{{baseUrl}}'], path: ['store', 'products', 'royal-chanderi-silk-anarkali'] },
          },
        },
        {
          name: 'Public Batch Lookup',
          request: {
            method: 'GET',
            url: { raw: '{{baseUrl}}/store/batch/YNR-2611-WMN-0001', host: ['{{baseUrl}}'], path: ['store', 'batch', 'YNR-2611-WMN-0001'] },
          },
        },
      ],
    },
    {
      name: '03. Checkout & Orders',
      item: [
        {
          name: 'Calculate Cart / Order Pricing',
          request: {
            method: 'POST',
            url: { raw: '{{baseUrl}}/checkout/calculate', host: ['{{baseUrl}}'], path: ['checkout', 'calculate'] },
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: {
              mode: 'raw',
              raw: JSON.stringify({
                items: [{ variantId: '672000000000000000000010', qty: 1 }],
                shippingPincode: '110001',
                paymentMethod: 'RAZORPAY',
              }, null, 2),
            },
          },
        },
        {
          name: 'Create Customer Order',
          request: {
            method: 'POST',
            url: { raw: '{{baseUrl}}/checkout/order', host: ['{{baseUrl}}'], path: ['checkout', 'order'] },
            header: [
              { key: 'Content-Type', value: 'application/json' },
              { key: 'Authorization', value: 'Bearer {{customerToken}}' },
            ],
            body: {
              mode: 'raw',
              raw: JSON.stringify({
                paymentMethod: 'RAZORPAY',
                shippingAddress: {
                  name: 'Priya Sharma',
                  line1: '123 Heritage Lane',
                  city: 'New Delhi',
                  state: 'Delhi',
                  pincode: '110001',
                  phone: '9876543210',
                },
              }, null, 2),
            },
          },
        },
      ],
    },
    {
      name: '04. Reselling',
      item: [
        {
          name: 'Get Reseller Wallet Balance',
          request: {
            method: 'GET',
            url: { raw: '{{baseUrl}}/reseller/wallet', host: ['{{baseUrl}}'], path: ['reseller', 'wallet'] },
            header: [{ key: 'Authorization', value: 'Bearer {{customerToken}}' }],
          },
        },
        {
          name: 'Create Share Link',
          request: {
            method: 'POST',
            url: { raw: '{{baseUrl}}/reseller/shares', host: ['{{baseUrl}}'], path: ['reseller', 'shares'] },
            header: [
              { key: 'Content-Type', value: 'application/json' },
              { key: 'Authorization', value: 'Bearer {{customerToken}}' },
            ],
            body: {
              mode: 'raw',
              raw: JSON.stringify({
                productId: '672000000000000000000001',
                margins: [{ variantId: '672000000000000000000010', marginAmountPaise: 25000 }],
              }, null, 2),
            },
          },
        },
      ],
    },
    {
      name: '05. Executive Dashboard & Reports',
      item: [
        {
          name: 'Executive Dashboard Summary',
          request: {
            method: 'GET',
            url: { raw: '{{baseUrl}}/admin/dashboard/summary?range=30d', host: ['{{baseUrl}}'], path: ['admin', 'dashboard', 'summary'], query: [{ key: 'range', value: '30d' }] },
            header: [{ key: 'Authorization', value: 'Bearer {{adminToken}}' }],
          },
        },
        {
          name: 'Sales Register Report (JSON)',
          request: {
            method: 'GET',
            url: { raw: '{{baseUrl}}/admin/reports/sales?format=json', host: ['{{baseUrl}}'], path: ['admin', 'reports', 'sales'], query: [{ key: 'format', value: 'json' }] },
            header: [{ key: 'Authorization', value: 'Bearer {{adminToken}}' }],
          },
        },
        {
          name: 'Sales Register Report (CSV)',
          request: {
            method: 'GET',
            url: { raw: '{{baseUrl}}/admin/reports/sales?format=csv', host: ['{{baseUrl}}'], path: ['admin', 'reports', 'sales'], query: [{ key: 'format', value: 'csv' }] },
            header: [{ key: 'Authorization', value: 'Bearer {{adminToken}}' }],
          },
        },
        {
          name: 'Batch-wise Inventory Report',
          request: {
            method: 'GET',
            url: { raw: '{{baseUrl}}/admin/reports/batch-wise', host: ['{{baseUrl}}'], path: ['admin', 'reports', 'batch-wise'] },
            header: [{ key: 'Authorization', value: 'Bearer {{adminToken}}' }],
          },
        },
      ],
    },
  ],
};

const postmanPath = path.join(__dirname, '../../../../docs/Younora-Backend.postman_collection.json');
fs.writeFileSync(postmanPath, JSON.stringify(postmanCollection, null, 2));
console.log('Postman collection generated at:', postmanPath);
