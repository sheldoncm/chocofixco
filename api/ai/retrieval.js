const knowledge = require('./knowledge/chocolate.json');
const { embed, cosineSimilarity } = require('./embeddings');

// LEARNING NOTE: SEMANTIC RAG
// Embed the knowledge corpus, embed the user's query,
// rank documents by similarity and retrieve relevant context.
// The small corpus does not require a separate vector database.

let indexPromise;

async function getIndex() {
    if (!indexPromise) {
        indexPromise = (async () => {
            const vectors = await embed(
                knowledge.map(doc =>
                    'search_document: ' + doc.title + ' ' + doc.text)
            );

            return knowledge.map((doc, i) => ({
                ...doc,
                vector: vectors[i]
            }));
        })().catch(error => {
            indexPromise = undefined;
            throw error;
        });
    }

    return indexPromise;
}

async function retrieveKnowledge(query, limit = 3) {
    if (typeof query !== 'string' ||
        !query.trim() || query.length > 1000) {
        throw new Error('Invalid retrieval query');
    }

    const index = await getIndex();
    const [queryVector] = await embed('search_query: ' + query);

    return index.map(({ vector, ...doc }) => ({
        ...doc,
        score: cosineSimilarity(queryVector, vector)
    }))
        .sort((a, b) => b.score - a.score)
        .slice(0, Math.min(3, Math.max(1, limit)));
}

module.exports = { retrieveKnowledge };
