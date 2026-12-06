const XP_PER_TASK = 100;
const XP_PER_FIRST_LEVEL = 1000;
const MAX_EXPERIENCE = Number.MAX_SAFE_INTEGER;

const JOB_CATALOG = Object.freeze([
  Object.freeze({
    id: 'cash-collector',
    title: 'Инкассация Сбербанка',
    description: 'Перевозка денежных средств между отделениями и банкоматами.',
    salary: 'Ориентир: 12–20 тыс. ₽/ч.',
    available: true,
    ranks: Object.freeze([
      Object.freeze({ level: 0, title: 'Инкассатор-стажёр' }),
      Object.freeze({ level: 5, title: 'Опытный инкассатор' }),
      Object.freeze({ level: 10, title: 'Старший инкассатор' }),
      Object.freeze({ level: 20, title: 'Инкассатор-мастер' })
    ])
  }),
  Object.freeze({
    id: 'waste-collector',
    title: 'МосМусор',
    description: 'Сбор и вывоз отходов по городским маршрутам.',
    salary: 'Ориентир: 14–22 тыс. ₽/ч.',
    available: true,
    ranks: Object.freeze([
      Object.freeze({ level: 0, title: 'Сотрудник службы' }),
      Object.freeze({ level: 5, title: 'Специалист по утилизации' }),
      Object.freeze({ level: 10, title: 'Эксперт по утилизации' }),
      Object.freeze({ level: 20, title: 'Мастер санитарной очистки' }),
      Object.freeze({ level: 30, title: 'Ветеран службы' }),
      Object.freeze({ level: 40, title: 'Ведущий специалист' })
    ])
  }),
  Object.freeze({
    id: 'courier',
    title: 'Курьеры',
    description: 'Доставляй заказы по городу пешком у точки передачи. Используй личный транспорт.',
    salary: '600 ₽ за доставку; не чаще одного раза в 2 минуты.',
    available: true,
    ranks: Object.freeze([
      Object.freeze({ level: 0, title: 'Курьер-стажёр' }),
      Object.freeze({ level: 5, title: 'Опытный курьер' }),
      Object.freeze({ level: 10, title: 'Старший курьер' }),
      Object.freeze({ level: 20, title: 'Курьер-мастер' })
    ])
  }),
  Object.freeze({
    id: 'driver',
    title: 'Водители',
    description: 'Выполняй городские маршруты на служебной технике, автобусе и грузовике.',
    salary: 'Ориентир: 15–24 тыс. ₽/ч.',
    available: true,
    ranks: Object.freeze([
      Object.freeze({ level: 0, title: 'Водитель уборочной машины' }),
      Object.freeze({ level: 5, title: 'Водитель пригородного автобуса' }),
      Object.freeze({ level: 10, title: 'Водитель грузовика' }),
      Object.freeze({ level: 15, title: 'Водитель автобуса' }),
      Object.freeze({ level: 25, title: 'Водитель электробуса' })
    ])
  }),
  Object.freeze({
    id: 'fuel-trucker',
    title: 'Дальнобойщики',
    description: 'Доставляй топливо от базы до заправок по заказам владельцев АЗС.',
    salary: '10 000 ₽ за доставленный заказ АЗС.',
    available: true,
    ranks: Object.freeze([
      Object.freeze({ level: 0, title: 'Дальнобойщик-стажёр' }),
      Object.freeze({ level: 5, title: 'Опытный дальнобойщик' }),
      Object.freeze({ level: 10, title: 'Старший дальнобойщик' }),
      Object.freeze({ level: 20, title: 'Дальнобойщик-мастер' })
    ])
  }),
  Object.freeze({
    id: 'fishing',
    title: 'Рыбак',
    description: 'Лови рыбу на оборудованных береговых точках, улучшай снасти и продавай улов.',
    salary: 'Ориентир: 8–18 тыс. ₽/ч.',
    available: true,
    ranks: Object.freeze([
      Object.freeze({ level: 0, title: 'Рыбак-любитель' }),
      Object.freeze({ level: 5, title: 'Опытный рыбак' }),
      Object.freeze({ level: 10, title: 'Рыбак-профессионал' }),
      Object.freeze({ level: 20, title: 'Мастер рыбалки' })
    ])
  }),
  Object.freeze({
    id: 'prospector',
    title: 'Кладоискатель',
    description: 'Ищи тайники с металлоискателем, используй лопату и сдавай находки.',
    salary: 'Ориентир: 10–20 тыс. ₽/ч.',
    available: true,
    ranks: Object.freeze([
      Object.freeze({ level: 0, title: 'Начинающий кладоискатель' }),
      Object.freeze({ level: 5, title: 'Искатель' }),
      Object.freeze({ level: 10, title: 'Опытный кладоискатель' }),
      Object.freeze({ level: 15, title: 'Профессионал' }),
      Object.freeze({ level: 20, title: 'Мастер поиска' })
    ])
  }),
  Object.freeze({
    id: 'mushroom-picker',
    title: 'Грибник',
    description: 'Собирай грибы в лесных зонах, улучшай нож и сдавай урожай.',
    salary: 'Ориентир: 5–15 тыс. ₽/ч.',
    available: true,
    ranks: Object.freeze([
      Object.freeze({ level: 0, title: 'Начинающий грибник' }),
      Object.freeze({ level: 5, title: 'Любитель тихой охоты' }),
      Object.freeze({ level: 10, title: 'Опытный грибник' }),
      Object.freeze({ level: 15, title: 'Знаток леса' }),
      Object.freeze({ level: 20, title: 'Профессионал' }),
      Object.freeze({ level: 25, title: 'Мастер грибного дела' }),
      Object.freeze({ level: 30, title: 'Лесной эксперт' })
    ])
  }),
  Object.freeze({
    id: 'sweeper',
    title: 'Дорожная служба',
    description: 'Пройди маршрут уборочной машины и очисти городские участки.',
    salary: 'Ориентир: 14–18 тыс. ₽/ч.',
    available: true,
    ranks: Object.freeze([
      Object.freeze({ level: 0, title: 'Водитель поливомойки' }),
      Object.freeze({ level: 5, title: 'Старший водитель' }),
      Object.freeze({ level: 10, title: 'Оператор вакуумной машины' }),
      Object.freeze({ level: 15, title: 'Оператор тяжёлой машины' })
    ])
  }),
  Object.freeze({
    id: 'mechanic',
    title: 'Механик и эвакуаторщик',
    description: 'Выполняй технические и эвакуационные выезды по адресам города.',
    salary: '700 ₽ за ремонтный вызов; 1 200 ₽ за доставленный эвакуатором автомобиль.',
    available: true,
    ranks: Object.freeze([
      Object.freeze({ level: 0, title: 'Механик' }),
      Object.freeze({ level: 5, title: 'Эвакуаторщик' }),
      Object.freeze({ level: 15, title: 'Мастер службы' })
    ])
  }),
  Object.freeze({
    id: 'diver',
    title: 'Дайвер',
    description: 'Ищи затонувшие тайники и сдавай найденное снаряжение и ценности.',
    salary: 'Около 1 500 ₽ за тайник; целевой доход 13–18 тыс. ₽/ч.',
    available: true,
    ranks: Object.freeze([
      Object.freeze({ level: 0, title: 'Интродайвер' }),
      Object.freeze({ level: 5, title: 'Дайвер' }),
      Object.freeze({ level: 15, title: 'Ихтиандр' })
    ])
  }),
  Object.freeze({
    id: 'clown',
    title: 'Клоун',
    description: 'Выступай в городских точках и получай оплату за завершённое представление.',
    salary: '500 ₽ за выступление, с ограничением частоты.',
    available: true,
    ranks: Object.freeze([
      Object.freeze({ level: 0, title: 'Уличный артист' })
    ])
  }),
  Object.freeze({
    id: 'shawarma',
    title: 'Шаурмейстер',
    description: 'Закупай продукты, готовь порции и продавай их посетителям фургона.',
    salary: 'Около 200 ₽ чистой прибыли с проданной порции.',
    available: true,
    ranks: Object.freeze([
      Object.freeze({ level: 0, title: 'Шаурмейстер' })
    ])
  })
]);

const jobById = new Map(JOB_CATALOG.map((job) => [job.id, job]));

function parseExperienceMultiplier(value) {
  const normalized = value == null || value === '' ? '1' : String(value).trim();
  if (normalized !== '1' && normalized !== '2') {
    throw new RangeError('RAGERP_JOB_XP_MULTIPLIER must be 1 or 2.');
  }
  return Number(normalized);
}

function experienceAtLevel(level) {
  const currentLevel = Math.max(0, Math.trunc(Number(level) || 0));
  return XP_PER_FIRST_LEVEL * currentLevel * (currentLevel + 1) / 2;
}

function profileFor(jobId, experience) {
  const job = jobById.get(jobId);
  const totalExperience = Number.isSafeInteger(experience) && experience > 0
    ? Math.min(experience, MAX_EXPERIENCE)
    : 0;
  const estimatedLevel = Math.floor(
    (Math.sqrt(1 + 8 * totalExperience / XP_PER_FIRST_LEVEL) - 1) / 2
  );
  let level = Math.max(0, estimatedLevel);

  while (experienceAtLevel(level + 1) <= totalExperience) level += 1;
  while (experienceAtLevel(level) > totalExperience) level -= 1;

  const currentRank = job
    ? job.ranks.reduce((rank, entry) =>
      level >= entry.level ? entry.title : rank, null
    )
    : null;
  return {
    level,
    experience: totalExperience,
    experienceIntoLevel: totalExperience - experienceAtLevel(level),
    experienceForNextLevel: (level + 1) * XP_PER_FIRST_LEVEL,
    rank: currentRank,
    ranks: job ? job.ranks : []
  };
}

function progressFor(character, jobId) {
  if (!character || !jobById.has(jobId)) return profileFor(jobId, 0);
  const progress = character.jobProgress &&
    typeof character.jobProgress === 'object' &&
    !Array.isArray(character.jobProgress)
    ? character.jobProgress[jobId]
    : null;
  return profileFor(jobId, progress && progress.experience);
}

function snapshotProgress(character) {
  return character && character.jobProgress &&
    typeof character.jobProgress === 'object' &&
    !Array.isArray(character.jobProgress)
    ? Object.assign({}, character.jobProgress)
    : null;
}

function restoreProgress(character, snapshot) {
  if (!character) return;
  if (snapshot === null) {
    delete character.jobProgress;
  } else {
    character.jobProgress = snapshot;
  }
}

function awardExperience(character, jobId, multiplier) {
  if (!character || !jobById.has(jobId) ||
      !Number.isSafeInteger(multiplier) || (multiplier !== 1 && multiplier !== 2)) {
    return { error: 'invalid-job-experience' };
  }

  const current = progressFor(character, jobId);
  const gained = XP_PER_TASK * multiplier;
  if (current.experience > MAX_EXPERIENCE - gained) {
    return { error: 'experience-limit' };
  }
  if (!character.jobProgress || typeof character.jobProgress !== 'object' ||
      Array.isArray(character.jobProgress)) {
    character.jobProgress = {};
  }
  character.jobProgress[jobId] = { experience: current.experience + gained };
  return {
    gained,
    profile: profileFor(jobId, character.jobProgress[jobId].experience)
  };
}

function publicCatalog(character, multiplier) {
  return JOB_CATALOG.map((job) => ({
    id: job.id,
    title: job.title,
    description: job.description,
    salary: job.salary || '',
    available: job.available,
    ranks: job.ranks,
    profile: progressFor(character, job.id),
    xpPerTask: XP_PER_TASK,
    xpMultiplier: multiplier
  }));
}

module.exports = {
  JOB_CATALOG,
  XP_PER_TASK,
  awardExperience,
  parseExperienceMultiplier,
  profileFor,
  progressFor,
  publicCatalog,
  restoreProgress,
  snapshotProgress
};
