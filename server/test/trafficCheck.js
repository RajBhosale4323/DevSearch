// Local-only smoke check, not a production capacity estimate. No dotenv or account writes.
process.env.NODE_ENV = 'test';
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const { gunzipSync } = require('node:zlib');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const app = require('../server');

const server = app.listen(0, '127.0.0.1');
const clients = 8;
const repetitions = 5;

function get(route, headers = {}) {
    const options = { host: '127.0.0.1', port: server.address().port, path: route, headers };
    return new Promise((resolve, reject) => {
        const request = http.get(options, response => {
            const chunks = [];
            response.on('data', chunk => chunks.push(chunk));
            response.on('error', reject);
            response.on('end', () => resolve({
                status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks)
            }));
        });
        request.on('error', reject);
        request.setTimeout(10000, () => request.destroy(new Error('Local request timed out')));
    });
}

async function run() {
    await once(server, 'listening');
    const gzip = { 'Accept-Encoding': 'gzip' };
    const file = '/data/languages/nodejs.json';
    const original = readFileSync(path.join(__dirname, '../../client/public', file));
    const compressed = await get(file, gzip);
    assert.equal(compressed.headers['content-encoding'], 'gzip');
    assert.deepEqual(gunzipSync(compressed.body), original);
    console.log(`Node.js topic: ${original.length} bytes raw, ${compressed.body.length} bytes with gzip`);

    const index = await get('/data/index.json');
    const routes = [
        ['/api/auth/me', {}, 200],
        ['/data/index.json', { 'If-None-Match': index.headers.etag }, 304],
        ['/data/languages/python.json', gzip, 200]
    ];
    const times = [];
    async function browse() {
        for (let i = 0; i < repetitions; i++) {
            for (const [route, headers, expected] of routes) {
                const start = performance.now();
                const response = await get(route, headers);
                times.push(performance.now() - start);
                assert.equal(response.status, expected, route);
                assert.equal(response.headers['set-cookie'], undefined);
                if (expected === 304) assert.equal(response.body.length, 0);
                if (route === '/api/auth/me') assert.equal(JSON.parse(response.body).authenticated, false);
                if (headers === gzip) assert.equal(response.headers['content-encoding'], 'gzip');
            }
        }
    }
    await Promise.all(Array.from({ length: clients }, browse));
    assert.equal(times.length, clients * repetitions * routes.length);
    times.sort((a, b) => a - b);
    const p95 = times[Math.ceil(times.length * 0.95) - 1];
    console.log(`${times.length} requests passed with ${clients} concurrent clients; p95 ${p95.toFixed(1)} ms`);
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
}).finally(() => server.close());
