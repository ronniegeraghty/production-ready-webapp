const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const API_URL = process.env.API_URL || 'http://localhost:8080';

const MIME_TYPES = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'application/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
    // Health check endpoint
    if (req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'healthy', timestamp: new Date().toISOString() }));
        return;
    }

    // Serve static files
    let filePath = path.join(__dirname, req.url === '/' ? 'index.html' : req.url);
    const ext = path.extname(filePath);
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (err, content) => {
        if (err) {
            if (err.code === 'ENOENT') {
                // Serve index.html for SPA routing
                fs.readFile(path.join(__dirname, 'index.html'), (err, content) => {
                    if (err) {
                        res.writeHead(500);
                        res.end('Error loading page');
                        return;
                    }
                    // Inject API URL before the script
                    let html = content.toString();
                    html = html.replace(
                        '<script>',
                        `<script>\n        window.API_URL = '${API_URL}';`
                    );
                    res.writeHead(200, { 'Content-Type': 'text/html' });
                    res.end(html);
                });
            } else {
                res.writeHead(500);
                res.end('Server Error');
            }
            return;
        }

        // Inject API URL for HTML files
        if (ext === '.html') {
            let html = content.toString();
            html = html.replace(
                '<script>',
                `<script>\n        window.API_URL = '${API_URL}';`
            );
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(html);
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content);
        }
    });
});

server.listen(PORT, () => {
    console.log(`Frontend server running on port ${PORT}`);
    console.log(`API URL configured: ${API_URL}`);
});
