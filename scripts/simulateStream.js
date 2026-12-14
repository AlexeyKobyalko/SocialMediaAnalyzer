const PLATFORMS = ['Twitter', 'VK', 'Telegram', 'Instagram', 'YouTube'];

const POST_TEMPLATES = [
    {
        text: 'Отличный апдейт мобильного клиента! Всё работает очень быстро и стабильно, рекомендую.',
        tags: ['релиз', 'скорость', 'мобилка']
    },
    {
        text: 'Новый дашборд просто шикарный — удобный интерфейс, качественная визуализация и полезные метрики.',
        tags: ['дизайн', 'аналитика', 'интерфейс']
    },
    {
        text: 'Спасибо команде за мощное обновление API! Интеграция прошла успешно и без единого сбоя.',
        tags: ['api', 'релиз', 'интеграция']
    },
    {
        text: 'Awesome release! Real-time analytics feels super fast, clean and stable under load.',
        tags: ['realtime', 'analytics', 'release']
    },
    {
        text: 'Опубликовали еженедельную сводку по динамике охватов в пяти социальных сетях.',
        tags: ['отчет', 'аналитика', 'метрики']
    },
    {
        text: 'В четверг в 18:00 проведём открытый вебинар по настройке вебхуков и сбору событий.',
        tags: ['анонс', 'вебинар', 'webhooks']
    },
    {
        text: 'Вышла документация по новой схеме данных MongoDB и экспорту отчётов в JSON и CSV.',
        tags: ['документация', 'экспорт', 'mongodb']
    },
    {
        text: 'Сравниваем вовлечённость аудитории на Telegram и YouTube за текущий месяц.',
        tags: ['аналитика', 'сравнение', 'метрики']
    },
    {
        text: 'После обновления приложение постоянно зависает и вылетает с ошибкой при открытии ленты.',
        tags: ['баг', 'жалоба', 'обновление']
    },
    {
        text: 'Очень медленно загружаются графики, интерфейс тормозит и появились неприятные проблемы с фильтрами.',
        tags: ['баг', 'производительность', 'жалоба']
    },
    {
        text: 'Ужасный опыт с новым тарифом — слишком дорого, а техподдержка отвечает крайне медленно.',
        tags: ['тарифы', 'поддержка', 'жалоба']
    },
    {
        text: 'Critical bug after deploy: notifications freeze and mobile feed crashes with an error.',
        tags: ['bug', 'crash', 'support']
    },
    {
        text: 'Потрясающий прирост охвата после запуска новой кампании — показатели вовлечённости лучшие за квартал!',
        tags: ['маркетинг', 'охват', 'успех']
    },
    {
        text: 'Сервис снова недоступен, наблюдаются массовые сбои при загрузке комментариев.',
        tags: ['сбой', 'инцидент', 'поддержка']
    },
    {
        text: 'Запланированы технические работы в воскресенье с 03:00 до 04:00 по московскому времени.',
        tags: ['анонс', 'техработы', 'инфраструктура']
    }
];

const COMMENT_TEMPLATES = [
    { author: 'Алексей', text: 'Очень полезное обновление, спасибо за быструю работу!' },
    { author: 'Мария', text: 'Подскажите, когда появится поддержка дополнительных фильтров?' },
    { author: 'Дмитрий', text: 'У меня тоже сегодня наблюдались тормоза и ошибка загрузки.' },
    { author: 'Елена', text: 'Классный функционал, давно ждали экспорт отчётов.' },
    { author: 'Игорь', text: 'Принято, посмотрим детали на вебинаре.' },
    { author: 'София', text: 'Интерфейс стал намного удобнее и чище, отличная работа!' },
    { author: 'Поддержка', text: 'Спасибо за обратную связь, уже проверяем информацию.' },
    { author: 'Максим', text: 'Слабый релиз, критический баг так и не исправили.' }
];

function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
}

function printHelp() {
    console.log([
        'Использование: npm run simulate -- [опции]',
        '',
        'Опции:',
        '  --url <url>          Базовый URL API (по умолчанию: http://localhost:3000)',
        '  --interval <ms>      Интервал между постами в мс (по умолчанию: 1000)',
        '  --limit <n>          Количество постов (по умолчанию: 30; 0 — бесконечно)',
        '  --count <n>          Синоним для --limit',
        '  --platform <name>    Фиксированная платформа (Twitter, VK, Telegram, Instagram, YouTube)',
        '  --source <name>      Значение поля source: simulator или external (по умолчанию: simulator)',
        '  --help               Показать эту справку'
    ].join('\n'));
}

function parseCliArgs(argv = []) {
    const config = {
        url: process.env.SIMULATOR_API_URL || 'http://localhost:3000',
        interval: 1000,
        limit: 30,
        platform: null,
        source: 'simulator',
        help: false
    };

    for (let i = 0; i < argv.length; i += 1) {
        const token = argv[i];
        if (token === '--help' || token === '-h') {
            config.help = true;
            continue;
        }

        const eqIndex = token.indexOf('=');
        const key = eqIndex > -1 ? token.slice(0, eqIndex) : token;
        const value = eqIndex > -1 ? token.slice(eqIndex + 1) : argv[i + 1];

        if (key === '--url' && value) {
            config.url = value.replace(/\/+$/, '');
            if (eqIndex === -1) i += 1;
        } else if (key === '--interval' && value !== undefined) {
            const parsed = Number(value);
            if (Number.isFinite(parsed) && parsed >= 100) {
                config.interval = Math.round(parsed);
            }
            if (eqIndex === -1) i += 1;
        } else if ((key === '--limit' || key === '--count') && value !== undefined) {
            const parsed = Number(value);
            if (Number.isFinite(parsed) && parsed >= 0) {
                config.limit = Math.floor(parsed);
            }
            if (eqIndex === -1) i += 1;
        } else if (key === '--platform' && value) {
            config.platform = value.trim();
            if (eqIndex === -1) i += 1;
        } else if (key === '--source' && value) {
            const normalized = value.trim().toLowerCase();
            if (normalized === 'simulator' || normalized === 'external') {
                config.source = normalized;
            }
            if (eqIndex === -1) i += 1;
        }
    }

    return config;
}

function buildSimulatedPost(sequenceNumber, options = {}) {
    const template = pickRandom(POST_TEMPLATES);
    const platform = options.platform || pickRandom(PLATFORMS);
    const views = randomInt(350, 9500);
    const likes = Math.min(views, randomInt(8, Math.max(25, Math.floor(views * 0.14))));
    const commentsCount = Math.random() < 0.35 ? randomInt(1, 2) : 0;
    const comments = [];

    for (let i = 0; i < commentsCount; i += 1) {
        const sample = pickRandom(COMMENT_TEMPLATES);
        comments.push({
            author: sample.author,
            text: sample.text,
            sentiment: 'auto',
            likes: randomInt(0, 25)
        });
    }

    return {
        text: template.text,
        platform,
        sentiment: 'auto',
        likes,
        views,
        tags: template.tags,
        comments,
        source: options.source || 'simulator',
        externalId: `sim-${Date.now()}-${sequenceNumber}-${randomInt(1000, 9999)}`
    };
}

async function runSimulator(argv = process.argv.slice(2)) {
    const config = parseCliArgs(argv);
    if (config.help) {
        printHelp();
        return;
    }

    const endpoint = `${config.url}/integrations/posts`;
    let sent = 0;
    let failed = 0;
    let consecutiveErrors = 0;
    let stopped = false;
    let timerId = null;

    const finish = (reason) => {
        if (stopped) return;
        stopped = true;
        if (timerId) {
            clearTimeout(timerId);
        }
        console.log(`\nСимуляция остановлена (${reason}). Успешно отправлено: ${sent}, ошибок: ${failed}.`);
    };

    process.on('SIGINT', () => {
        finish('SIGINT');
        process.exit(0);
    });

    console.log('===========================================');
    console.log(`Симулятор потока публикаций -> ${endpoint}`);
    console.log(
        `Интервал: ${config.interval} мс | Лимит: ${config.limit === 0 ? 'без ограничений' : config.limit} | Источник: ${config.source}`
    );
    console.log('Нажмите Ctrl+C для остановки.');
    console.log('===========================================');

    const tick = async () => {
        if (stopped) return;
        const seq = sent + failed + 1;
        const payload = buildSimulatedPost(seq, {
            platform: config.platform,
            source: config.source
        });

        try {
            const response = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const bodyText = await response.text();
                throw new Error(`HTTP ${response.status}: ${bodyText}`);
            }

            const created = await response.json();
            sent += 1;
            consecutiveErrors = 0;
            const totalLabel = config.limit > 0 ? `${sent}/${config.limit}` : `#${sent}`;
            console.log(
                `[${totalLabel}] [${created.platform}] [${created.sentiment}] likes=${created.likes} views=${created.views} comments=${(created.comments || []).length}`
            );
        } catch (error) {
            failed += 1;
            consecutiveErrors += 1;
            console.error(`[Ошибка #${failed}] ${error.message}`);
            if (consecutiveErrors >= 5) {
                finish('5 ошибок подряд');
                process.exit(1);
            }
        }

        if (config.limit > 0 && sent >= config.limit) {
            finish('достигнут лимит');
            return;
        }

        if (!stopped) {
            timerId = setTimeout(tick, config.interval);
        }
    };

    await tick();
}

if (require.main === module) {
    runSimulator();
}

module.exports = {
    parseCliArgs,
    buildSimulatedPost
};
