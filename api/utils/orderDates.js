function validDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;

    const parsed = new Date(value + 'T00:00:00Z');

    if (Number.isNaN(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== value) return false;

    const today = new Date();
    const singaporeToday = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Singapore',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(today);

    // LEARNING NOTE: BUSINESS RULE VALIDATION
    // Enforce two calendar days' notice in Singapore.
    // UTC arithmetic avoids dependence on server timezone.
    const earliest = new Date(singaporeToday + 'T00:00:00Z');
    earliest.setUTCDate(earliest.getUTCDate() + 2);

    return value >= earliest.toISOString().slice(0, 10);
}


module.exports = { validDate };
