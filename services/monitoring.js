const Sentry = require('@sentry/node');

let initialized = false;

function initMonitoring() {
    const dsn = process.env.SENTRY_DSN;
    if (initialized || !dsn || process.env.NODE_ENV === 'test') {
        return false;
    }

    Sentry.init({
        dsn: dsn.trim(),
        environment: process.env.NODE_ENV || 'production',
        tracesSampleRate: 0.01,
        autoSessionTracking: false
    });

    initialized = true;
    return true;
}

function captureException(error) {
    if (!initialized || !error) {
        return;
    }
    Sentry.captureException(error);
}

module.exports = {
    initMonitoring,
    captureException
};
