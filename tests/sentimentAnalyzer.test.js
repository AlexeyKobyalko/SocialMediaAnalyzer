const { analyzeSentiment } = require('../services/sentimentAnalyzer');

describe('sentimentAnalyzer', () => {
    test('detects positive Russian text', () => {
        const result = analyzeSentiment('Отличный сервис, работает быстро и стабильно!');
        expect(result.sentiment).toBe('positive');
        expect(result.score).toBeGreaterThan(0.5);
        expect(result.matchedPositive.length).toBeGreaterThanOrEqual(2);
    });

    test('detects negative Russian text', () => {
        const result = analyzeSentiment('Ужасный сервис, приложение постоянно зависает и вылетает с ошибкой');
        expect(result.sentiment).toBe('negative');
        expect(result.score).toBeLessThan(-0.5);
        expect(result.matchedNegative.length).toBeGreaterThanOrEqual(2);
    });

    test('detects positive and negative English texts', () => {
        const positive = analyzeSentiment('Great release, very fast and super clean interface!');
        const negative = analyzeSentiment('Terrible update, awful crash and slow performance');

        expect(positive.sentiment).toBe('positive');
        expect(positive.score).toBeGreaterThan(0.5);
        expect(negative.sentiment).toBe('negative');
        expect(negative.score).toBeLessThan(-0.5);
    });

    test('inverts polarity when negation precedes a sentiment word', () => {
        const negatedPositive = analyzeSentiment('Сервис совсем не отличный и не удобный');
        const negatedNegative = analyzeSentiment('Без проблем и не плохо');

        expect(negatedPositive.sentiment).toBe('negative');
        expect(negatedNegative.sentiment).toBe('positive');
    });

    test('returns neutral for factual text without sentiment markers', () => {
        const result = analyzeSentiment('Завтра в 19:00 пройдет плановое совещание команды');
        expect(result.sentiment).toBe('neutral');
        expect(result.score).toBe(0);
    });

    test('handles empty or non-string input safely', () => {
        expect(analyzeSentiment('').sentiment).toBe('neutral');
        expect(analyzeSentiment('   ').confidence).toBe(0);
        expect(analyzeSentiment(null).score).toBe(0);
    });
});
