require('dotenv').config();

const shared = {
    username: process.env.DB_USERNAME || 'alex',
    password: process.env.DB_PASSWORD || '1234',
    database: process.env.DB_NAME || 'social_media_db',
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 5432,
    dialect: 'postgres',
    logging: false
};

module.exports = {
    development: shared,
    test: shared,
    production: process.env.DATABASE_URL
        ? {
            use_env_variable: 'DATABASE_URL',
            dialect: 'postgres',
            logging: false,
            ...(process.env.DB_SSL === 'true'
                ? { dialectOptions: { ssl: { require: true, rejectUnauthorized: false } } }
                : {})
        }
        : shared
};
