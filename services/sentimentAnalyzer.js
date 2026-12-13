const POSITIVE_STEMS = [
    'отличн', 'супер', 'быстр', 'стабильн', 'крут', 'любл', 'классн',
    'удобн', 'полезн', 'рад', 'восторг', 'шикарн', 'прекрасн', 'лучш',
    'спасиб', 'хорош', 'удачн', 'впечатл', 'качеств', 'эффективн',
    'рекоменд', 'одобр', 'нрав', 'мощн', 'идеальн', 'потряс', 'успешн',
    'great', 'awesome', 'fast', 'stable', 'love', 'good', 'best',
    'amazing', 'clean', 'useful', 'happy', 'smooth', 'nice', 'excellent',
    'recommend', 'helpful', 'brilliant', 'perfect', 'impressive', 'cool'
];

const NEGATIVE_STEMS = [
    'ужасн', 'плох', 'баг', 'ошибк', 'зависа', 'тормоз', 'проблем',
    'сломал', 'жалоб', 'отврат', 'кошмар', 'разочар', 'слаб', 'медлен',
    'вылета', 'глюч', 'сбой', 'критич', 'провал', 'недоволь', 'бесит',
    'обман', 'мусор', 'дорого', 'неудобн', 'скучн', 'сложн', 'паден',
    'bad', 'terrible', 'awful', 'bug', 'crash', 'slow', 'broken',
    'hate', 'worst', 'issue', 'error', 'lag', 'fail', 'poor',
    'disappoint', 'freeze', 'annoying', 'useless', 'horrible', 'problem'
];

const NEGATIONS = new Set([
    'не', 'нет', 'ни', 'без', 'вовсе', 'никак',
    'not', 'no', 'never', 'hardly', 'barely', 'without', 'cant', 'dont', 'doesnt', 'isnt', 'wasnt'
]);

const INTENSIFIERS = new Set([
    'очень', 'крайне', 'невероятно', 'максимально', 'безумно', 'сильно', 'абсолютно', 'супер',
    'very', 'extremely', 'super', 'really', 'totally', 'absolutely', 'incredibly', 'so'
]);

function tokenize(text) {
    if (typeof text !== 'string') return [];
    return text
        .toLowerCase()
        .replace(/ё/g, 'е')
        .replace(/['’]/g, '')
        .split(/[^a-zа-я0-9]+/i)
        .filter(Boolean);
}

function matchesStem(token, stems) {
    return stems.some((stem) => token.startsWith(stem));
}

function analyzeSentiment(text) {
    const tokens = tokenize(text);
    if (tokens.length === 0) {
        return {
            sentiment: 'neutral',
            score: 0,
            confidence: 0,
            matchedPositive: [],
            matchedNegative: []
        };
    }

    let rawScore = 0;
    let totalWeight = 0;
    const matchedPositive = [];
    const matchedNegative = [];

    for (let i = 0; i < tokens.length; i += 1) {
        const token = tokens[i];
        const isPos = matchesStem(token, POSITIVE_STEMS);
        const isNeg = !isPos && matchesStem(token, NEGATIVE_STEMS);

        if (!isPos && !isNeg) {
            continue;
        }

        const prev1 = i > 0 ? tokens[i - 1] : '';
        const prev2 = i > 1 ? tokens[i - 2] : '';
        const negated = NEGATIONS.has(prev1) || NEGATIONS.has(prev2);
        const intensified = INTENSIFIERS.has(prev1) || INTENSIFIERS.has(prev2);
        const weight = intensified ? 1.5 : 1;

        let polarity = isPos ? 1 : -1;
        if (negated) {
            polarity = -polarity;
        }

        rawScore += polarity * weight;
        totalWeight += weight;

        const label = negated ? `${prev1 || prev2} ${token}` : token;
        if (polarity > 0) {
            matchedPositive.push(label);
        } else {
            matchedNegative.push(label);
        }
    }

    if (totalWeight === 0) {
        return {
            sentiment: 'neutral',
            score: 0,
            confidence: 0.25,
            matchedPositive,
            matchedNegative
        };
    }

    const score = Number((rawScore / totalWeight).toFixed(2));
    const absScore = Math.abs(score);
    const sentiment = score >= 0.2 ? 'positive' : score <= -0.2 ? 'negative' : 'neutral';
    const coverageBoost = Math.min(totalWeight / 3, 1) * 0.4;
    const confidence = Number(Math.min(0.98, 0.4 + absScore * 0.45 + coverageBoost * 0.35).toFixed(2));

    return {
        sentiment,
        score,
        confidence,
        matchedPositive,
        matchedNegative
    };
}

module.exports = {
    analyzeSentiment
};
