const http = require('http');
const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Test Server Working\n');
});
server.listen(8080, '0.0.0.0', () => {
    console.log('Test server running at http://localhost:8080/');
});
