// Initialize Application Insights first (before other imports)
const appInsights = require('applicationinsights');
if (process.env.APPLICATIONINSIGHTS_CONNECTION_STRING) {
    appInsights.setup(process.env.APPLICATIONINSIGHTS_CONNECTION_STRING)
        .setAutoCollectRequests(true)
        .setAutoCollectPerformance(true, true)
        .setAutoCollectExceptions(true)
        .setAutoCollectDependencies(true)
        .setAutoCollectConsole(true, true)
        .setUseDiskRetryCaching(true)
        .setSendLiveMetrics(true)
        .start();
    console.log('Application Insights initialized');
}

const http = require('http');
const { CosmosClient } = require('@azure/cosmos');
const { DefaultAzureCredential } = require('@azure/identity');

const PORT = process.env.PORT || 8080;
const COSMOS_ENDPOINT = process.env.COSMOS_ENDPOINT;
const COSMOS_DATABASE = process.env.COSMOS_DATABASE || 'appdb';
const COSMOS_CONTAINER = process.env.COSMOS_CONTAINER || 'items';
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(',');

let container = null;

// Initialize Cosmos DB with Managed Identity
async function initializeCosmosDB() {
    if (!COSMOS_ENDPOINT) {
        console.log('COSMOS_ENDPOINT not set - running in demo mode');
        return false;
    }

    try {
        const credential = new DefaultAzureCredential();
        const client = new CosmosClient({
            endpoint: COSMOS_ENDPOINT,
            aadCredentials: credential
        });

        const { database } = await client.databases.createIfNotExists({ id: COSMOS_DATABASE });
        const { container: cosmosContainer } = await database.containers.createIfNotExists({
            id: COSMOS_CONTAINER,
            partitionKey: { paths: ['/id'] }
        });
        container = cosmosContainer;
        console.log('Cosmos DB initialized successfully');
        return true;
    } catch (error) {
        console.error('Failed to initialize Cosmos DB:', error.message);
        return false;
    }
}

// In-memory storage for demo mode
let inMemoryItems = [];

// Parse JSON body
async function parseBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                resolve(body ? JSON.parse(body) : {});
            } catch (e) {
                reject(new Error('Invalid JSON'));
            }
        });
        req.on('error', reject);
    });
}

// CORS headers
function setCorsHeaders(res, origin) {
    // In development/demo mode, allow all origins for easier local testing
    const isDemoMode = !COSMOS_ENDPOINT;
    const allowedOrigin = isDemoMode ? (origin || '*') : (ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0]);
    res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400');
}

// Send JSON response
function sendJSON(res, statusCode, data) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
}

// Route handlers
const routes = {
    'GET /api/health': async (req, res) => {
        const health = {
            status: 'healthy',
            timestamp: new Date().toISOString(),
            version: process.env.npm_package_version || '1.0.0',
            cosmosDB: container ? 'connected' : 'demo-mode',
            environment: process.env.NODE_ENV || 'development'
        };
        sendJSON(res, 200, health);
    },

    'GET /api/items': async (req, res) => {
        try {
            let items;
            if (container) {
                const { resources } = await container.items
                    .query('SELECT * FROM c ORDER BY c.createdAt DESC')
                    .fetchAll();
                items = resources;
            } else {
                items = [...inMemoryItems].sort((a, b) => 
                    new Date(b.createdAt) - new Date(a.createdAt)
                );
            }
            sendJSON(res, 200, items);
        } catch (error) {
            console.error('Error fetching items:', error);
            sendJSON(res, 500, { error: 'Failed to fetch items' });
        }
    },

    'POST /api/items': async (req, res) => {
        try {
            const body = await parseBody(req);
            
            if (!body.title || typeof body.title !== 'string' || body.title.trim().length === 0) {
                sendJSON(res, 400, { error: 'Title is required' });
                return;
            }

            const item = {
                id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                title: body.title.trim().substring(0, 200),
                description: (body.description || '').trim().substring(0, 1000),
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            if (container) {
                await container.items.create(item);
            } else {
                inMemoryItems.push(item);
            }

            sendJSON(res, 201, item);
        } catch (error) {
            console.error('Error creating item:', error);
            sendJSON(res, 500, { error: 'Failed to create item' });
        }
    },

    'GET /api/items/:id': async (req, res, params) => {
        try {
            const { id } = params;
            let item;

            if (container) {
                const { resource } = await container.item(id, id).read();
                item = resource;
            } else {
                item = inMemoryItems.find(i => i.id === id);
            }

            if (!item) {
                sendJSON(res, 404, { error: 'Item not found' });
                return;
            }

            sendJSON(res, 200, item);
        } catch (error) {
            console.error('Error fetching item:', error);
            sendJSON(res, 500, { error: 'Failed to fetch item' });
        }
    },

    'DELETE /api/items/:id': async (req, res, params) => {
        try {
            const { id } = params;

            if (container) {
                await container.item(id, id).delete();
            } else {
                const index = inMemoryItems.findIndex(i => i.id === id);
                if (index === -1) {
                    sendJSON(res, 404, { error: 'Item not found' });
                    return;
                }
                inMemoryItems.splice(index, 1);
            }

            sendJSON(res, 204, null);
        } catch (error) {
            console.error('Error deleting item:', error);
            sendJSON(res, 500, { error: 'Failed to delete item' });
        }
    }
};

// Router
function matchRoute(method, url) {
    const path = url.split('?')[0];
    
    // Exact match
    const exactKey = `${method} ${path}`;
    if (routes[exactKey]) {
        return { handler: routes[exactKey], params: {} };
    }

    // Pattern match (e.g., /api/items/:id)
    for (const [pattern, handler] of Object.entries(routes)) {
        const [routeMethod, routePath] = pattern.split(' ');
        if (routeMethod !== method) continue;

        const patternParts = routePath.split('/');
        const pathParts = path.split('/');

        if (patternParts.length !== pathParts.length) continue;

        const params = {};
        let match = true;

        for (let i = 0; i < patternParts.length; i++) {
            if (patternParts[i].startsWith(':')) {
                params[patternParts[i].slice(1)] = pathParts[i];
            } else if (patternParts[i] !== pathParts[i]) {
                match = false;
                break;
            }
        }

        if (match) {
            return { handler, params };
        }
    }

    return null;
}

// Create server
const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin || '';
    setCorsHeaders(res, origin);

    // Handle preflight
    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    const route = matchRoute(req.method, req.url);

    if (route) {
        try {
            await route.handler(req, res, route.params);
        } catch (error) {
            console.error('Route error:', error);
            sendJSON(res, 500, { error: 'Internal server error' });
        }
    } else {
        sendJSON(res, 404, { error: 'Not found' });
    }
});

// Start server
async function start() {
    await initializeCosmosDB();
    
    server.listen(PORT, () => {
        console.log(`Backend server running on port ${PORT}`);
        console.log(`Cosmos DB mode: ${container ? 'connected' : 'demo (in-memory)'}`);
        console.log(`Allowed origins: ${ALLOWED_ORIGINS.join(', ')}`);
    });
}

start().catch(console.error);
