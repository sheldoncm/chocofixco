const { planRequest } = require('./planner');
const { getProducts, calculateOrder } = require('./tools');
const { runAgent } = require('./agent');

// LEARNING NOTE: HYBRID AI ORCHESTRATION
// Deterministic tools handle predictable requests.
// Complex requests retain the Agentic RAG execution path.

const catalogue = 'ChocoFixCo live product catalogue';
const policy = 'ChocoFixCo ordering policy';
const money = value => `S$${Number(value).toFixed(2)}`;

function publicProduct(product) {
    const { available_quantity, ...safe } = product;
    return safe;
}

function response(answer, products = [], calculations = [],
                  sources = [], toolsUsed = [], mode = 'direct') {
    return {
        answer,
        products: products.map(publicProduct),
        calculations,
        sources,
        toolsUsed,
        mode
    };
}

function quantityFrom(text) {
    const words = {
        one: 1, two: 2, three: 3, four: 4, five: 5,
        six: 6, seven: 7, eight: 8, nine: 9, ten: 10
    };

    const match = text.match(
        /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:units?|boxes?|packs?|sets?|pieces?)\b/i
    );

    if (!match) return null;

    return words[match[1].toLowerCase()] ??
        Number(match[1]);
}

async function routeDeterministic(query, context = {}) {
    const text = query.toLowerCase().trim();

    const complex = /\b(compare|versus|recommend|suggest|explain|why|allerg|ingredients|vegan|halal|nut.free|dairy.free|gluten|corporate|birthday|anniversary)\b/i.test(text);

    // Fast, verified ordering policy.
    if (!complex &&
        /\b(tomorrow|same.day|next.day|advance|lead time|how early|how much notice)\b/i.test(text) &&
        !/\b(price|cost|total|cheapest|under|budget)\b/i.test(text)) {

        return response(
            'Our chocolates are freshly made to order. ' +
            'Please allow at least **two calendar days** ' +
            'before collection or delivery, Singapore time. ' +
            'Self-collection is complimentary; delivery is S$10 per order.',
            [], [], [policy]
        );
    }

    const cheapest = /\b(cheapest|least expensive|most affordable|lowest priced)\b/i.test(text);

    const budgetMatch = text.match(
        /\b(?:under|below|less than|up to|within)\s*(?:sgd|s\$|\$)?\s*(\d+(?:\.\d{1,2})?)/i
    );

    const estimate = /\b(calculate|total|how much|cost|estimate)\b/i.test(text);

    const followUp = /^\s*(?:what about|how about|and|instead|make it)\b/i.test(text);

    if (!complex && (cheapest || budgetMatch || estimate || followUp)) {
        const products = await getProducts();

        if (!products.length) {
            return response(
                'Our collection is temporarily unavailable. Please check again shortly.',
                [], [], [catalogue], ['get_products']
            );
        }

        let selected = null;

        if (cheapest) {
            selected = [...products].sort(
                (a, b) => a.price - b.price
            )[0];
        } else {
            selected = [...products]
                .sort((a, b) => b.name.length - a.name.length)
                .find(p => text.includes(p.name.toLowerCase()));
        }

        if (!selected && followUp &&
            Number.isSafeInteger(context.product_id)) {
            selected = products.find(
                p => Number(p.product_id) === context.product_id
            );
        }

        if (budgetMatch && !estimate && !cheapest && !selected) {
            const budget = Number(budgetMatch[1]);

            const inclusive = /(?:up to|within)/i.test(
                budgetMatch[0]
            );

            const matches = products.filter(p =>
                inclusive ? p.price <= budget : p.price < budget
            );

            return response(
                matches.length
                    ? `Here are ${matches.length} chocolates within your requested price range. Each is freshly made to order.`
                    : 'There are currently no chocolates matching that price range.',
                matches, [], [catalogue], ['get_products']
            );
        }

        if (selected) {
            const quantity = quantityFrom(text);

            if (estimate || quantity !== null || followUp) {
                const units = quantity ??
                    (followUp && Number.isSafeInteger(context.quantity)
                        ? context.quantity : null);

                if (!units || units < 1 || units > 10) {
                    return response(
                        `**${selected.name}** is ${money(selected.price)} each. ` +
                        'How many would you like? You may order between 1 and 10 units.',
                        [selected], [], [catalogue, policy],
                        ['get_products']
                    );
                }

                const collection = /\b(collection|collect|pickup|pick up)\b/i.test(text);
                const deliveryRequested = /\b(delivery|deliver|delivered)\b/i.test(text);

                const delivery = collection ? false :
                    deliveryRequested ? true :
                    followUp && typeof context.delivery === 'boolean'
                        ? context.delivery : null;

                if (delivery === null) {
                    return response(
                        `**${selected.name}** is ${money(selected.price)} each. ` +
                        'Would you prefer complimentary self-collection or delivery at S$10 per order?',
                        [selected], [], [catalogue, policy],
                        ['get_products']
                    );
                }

                const calculation = await calculateOrder({
                    product_id: Number(selected.product_id),
                    quantity: units,
                    delivery
                });

                if (!calculation.available) {
                    return response(
                        'We are unable to fulfil that quantity at present. Please try a smaller quantity.',
                        [], [], [catalogue], ['get_products', 'calculate_order']
                    );
                }

                return response(
                    `**${selected.name}** is ${money(selected.price)} each. ` +
                    `Your estimate for ${units} ${units === 1 ? 'unit' : 'units'} ` +
                    `with ${delivery ? 'delivery' : 'self-collection'} is ` +
                    `**${money(calculation.total)}**.`,
                    [selected],
                    [calculation],
                    [catalogue, policy, 'ChocoFixCo order calculator'],
                    ['get_products', 'calculate_order']
                );
            }

            return response(
                `${cheapest ? 'Our most affordable option is ' : 'Discover our '}` +
                `**${selected.name}**, at ${money(selected.price)} each. ` +
                'Freshly made to order.',
                [selected], [], [catalogue], ['get_products']
            );
        }
    }

    // Preserve genuine autonomous tool selection for complex requests.
    const result = await runAgent(query);

    // Do not display unrelated catalogue entries automatically.
    const answer = String(result.answer || '').toLowerCase();

    result.products = (result.products || []).filter(
        product => answer.includes(product.name.toLowerCase())
    );

    result.mode = 'agentic';
    return result;
}

// Every customer conversation now uses the AI agent.
// Pricing and availability remain deterministic tools.
async function routeRequest(query, context = {}, history = []) {
    return planRequest(query, context, history);
}

module.exports = { routeRequest, routeDeterministic };
