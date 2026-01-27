require('dotenv').config();
const fetch = (...args) => import('node-fetch').then(({ default: fetch }) => fetch(...args));

async function listModels() {
    const key = process.env.GEMINI_API_KEY.trim();
    console.log('Using Key:', key.substring(0, 5) + '...');
    try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${key}`);
        const data = await res.json();
        if (data.models) {
            console.log('Available Models:');
            data.models.forEach(m => {
                if (m.supportedGenerationMethods.includes('generateContent')) {
                    console.log(`- ${m.name} (${m.displayName})`);
                }
            });
        } else {
            console.error('Error listing models:', JSON.stringify(data));
        }
    } catch (e) {
        console.error('Fetch error:', e);
    }
}

listModels();
