const STATIC_ID_PATTERN = /^\d{3}-\d{3}$/;
const WEATHER_TYPES = new Set([
  'CLEAR',
  'EXTRASUNNY',
  'CLOUDS',
  'OVERCAST',
  'RAIN',
  'CLEARING',
  'NEUTRAL',
  'THUNDER',
  'SMOG',
  'FOGGY',
  'XMAS',
  'SNOW',
  'SNOWLIGHT',
  'BLIZZARD',
  'HALLOWEEN',
  'RAIN_HALLOWEEN',
  'SNOW_HALLOWEEN'
]);

const COMMAND_HELP = Object.freeze([
  Object.freeze({ command: 'Следить за игроком', description: 'Выбери игрока в списке и включи режим наблюдения.', action: 'spectate' }),
  Object.freeze({ command: 'Телепорт к игроку', description: 'Переместить администратора к выбранному игроку.', action: 'teleport' }),
  Object.freeze({ command: 'Заморозить игрока', description: 'Переключить блокировку движения выбранного игрока.', action: 'freeze' }),
  Object.freeze({ command: 'Предупредить игрока', description: 'Отправить выбранному игроку предупреждение.', action: 'warn' }),
  Object.freeze({ command: 'Отключить игрока', description: 'Отключить выбранного игрока от сервера.', action: 'kick' }),
  Object.freeze({ command: 'Заблокировать игрока', description: 'Выдать блокировку выбранному игроку.', action: 'ban' }),
  Object.freeze({ command: 'Выдать наличные', description: 'Выдать выбранному игроку наличные.', action: 'give_money' }),
  Object.freeze({ command: 'Выдать предмет', description: 'Передать предмет выбранному игроку.', action: 'give_item' }),
  Object.freeze({ command: 'Информация об игроке', description: 'Показать сведения о выбранном игроке.', action: 'player_info' }),
  Object.freeze({ command: 'Управление тестовыми автомобилями', description: 'Открыть каталог и управление тестовыми автомобилями.', action: 'vehicles' }),
  Object.freeze({ command: '/admin', description: 'Открыть админ-панель.' }),
  Object.freeze({ command: '/veh <модель>', description: 'Создать временный тестовый автомобиль из каталога сервера.' }),
  Object.freeze({ command: '/bmwm5g90', description: 'Создать тестовый BMW M5 G90.' }),
  Object.freeze({ command: '/fly', description: 'Включить или выключить режим свободного полёта.' }),
  Object.freeze({ command: '/businessadmin create <цена> <название>', description: 'Создать бизнес в текущей точке.' }),
  Object.freeze({ command: '/factionadmin createorg <ID лидера> <название>', description: 'Создать организацию и назначить лидера.' }),
  Object.freeze({ command: '/factionadmin setrank <faction|org> <ID группы> <статик ID> <ранг>', description: 'Назначить игроку ранг во фракции или организации.' }),
  Object.freeze({ command: '/inventorygive <статик ID> <предмет> <количество>', description: 'Выдать предмет; доступно только ID из RAGERP_INVENTORY_ADMIN_IDS.' }),
  Object.freeze({ command: '/conviction <статик ID> <месяцев> <причина>', description: 'Добавить судебную запись; доступно только ID из RAGERP_JUSTICE_ADMIN_IDS.' }),
  Object.freeze({ command: '/coords', description: 'Показать координаты текущей точки в обычном мире.' })
]);

function isStaticId(value) {
  return typeof value === 'string' && STATIC_ID_PATTERN.test(value);
}

function formatPosition(position) {
  if (!position ||
      !['x', 'y', 'z'].every((axis) => Number.isFinite(position[axis]))) {
    return null;
  }
  return `X=${position.x.toFixed(2)}, Y=${position.y.toFixed(2)}, Z=${position.z.toFixed(2)}`;
}

function parseBoundedInteger(value, minimum, maximum) {
  const text = String(value == null ? '' : value);
  if (!/^\d+$/.test(text)) return null;
  const number = Number(text);
  return Number.isSafeInteger(number) && number >= minimum && number <= maximum
    ? number
    : null;
}

function parseWeather(value) {
  if (typeof value !== 'string') return null;
  const weather = value.trim().toUpperCase();
  return WEATHER_TYPES.has(weather) ? weather : null;
}

function parseWorldTime(hourValue, minuteValue) {
  const hour = parseBoundedInteger(hourValue, 0, 23);
  const minute = parseBoundedInteger(minuteValue, 0, 59);
  return hour === null || minute === null ? null : { hour, minute };
}

module.exports = {
  COMMAND_HELP,
  isStaticId,
  formatPosition,
  parseBoundedInteger,
  parseWeather,
  parseWorldTime
};
