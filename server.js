require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const postsRoutes = require('./routes/postsRoutes');
const authRoutes = require('./routes/authRoutes');
const activityRoutes = require('./routes/activityRoutes');
const { sequelize } = require('./models');
const { initSocket } = require('./socket/socketManager');
const { seedInitialPostsIfEmpty } = require('./seedMongo');

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

initSocket(server);

app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
    console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url}`);
    next();
});

app.get('/health', async (req, res) => {
    const mongoReady = mongoose.connection.readyState === 1;
    let postgresReady = false;

    try {
        await sequelize.authenticate();
        postgresReady = true;
    } catch (error) {
        postgresReady = false;
    }

    const healthy = mongoReady && postgresReady;
    res.status(healthy ? 200 : 503).json({
        status: healthy ? 'ok' : 'degraded',
        uptime: Math.round(process.uptime()),
        databases: {
            mongodb: mongoReady ? 'connected' : 'disconnected',
            postgres: postgresReady ? 'connected' : 'disconnected'
        }
    });
});

app.use('/auth', authRoutes);
app.use('/posts', postsRoutes);
app.use('/activity', activityRoutes);

app.use((req, res) => {
    res.status(404).json({ error: "Запрашиваемый маршрут не существует" });
});

app.use((err, req, res, next) => {
    console.error('Непредвиденная ошибка:', err.stack);
    res.status(500).json({ error: "Внутренняя ошибка сервера" });
});

server.listen(PORT, async () => {
    console.log(`===========================================`);
    console.log(`Сервер запущен на http://localhost:${PORT}`);

    try {
        await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/social_media_db');
        console.log(' Подключение к MongoDB успешно установлено!');
        if (process.env.AUTO_SEED_MONGO !== 'false') {
            await seedInitialPostsIfEmpty();
        }
    } catch (error) {
        console.error(' Ошибка подключения к MongoDB:', error.message);
    }

    try {
        await sequelize.authenticate();
        console.log(' Подключение к PostgreSQL успешно установлено!');
    } catch (error) {
        console.warn(' PostgreSQL пока не подключен (аутентификация будет недоступна):', error.message);
    }

    console.log(`===========================================`);
});
