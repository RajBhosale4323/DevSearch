const path = require('node:path');
const express = require('express');
const morgan = require('morgan');

// Read configuration before loading the account, mail and security modules.
if (process.env.NODE_ENV !== 'test') {
    require('dotenv').config({ path: [path.resolve(__dirname, '../.env'), '.env'], quiet: true });
}

const accounts = require('./accounts');
const { browserHeaders, protectApi, apiCors, proxyHops } = require('./security');
const { files, notFound } = require('./publicFiles');

// if backend not working
function accountError(error, req, res, next) {
    if (res.headersSent) return next(error);
    if ([400, 413, 415].includes(error.status)) {
        return res.status(error.status).json({ error: 'Invalid request body.' });
    }
    return res.status(503).json({ error: 'Account service unavailable. Please try again.' });
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', proxyHops || false);
app.use(browserHeaders);
if (process.env.NODE_ENV !== 'test') {
    // Never log request bodies, cookies, query strings or account details.
    app.use(morgan(':method :status :response-time ms', {
        skip: (req, res) => process.env.NODE_ENV === 'production' && res.statusCode < 400
    }));
}
app.use('/api', protectApi, apiCors, accounts, notFound, accountError);
app.use(files);

if (require.main === module) {
    const port = process.env.PORT || 5000;
    app.listen(port, () => console.log(`DevSearch listening on port ${port}`));
}

module.exports = app;
