require('dotenv').config();
const mongoose = require('mongoose');
const Post = require('./models/PostMongo');
const ActivityLog = require('./models/ActivityLog');
const { analyzeSentiment } = require('./services/sentimentAnalyzer');

function daysAgo(days) {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return date;
}

function buildSeedPost({ daysOffset, comments = [], ...rest }) {
    const postAnalysis = analyzeSentiment(rest.text);
    return {
        ...rest,
        sentimentScore: postAnalysis.score,
        createdAt: daysAgo(daysOffset),
        updatedAt: daysAgo(daysOffset),
        comments: comments.map((comment) => ({
            ...comment,
            sentimentScore: analyzeSentiment(comment.text).score
        }))
    };
}

const INITIAL_POSTS = [
    buildSeedPost({
        daysOffset: 0,
        text: 'Новая версия фреймворка работает невероятно быстро и стабильно! Рекомендую к обновлению.',
        platform: 'Telegram',
        sentiment: 'positive',
        likes: 245,
        views: 3400,
        tags: ['фреймворк', 'релиз', 'скорость'],
        comments: [
            { author: 'Иван', text: 'Полностью согласен, скорость выросла в разы, отличная работа!', sentiment: 'positive', likes: 14 },
            { author: 'Мария', text: 'А есть инструкция по миграции с прошлой версии?', sentiment: 'neutral', likes: 5 }
        ]
    }),
    buildSeedPost({
        daysOffset: 1,
        text: 'Приложение постоянно зависает после обновления и вылетает с ошибкой. Ужасный сервис.',
        platform: 'VK',
        sentiment: 'negative',
        likes: 68,
        views: 1890,
        tags: ['баг', 'жалоба', 'обновление'],
        comments: [
            { author: 'Служба поддержки', text: 'Здравствуйте! Напишите нам в ЛС ваш ID, поможем разобраться.', sentiment: 'neutral', likes: 3 },
            { author: 'Дмитрий', text: 'Та же проблема на Android, тормозит экран настроек.', sentiment: 'negative', likes: 9 }
        ]
    }),
    buildSeedPost({
        daysOffset: 2,
        text: 'Завтра в 19:00 проведем прямой эфир с ответами на вопросы пользователей по дорожной карте.',
        platform: 'Twitter',
        sentiment: 'neutral',
        likes: 49,
        views: 1520,
        tags: ['анонс', 'стрим', 'qna'],
        comments: []
    }),
    buildSeedPost({
        daysOffset: 2,
        text: 'Новый визуальный редактор просто шикарный — очень удобный интерфейс и чистая типографика.',
        platform: 'Instagram',
        sentiment: 'positive',
        likes: 412,
        views: 5200,
        tags: ['дизайн', 'интерфейс', 'релиз'],
        comments: [
            { author: 'Алина', text: 'Очень красиво получилось, люблю тёмную тему!', sentiment: 'positive', likes: 21 }
        ]
    }),
    buildSeedPost({
        daysOffset: 3,
        text: 'Выпустили подробный видеообзор архитектуры микросервисов и контейнеризации в Docker.',
        platform: 'YouTube',
        sentiment: 'positive',
        likes: 530,
        views: 8900,
        tags: ['docker', 'аналитика', 'видео'],
        comments: [
            { author: 'Олег', text: 'Очень полезный разбор, спасибо за понятные схемы!', sentiment: 'positive', likes: 18 }
        ]
    }),
    buildSeedPost({
        daysOffset: 4,
        text: 'Сложно разобраться в новых тарифах, техподдержка отвечает слишком медленно.',
        platform: 'Twitter',
        sentiment: 'negative',
        likes: 34,
        views: 1240,
        tags: ['тарифы', 'поддержка', 'жалоба'],
        comments: []
    }),
    buildSeedPost({
        daysOffset: 5,
        text: 'Опубликовали ежемесячный отчёт по вовлечённости аудитории в социальных сетях за квартал.',
        platform: 'Telegram',
        sentiment: 'neutral',
        likes: 118,
        views: 2750,
        tags: ['аналитика', 'отчет', 'метрики'],
        comments: [
            { author: 'Елена', text: 'Удобная сводка по платформам, забрала в закладки.', sentiment: 'positive', likes: 7 }
        ]
    }),
    buildSeedPost({
        daysOffset: 5,
        text: 'Great performance boost after migrating our analytics pipeline to MongoDB and WebSockets!',
        platform: 'YouTube',
        sentiment: 'positive',
        likes: 289,
        views: 4100,
        tags: ['mongodb', 'realtime', 'скорость'],
        comments: []
    })
];

async function seedInitialPostsIfEmpty() {
    const [postsCount, logsCount] = await Promise.all([
        Post.countDocuments(),
        ActivityLog.countDocuments()
    ]);

    if (postsCount === 0 && logsCount === 0) {
        await Post.create(INITIAL_POSTS);
        console.log('Стартовые посты автоматически добавлены в MongoDB!');
        return true;
    }

    return false;
}

async function seed() {
    try {
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/social_media_db');
        await Post.deleteMany({});
        await Post.create(INITIAL_POSTS);
        console.log('Тестовые данные успешно добавлены в MongoDB!');
        process.exit(0);
    } catch (error) {
        console.error('Ошибка заполнения базы:', error);
        process.exit(1);
    }
}

if (require.main === module) {
    seed();
}

module.exports = {
    INITIAL_POSTS,
    seedInitialPostsIfEmpty
};
