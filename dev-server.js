const express = require('express');
const cors = require('cors');
const path = require('path');
const devRouter = require('./routes/devRoutes');

const app = express();
const PORT = 8081;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/dev', devRouter);

// Fallback to serve chronicle.html
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'chronicle.html'));
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Dev Chronicle Tool is running on port ${PORT}`);
    console.log(`URL: http://localhost:${PORT}`);
});
