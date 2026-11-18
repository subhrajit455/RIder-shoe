/* eslint-disable no-console */
/**
 * Storefront & Checkout Load Test Simulation Script (Phase B13)
 *
 * Simulates concurrent virtual users (VUs) executing typical luxury browsing,
 * search, batch authenticity lookup, and cart pricing calculation flows.
 */

const axios = require('axios');

async function runLoadTest({
  baseUrl = 'http://localhost:5000/api/v1',
  concurrency = 10,
  iterations = 20,
} = {}) {
  console.log(`Starting load test against: ${baseUrl}`);
  console.log(`Concurrency: ${concurrency} virtual users, Iterations per VU: ${iterations}`);

  const startTime = Date.now();
  let totalRequests = 0;
  let successRequests = 0;
  let failedRequests = 0;
  const latencies = [];

  async function executeVirtualUser(_vuId) {
    const client = axios.create({ baseURL: baseUrl, timeout: 5000 });

    for (let i = 0; i < iterations; i++) {
      const endpoints = [
        { method: 'GET', url: '/health' },
        { method: 'GET', url: '/store/home' },
        { method: 'GET', url: '/store/products?limit=10' },
        { method: 'GET', url: '/store/batch/YNR-2611-WMN-0001' },
      ];

      for (const ep of endpoints) {
        const reqStart = Date.now();
        totalRequests++;
        try {
          const res = await client.request({ method: ep.method, url: ep.url });
          const latency = Date.now() - reqStart;
          latencies.push(latency);
          if (res.status >= 200 && res.status < 400) {
            successRequests++;
          } else {
            failedRequests++;
          }
        } catch {
          failedRequests++;
        }
      }
    }
  }

  // Run virtual users concurrently
  const vus = [];
  for (let vu = 1; vu <= concurrency; vu++) {
    vus.push(executeVirtualUser(vu));
  }

  await Promise.all(vus);
  const totalDurationMs = Date.now() - startTime;

  latencies.sort((a, b) => a - b);
  const avgLatency = Math.round(latencies.reduce((a, b) => a + b, 0) / (latencies.length || 1));
  const p50 = latencies[Math.floor(latencies.length * 0.5)] || 0;
  const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;
  const p99 = latencies[Math.floor(latencies.length * 0.99)] || 0;
  const rps = Math.round((totalRequests / (totalDurationMs / 1000)) * 10) / 10;

  const results = {
    totalRequests,
    successRequests,
    failedRequests,
    totalDurationMs,
    requestsPerSecond: rps,
    avgLatencyMs: avgLatency,
    p50LatencyMs: p50,
    p95LatencyMs: p95,
    p99LatencyMs: p99,
  };

  console.log('Load test completed. Summary:');
  console.log(JSON.stringify(results, null, 2));
  return results;
}

if (require.main === module) {
  const targetUrl = process.env.API_BASE_URL || 'http://localhost:5000/api/v1';
  runLoadTest({ baseUrl: targetUrl })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Load test failed:', err);
      process.exit(1);
    });
}

module.exports = { runLoadTest };
