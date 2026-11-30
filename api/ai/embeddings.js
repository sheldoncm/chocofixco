const { request } = require('./llm');

// LEARNING NOTE: EMBEDDINGS
// Embeddings represent text as numerical vectors.
// Similar meanings should produce similar vector representations.

async function embed(input) {
    const texts = Array.isArray(input) ? input : [input];

    const result = await request('/api/embed', {
        model: 'nomic-embed-text',
        input: texts
    });

    if (!Array.isArray(result.embeddings) ||
        result.embeddings.length !== texts.length ||
        !result.embeddings.every(vector =>
            Array.isArray(vector) &&
            vector.length > 0 &&
            vector.every(Number.isFinite))) {
        throw new Error('Invalid embedding response');
    }

    return result.embeddings;
}

function cosineSimilarity(a, b) {
    if (!a.length || a.length !== b.length) {
        throw new Error('Embedding dimension mismatch');
    }

    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }

    return normA && normB
        ? dot / Math.sqrt(normA * normB)
        : 0;
}

module.exports = { embed, cosineSimilarity };
