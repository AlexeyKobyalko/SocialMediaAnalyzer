require('dotenv').config();
const http = require('http');
const mongoose = require('mongoose');
const { app } = require('./app');
const { sequelize } = require('./models');
const { initSocket } = require('./socket/socketManager');
const { seedInitialPostsIfEmpty } = require('./seedMongo');

const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

initSocket(server);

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
