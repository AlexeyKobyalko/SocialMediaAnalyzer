const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const postsRoutes = require('./routes/postsRoutes');
const authRoutes = require('./routes/authRoutes');
const usersRoutes = require('./routes/usersRoutes');
const integrationsRoutes = require('./routes/integrationsRoutes');
const activityRoutes = require('./routes/activityRoutes');
const workspaceRoutes = require('./routes/workspaceRoutes');
const { sequelize } = require('./models');
const { initMonitoring, captureException } = require('./services/monitoring');

initMonitoring();

function getAllowedOrigins() {
    const raw = process.env.CORS_ORIGIN;
    if (!raw || raw.trim() === '*') {
        return '*';
    }
    return raw
        .split(',')
        .map((item) => item.trim().replace(/\/+$/, ''))
        .filter(Boolean);
}

const app = express();

const allowedOrigins = getAllowedOrigins();
app.use(
    cors({
        origin: allowedOrigins === '*'
            ? true
            : (origin, callback) => {
                if (!origin || allowedOrigins.includes(origin)) {
                    return callback(null, true);
                }
                return callback(new Error('Origin not allowed by CORS'));
            },
        credentials: true,
        exposedHeaders: ['Content-Disposition']
    })
);

app.use(express.json());

if (process.env.NODE_ENV !== 'test') {
    app.use((req, res, next) => {
        console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url}`);
        next();
    });
}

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
app.use('/users', usersRoutes);
app.use('/posts', postsRoutes);
app.use('/integrations', integrationsRoutes);
app.use('/activity', activityRoutes);
app.use('/workspace', workspaceRoutes);

app.use((req, res) => {
    res.status(404).json({ error: 'Запрашиваемый маршрут не существует' });
});

app.use((err, req, res, next) => {
    captureException(err);
    if (process.env.NODE_ENV !== 'test') {
        console.error('Непредвиденная ошибка:', err.stack);
    }
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

module.exports = { app, getAllowedOrigins };
