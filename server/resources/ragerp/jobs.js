const XP_PER_TASK = 100;
const XP_PER_FIRST_LEVEL = 1000;
const MAX_EXPERIENCE = Number.MAX_SAFE_INTEGER;

const JOB_CATALOG = Object.freeze([
  Object.freeze({
    id: 'cash-collector',
    title: 'Инкассация Сбербанка',
    description: 'Перевозка денежных средств между отделениями и банкоматами.',
    available: false,
    ranks: Object.freeze([])
  }),
  Object.freeze({
    id: 'waste-collector',
    title: 'МосМусор',
    description: 'Сбор и вывоз отходов по городским маршрутам.',
    available: false,
    ranks: Object.freeze([])
  }),
  Object.freeze({
    id: 'courier',
    title: 'Курьеры',
    description: 'Доставляй заказы по городу пешком у точки передачи. Используй личный транспорт.',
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
    description: 'Пассажирские и городские перевозки.',
    available: false,
    ranks: Object.freeze([])
  }),
  Object.freeze({
    id: 'fuel-trucker',
    title: 'Дальнобойщики',
    description: 'Доставляй топливо от базы до заправок по заказам владельцев АЗС.',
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
    title: 'Рыбалка',
    description: 'Лови рыбу и сдавай улов.',
    available: false,
    ranks: Object.freeze([])
  }),
  Object.freeze({
    id: 'prospector',
    title: 'Кладоискатель',
    description: 'Ищи полезные находки в разных районах города.',
    available: false,
    ranks: Object.freeze([])
  }),
  Object.freeze({
    id: 'mushroom-picker',
    title: 'Грибник',
    description: 'Собирай грибы и сдавай их на городском рынке.',
    available: false,
    ranks: Object.freeze([])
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
