const path = require('node:path');
const fs = require('node:fs/promises');
const express = require('express');
const compression = require('compression');

const dataRoot = path.resolve(__dirname, '../client/public/data');
const indexPath = path.join(dataRoot, 'index.json');
const clientBuild = path.resolve(__dirname, '../client/dist');
const revalidate = 'public, no-cache';
const immutable = 'public, max-age=31536000, immutable';
let cachedIndex;

// Share one index read across concurrent requests. A replaced manifest invalidates it.
async function topicRevisions() {
    const stat = await fs.stat(indexPath);
    const identity = `${stat.ino}:${stat.size}:${stat.ctimeMs}`;
    if (cachedIndex?.identity !== identity) {
        const revisions = fs.readFile(indexPath, 'utf8').then(text => {
            const index = JSON.parse(text);
            return new Map(index.languages.map(topic => [topic.id, topic.sha256]));
        });
        cachedIndex = { identity, revisions };
        revisions.catch(() => {
            if (cachedIndex?.revisions === revisions) cachedIndex = undefined;
        });
    }
    return cachedIndex.revisions;
}

function notFound(req, res) {
    return res.status(404).json({ error: 'Not found' });
}

// Only the published manifest and its listed topics are public. Never use dist/data,
// the repo's data directory or a symlink as a fallback for a missing document.
async function serveCatalogue(req, res) {
    if (!['GET', 'HEAD'].includes(req.method)) return notFound(req, res);
    const match = /^\/languages\/([a-z0-9_-]+)\.json$/.exec(req.path);
    if (!match && req.path !== '/index.json') return notFound(req, res);
    try {
        if (await fs.realpath(indexPath) !== indexPath) return notFound(req, res);
        let file = indexPath;
        let policy = revalidate;
        if (match) {
            const id = match[1];
            const revisions = await topicRevisions();
            if (!revisions.has(id)) return notFound(req, res);
            file = path.join(dataRoot, 'languages', `${id}.json`);
            if (await fs.realpath(file) !== file) return notFound(req, res);
            const revision = revisions.get(id);
            if (revision && req.query.v === revision) policy = immutable;
        }
        return res.sendFile(path.relative(dataRoot, file), {
            root: dataRoot,
            headers: { 'Cache-Control': policy }
        });
    } catch {
        return notFound(req, res);
    }
}

const files = express.Router();
// Mounted after the API, so account responses never enter public compression or caches.
files.use(compression({ level: 4 }));
files.use('/data', serveCatalogue);
files.use('/assets', express.static(path.join(clientBuild, 'assets'), {
    maxAge: '1y', immutable: true, index: false
}), notFound);
files.get('/favicon.svg', (req, res) => res.sendFile('favicon.svg', { root: clientBuild }));
files.use((req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method) || !req.accepts('html')) return notFound(req, res);
    res.set('Cache-Control', revalidate);
    res.sendFile('index.html', { root: clientBuild }, error => {
        if (!error) return;
        if (res.headersSent) return next(error);
        return notFound(req, res);
    });
});

module.exports = { files, notFound };
