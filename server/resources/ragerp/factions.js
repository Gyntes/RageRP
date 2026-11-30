const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const FACTIONS = Object.freeze([
  Object.freeze({ id: 'civilian', name: 'Гражданский', aliases: ['Civilian'] }),
  Object.freeze({ id: 'police', name: 'УВД', aliases: ['Police', 'МВД', 'УВД'] }),
  Object.freeze({ id: 'gibdd', name: 'ГИБДД', aliases: [] }),
  Object.freeze({ id: 'fsb', name: 'ФСБ', aliases: [] }),
  Object.freeze({ id: 'rosgvardiya', name: 'Росгвардия (ФСВНГ)', aliases: ['Росгвардия', 'ФСВНГ', 'РГ'] }),
  Object.freeze({ id: 'fso', name: 'ФСО', aliases: ['ФСО РФ'] }),
  Object.freeze({ id: 'fsin', name: 'ФСИН', aliases: [] }),
  Object.freeze({ id: 'mchs', name: 'МЧС', aliases: [] }),
  Object.freeze({ id: 'prosecutor', name: 'Прокуратура', aliases: [] }),
  Object.freeze({ id: 'investigative_committee', name: 'Следственный комитет', aliases: ['СК'] }),
  Object.freeze({ id: 'medical', name: 'Минздрав', aliases: ['Medical'] }),
  Object.freeze({ id: 'government', name: 'Правительство', aliases: ['Government'] }),
  Object.freeze({ id: 'army', name: 'ВС РФ', aliases: ['Армия', 'ВС РФ'] }),
  Object.freeze({ id: 'mechanic', name: 'Механики', aliases: ['Mechanic'] })
]);

const RANKS = Object.freeze({
  member: 'Участник',
  senior: 'Старший состав',
  leader: 'Лидер'
});

const RANK_LEVELS = Object.freeze({ member: 0, senior: 1, leader: 2 });
const CRIME_RESTRICTED_FACTIONS = new Set([
  'police',
  'gibdd',
  'fsb',
  'rosgvardiya',
  'fso',
  'fsin',
  'mchs',
  'prosecutor',
  'investigative_committee',
  'medical',
  'government',
  'army',
  'mechanic'
]);
const INVITATION_TTL_MS = 24 * 60 * 60 * 1000;
const STATIC_ID_PATTERN = /^\d{3}-\d{3}$/;
const ARMY_DEFAULT_RANKS = Object.freeze([
  Object.freeze({ id: 'army_01', name: 'Рядовой', tier: 'member' }),
  Object.freeze({ id: 'army_02', name: 'Ефрейтор', tier: 'member' }),
  Object.freeze({ id: 'army_03', name: 'Младший сержант', tier: 'member' }),
  Object.freeze({ id: 'army_04', name: 'Сержант', tier: 'member' }),
  Object.freeze({ id: 'army_05', name: 'Старший сержант', tier: 'member' }),
  Object.freeze({ id: 'army_06', name: 'Старшина', tier: 'member' }),
  Object.freeze({ id: 'army_07', name: 'Прапорщик', tier: 'member' }),
  Object.freeze({ id: 'army_08', name: 'Старший прапорщик', tier: 'member' }),
  Object.freeze({ id: 'army_09', name: 'Младший лейтенант', tier: 'member' }),
  Object.freeze({ id: 'army_10', name: 'Лейтенант', tier: 'member' }),
  Object.freeze({ id: 'army_11', name: 'Старший лейтенант', tier: 'member' }),
  Object.freeze({ id: 'army_12', name: 'Капитан', tier: 'member' }),
  Object.freeze({ id: 'army_13', name: 'Майор', tier: 'senior' }),
  Object.freeze({ id: 'army_14', name: 'Подполковник', tier: 'senior' }),
  Object.freeze({ id: 'army_15', name: 'Полковник', tier: 'senior' }),
  Object.freeze({ id: 'army_16', name: 'Генерал-майор', tier: 'senior' }),
  Object.freeze({ id: 'army_17', name: 'Генерал-лейтенант', tier: 'senior' }),
  Object.freeze({ id: 'army_18', name: 'Генерал-полковник', tier: 'senior' }),
  Object.freeze({ id: 'army_19', name: 'Генерал армии', tier: 'leader' })
]);
const POLICE_RANK_NAMES = Object.freeze([
  'Рядовой полиции',
  'Младший сержант полиции',
  'Сержант полиции',
  'Старший сержант полиции',
  'Старшина полиции',
  'Прапорщик полиции',
  'Старший прапорщик полиции',
  'Младший лейтенант полиции',
  'Лейтенант полиции',
  'Старший лейтенант полиции',
  'Капитан полиции',
  'Майор полиции',
  'Подполковник полиции',
  'Полковник полиции',
  'Генерал-майор полиции',
  'Генерал-лейтенант полиции',
  'Генерал-полковник полиции',
  'Генерал полиции Российской Федерации'
]);
const SERVICE_RANK_NAMES = Object.freeze([
  'Рядовой внутренней службы',
  'Младший сержант внутренней службы',
  'Сержант внутренней службы',
  'Старший сержант внутренней службы',
  'Старшина внутренней службы',
  'Прапорщик внутренней службы',
  'Старший прапорщик внутренней службы',
  'Младший лейтенант внутренней службы',
  'Лейтенант внутренней службы',
  'Старший лейтенант внутренней службы',
  'Капитан внутренней службы',
  'Майор внутренней службы',
  'Подполковник внутренней службы',
  'Полковник внутренней службы',
  'Генерал-майор внутренней службы',
  'Генерал-лейтенант внутренней службы',
  'Генерал-полковник внутренней службы'
]);
const PROSECUTOR_RANK_NAMES = Object.freeze([
  'Младший юрист',
  'Юрист 3 класса',
  'Юрист 2 класса',
  'Юрист 1 класса',
  'Младший советник юстиции',
  'Советник юстиции',
  'Старший советник юстиции',
  'Государственный советник юстиции 3 класса',
  'Государственный советник юстиции 2 класса',
  'Государственный советник юстиции 1 класса',
  'Государственный советник юстиции'
]);
const INVESTIGATIVE_COMMITTEE_RANK_NAMES = Object.freeze([
  'Младший лейтенант юстиции',
  'Лейтенант юстиции',
  'Старший лейтенант юстиции',
  'Капитан юстиции',
  'Майор юстиции',
  'Подполковник юстиции',
  'Полковник юстиции',
  'Генерал-майор юстиции',
  'Генерал-лейтенант юстиции',
  'Генерал-полковник юстиции',
  'Генерал юстиции Российской Федерации'
]);
const FSO_RANK_NAMES = Object.freeze([
  'Сотрудник ФСО',
  'Младший офицер ФСО',
  'Офицер ФСО',
  'Старший офицер ФСО',
  'Капитан ФСО',
  'Майор ФСО',
  'Подполковник ФСО',
  'Полковник ФСО',
  'Директор ФСО'
]);
const GOVERNMENT_RANK_NAMES = Object.freeze([
  'Сотрудник Правительства',
  'Специалист Правительства',
  'Министр',
  'Заместитель министра',
  'Заместитель губернатора',
  'Руководитель департамента',
  'Губернатор'
]);
const FSB_RANK_NAMES = Object.freeze([
  'Стажёр ФСБ',
  'Младший сотрудник ФСБ',
  'Сотрудник ФСБ',
  'Старший сотрудник ФСБ',
  'Оперуполномоченный ФСБ',
  'Старший оперуполномоченный ФСБ',
  'Следователь ФСБ',
  'Старший следователь ФСБ',
  'Начальник отделения ФСБ',
  'Заместитель начальника отдела ФСБ',
  'Начальник отдела ФСБ',
  'Заместитель начальника управления ФСБ',
  'Начальник управления ФСБ',
  'Полковник ФСБ',
  'Генерал-майор ФСБ',
  'Генерал-лейтенант ФСБ',
  'Заместитель директора ФСБ',
  'Директор ФСБ'
]);
const ROSGVARDIYA_RANK_NAMES = Object.freeze([
  'Рядовой',
  'Младший сержант',
  'Сержант',
  'Старший сержант',
  'Старшина',
  'Прапорщик',
  'Старший прапорщик',
  'Младший лейтенант',
  'Лейтенант',
  'Старший лейтенант',
  'Капитан',
  'Майор',
  'Подполковник',
  'Полковник',
  'Генерал-майор',
  'Генерал-лейтенант',
  'Генерал-полковник',
  'Генерал армии'
]);
const FACTION_RANK_SET_IDS = Object.freeze([
  'army',
  'fso',
  'government',
  'police',
  'gibdd',
  'fsb',
  'rosgvardiya',
  'fsin',
  'mchs',
  'prosecutor',
  'investigative_committee'
]);

function rankSetFromNames(factionId, names, inviteStartIndex, leaderIndex) {
  return names.map((name, index) => ({
    id: `${factionId}_${String(index + 1).padStart(2, '0')}`,
    name,
    tier: index < inviteStartIndex
      ? 'member'
      : index === leaderIndex
        ? 'leader'
        : 'senior',
    order: index
  }));
}

function factionById(value) {
  const normalized = String(value || '').trim().toLowerCase();
  return FACTIONS.find((faction) =>
    faction.id === normalized ||
    faction.name.toLowerCase() === normalized ||
    faction.aliases.some((alias) => alias.toLowerCase() === normalized)
  ) || null;
}

function characterFactionId(character) {
  const faction = factionById(character && character.faction);
  return faction ? faction.id : null;
}

function validRank(rank) {
  return Object.prototype.hasOwnProperty.call(RANK_LEVELS, rank);
}

function validRankTier(tier) {
  return validRank(tier);
}

function validRankName(value) {
  const name = String(value || '').trim().replace(/\s+/g, ' ');
  return name.length >= 2 && name.length <= 48 &&
    !/[\u0000-\u001f<>]/.test(name)
    ? name
    : null;
}

function defaultRankSets() {
  return {
    army: ARMY_DEFAULT_RANKS.map((rank, order) => ({
      id: rank.id,
      name: rank.name,
      tier: rank.tier,
      order
    })),
    police: rankSetFromNames('police', POLICE_RANK_NAMES, 11, 17),
    gibdd: rankSetFromNames('gibdd', POLICE_RANK_NAMES, 11, 17),
    fsb: rankSetFromNames('fsb', FSB_RANK_NAMES, 16, 17),
    rosgvardiya: rankSetFromNames('rosgvardiya', ROSGVARDIYA_RANK_NAMES, 11, 17),
    fsin: rankSetFromNames('fsin', SERVICE_RANK_NAMES, 11, 16),
    mchs: rankSetFromNames('mchs', SERVICE_RANK_NAMES, 11, 16),
    prosecutor: rankSetFromNames('prosecutor', PROSECUTOR_RANK_NAMES, 5, 10),
    investigative_committee: rankSetFromNames(
      'investigative_committee',
      INVESTIGATIVE_COMMITTEE_RANK_NAMES,
      4,
      10
    ),
    fso: rankSetFromNames('fso', FSO_RANK_NAMES, 5, 8),
    government: rankSetFromNames('government', GOVERNMENT_RANK_NAMES, 5, 6)
  };
}

function cloneRankSets(rankSets) {
  return Object.keys(rankSets).reduce((copy, factionId) => {
    copy[factionId] = rankSets[factionId].map((rank) => ({ ...rank }));
    return copy;
  }, {});
}

function validRankSets(rankSets) {
  if (!rankSets || typeof rankSets !== 'object') return false;
  return FACTION_RANK_SET_IDS.every((factionId) => {
    const ranks = rankSets[factionId];
    if (!Array.isArray(ranks) || ranks.length === 0 ||
        !ranks.some((rank) => rank && rank.tier === 'leader') ||
        !ranks.some((rank) => rank && rank.tier === 'member')) return false;
    const ids = new Set();
    const names = new Set();
    const orders = new Set();
    return ranks.every((rank) => {
      if (!rank || !/^[a-z0-9_-]{1,40}$/.test(rank.id) ||
          validRankName(rank.name) !== rank.name || !validRankTier(rank.tier) ||
          !Number.isInteger(rank.order) || rank.order < 0 ||
          ids.has(rank.id) || names.has(rank.name.toLocaleLowerCase('ru-RU')) ||
          orders.has(rank.order)) return false;
      ids.add(rank.id);
      names.add(rank.name.toLocaleLowerCase('ru-RU'));
      orders.add(rank.order);
      return true;
    }) && orders.size === ranks.length;
  });
}

function cloneState(state) {
  return {
    version: 9,
    organizations: state.organizations.slice(),
    invitations: state.invitations.slice(),
    rankSets: cloneRankSets(state.rankSets)
  };
}

class FactionManager {
  constructor(options) {
    if (!options || typeof options.filePath !== 'string' ||
        !options.accounts || typeof options.accounts !== 'object' ||
        typeof options.saveAccounts !== 'function') {
      throw new TypeError('FactionManager requires a file path, accounts, and saveAccounts.');
    }

    this.filePath = options.filePath;
    this.accounts = options.accounts;
    this.saveAccounts = options.saveAccounts;
    this.now = typeof options.now === 'function' ? options.now : Date.now;
    this.state = this.loadState();
  }

  loadState() {
    try {
      const state = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      if (!state || ![1, 2, 3, 4, 5, 6, 7, 8, 9].includes(state.version) ||
          !Array.isArray(state.organizations) ||
          !Array.isArray(state.invitations) ||
          !state.organizations.every((organization) =>
            organization && /^org-[a-f0-9]{8}$/i.test(organization.id) &&
            typeof organization.name === 'string' &&
            organization.name.length >= 3 && organization.name.length <= 32 &&
            Number.isFinite(organization.createdAt) &&
            STATIC_ID_PATTERN.test(String(organization.createdByStaticId || ''))
          ) ||
          !state.invitations.every((invitation) =>
            invitation && /^[a-f0-9]{24}$/i.test(invitation.id) &&
            (invitation.scope === 'faction' || invitation.scope === 'organization') &&
            typeof invitation.entityId === 'string' &&
            STATIC_ID_PATTERN.test(String(invitation.targetStaticId || '')) &&
            STATIC_ID_PATTERN.test(String(invitation.inviterStaticId || '')) &&
            Number.isFinite(invitation.createdAt) &&
            Number.isFinite(invitation.expiresAt)
          )) {
        throw new Error('Faction storage has an invalid format.');
      }

      const defaults = defaultRankSets();
      let rankSets;
      if (state.version === 1) {
        rankSets = defaults;
      } else if (state.version === 2) {
        rankSets = { ...defaults, army: state.rankSets && state.rankSets.army };
      } else if (state.version === 3) {
        rankSets = {
          ...defaults,
          army: state.rankSets && state.rankSets.army,
          police: state.rankSets && state.rankSets.police,
          gibdd: state.rankSets && state.rankSets.gibdd
        };
      } else if (state.version === 4) {
        rankSets = {
          ...defaults,
          army: state.rankSets && state.rankSets.army,
          police: state.rankSets && state.rankSets.police,
          gibdd: state.rankSets && state.rankSets.gibdd,
          fsin: state.rankSets && state.rankSets.fsin,
          mchs: state.rankSets && state.rankSets.mchs
        };
      } else if (state.version === 5) {
        rankSets = {
          ...defaults,
          army: state.rankSets && state.rankSets.army,
          police: state.rankSets && state.rankSets.police,
          gibdd: state.rankSets && state.rankSets.gibdd,
          fsin: state.rankSets && state.rankSets.fsin,
          mchs: state.rankSets && state.rankSets.mchs,
          prosecutor: state.rankSets && state.rankSets.prosecutor
        };
      } else if (state.version === 6 || state.version === 7) {
        rankSets = { ...defaults, ...(state.rankSets || {}) };
      } else if (state.version === 8) {
        rankSets = { ...defaults, ...(state.rankSets || {}) };
      } else {
        rankSets = state.rankSets;
      }
      if (!validRankSets(rankSets)) {
        throw new Error('Faction rank storage has an invalid format.');
      }

      const loadedState = {
        version: 9,
        organizations: state.organizations,
        invitations: state.invitations,
        rankSets
      };
      if (state.version < 9) {
        const temporaryFile = `${this.filePath}.tmp`;
        fs.writeFileSync(temporaryFile, JSON.stringify(loadedState, null, 2), 'utf8');
        fs.renameSync(temporaryFile, this.filePath);
      }
      return loadedState;
    } catch (error) {
      if (error.code === 'ENOENT') {
        return {
          version: 9,
          organizations: [],
          invitations: [],
          rankSets: defaultRankSets()
        };
      }

      throw error;
    }
  }

  saveState(state) {
    const temporaryFile = `${this.filePath}.tmp`;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(temporaryFile, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(temporaryFile, this.filePath);
    this.state = state;
  }

  accountByStaticId(staticId) {
    const account = Object.values(this.accounts).find((candidate) =>
      candidate && candidate.staticId === staticId
    );
    return account ? { account, character: account.character || null } : null;
  }

  organizationById(organizationId) {
    return this.state.organizations.find((organization) =>
      organization.id === organizationId
    ) || null;
  }

  membership(character, scope) {
    if (!character) return null;
    if (scope === 'faction') {
      const faction = factionById(character.faction);
      return faction ? { id: faction.id, name: faction.name } : null;
    }
    if (scope === 'organization') {
      return this.organizationById(character.organizationId);
    }
    return null;
  }

  rankOptions(scope, entityId) {
    if (scope === 'faction' && this.state.rankSets[entityId]) {
      return this.state.rankSets[entityId]
        .slice()
        .sort((left, right) => left.order - right.order)
        .map((rank) => ({ ...rank }));
    }

    return Object.keys(RANKS).map((id) => ({
      id,
      name: RANKS[id],
      tier: id,
      order: RANK_LEVELS[id]
    }));
  }

  rankOption(scope, entityId, rankId) {
    const options = this.rankOptions(scope, entityId);
    return options.find((rank) => rank.id === rankId) ||
      (scope === 'faction' && validRank(rankId)
        ? options.find((rank) => rank.tier === rankId) || null
        : null);
  }

  rankFor(character, scope) {
    if (!character) return null;
    const membership = this.membership(character, scope);
    if (!membership) return null;
    const rankId = scope === 'faction'
      ? character.factionRank
      : character.organizationRank;
    const options = this.rankOptions(scope, membership.id);
    return this.rankOption(scope, membership.id, rankId) ||
      options.find((rank) => rank.tier === 'member') ||
      options[0];
  }

  defaultRank(scope, entityId) {
    const options = this.rankOptions(scope, entityId);
    if (scope !== 'faction' || !this.state.rankSets[entityId]) return 'member';
    const defaultRank = options.find((rank) => rank.tier === 'member');
    return (defaultRank || options[0]).id;
  }

  rankCanInvite(character, scope) {
    const rank = this.rankFor(character, scope);
    return Boolean(rank && (rank.tier === 'senior' || rank.tier === 'leader'));
  }

  rankCanManage(character, scope) {
    const rank = this.rankFor(character, scope);
    return Boolean(rank && rank.tier === 'leader');
  }

  organizationAllowedForFaction(factionId) {
    return !CRIME_RESTRICTED_FACTIONS.has(factionId);
  }

  memberSnapshot(scope, entityId) {
    const members = [];
    Object.values(this.accounts).forEach((account) => {
      if (!account || !account.character ||
          !STATIC_ID_PATTERN.test(String(account.staticId || ''))) return;
      const membership = this.membership(account.character, scope);
      if (!membership || membership.id !== entityId) return;
      const rank = this.rankFor(account.character, scope);

      members.push({
        staticId: account.staticId,
        name: `${account.character.firstName || ''} ${account.character.lastName || ''}`.trim() ||
          'Без имени',
        rank: rank.id,
        rankName: rank.name,
        rankTier: rank.tier,
        rankOrder: rank.order
      });
    });

    return members.sort((left, right) =>
      (RANK_LEVELS[right.rankTier] - RANK_LEVELS[left.rankTier]) ||
      (right.rankOrder - left.rankOrder) ||
      left.name.localeCompare(right.name, 'ru')
    );
  }

  snapshot(staticId) {
    const entry = this.accountByStaticId(staticId);
    if (!entry || !entry.character) return null;

    const character = entry.character;
    const faction = this.membership(character, 'faction');
    const organization = this.membership(character, 'organization');
    const factionRank = faction ? this.rankFor(character, 'faction') : null;
    const organizationRank = organization ? this.rankFor(character, 'organization') : null;
    const inviterName = (inviterStaticId) => {
      const inviter = this.accountByStaticId(inviterStaticId);
      if (!inviter || !inviter.character) return inviterStaticId;
      return `${inviter.character.firstName || ''} ${inviter.character.lastName || ''}`.trim() ||
        inviterStaticId;
    };

    return {
      staticId,
      name: `${character.firstName || ''} ${character.lastName || ''}`.trim() || 'Без имени',
      faction: faction
        ? {
            id: faction.id,
            name: faction.name,
            rank: factionRank.id,
            rankName: factionRank.name,
            rankTier: factionRank.tier,
            rankOptions: this.rankOptions('faction', faction.id),
            members: this.memberSnapshot('faction', faction.id)
          }
        : null,
      organization: organization
        ? {
            id: organization.id,
            name: organization.name,
            rank: organizationRank.id,
            rankName: organizationRank.name,
            rankTier: organizationRank.tier,
            rankOptions: this.rankOptions('organization', organization.id),
            members: this.memberSnapshot('organization', organization.id)
          }
        : null,
      incomingInvitations: this.state.invitations
        .filter((invitation) =>
          invitation.targetStaticId === staticId &&
          invitation.expiresAt > this.now()
        )
        .map((invitation) => {
          const entity = invitation.scope === 'faction'
            ? factionById(invitation.entityId)
            : this.organizationById(invitation.entityId);
          return {
            id: invitation.id,
            scope: invitation.scope,
            entityId: invitation.entityId,
            entityName: entity ? entity.name : 'Неизвестная организация',
            inviterStaticId: invitation.inviterStaticId,
            inviterName: inviterName(invitation.inviterStaticId),
            expiresAt: invitation.expiresAt
          };
        }),
      availableFactions: FACTIONS.map((entry) => ({
        id: entry.id,
        name: entry.name
      })),
      availableOrganizations: this.state.organizations.map((organization) => ({
        id: organization.id,
        name: organization.name
      })),
      rankSetOptions: FACTION_RANK_SET_IDS.reduce((rankSets, factionId) => {
        rankSets[factionId] = this.rankOptions('faction', factionId);
        return rankSets;
      }, {}),
      rankNames: RANKS,
      canInviteFaction: Boolean(faction && this.rankCanInvite(character, 'faction')),
      canInviteOrganization: Boolean(
        organization && this.rankCanInvite(character, 'organization')
      ),
      canManageFaction: Boolean(faction && this.rankCanManage(character, 'faction')),
      canManageOrganization: Boolean(
        organization && this.rankCanManage(character, 'organization')
      )
    };
  }

  createOrganization(nameValue, leaderStaticId, createdByStaticId) {
    const name = String(nameValue || '').trim().replace(/\s+/g, ' ');
    if (name.length < 3 || name.length > 32 ||
        /[\u0000-\u001f<>]/.test(name)) {
      return { ok: false, error: 'Название организации должно содержать 3–32 допустимых символа.' };
    }
    if (this.state.organizations.some((organization) =>
      organization.name.toLocaleLowerCase('ru-RU') === name.toLocaleLowerCase('ru-RU')
    )) {
      return { ok: false, error: 'Организация с таким названием уже существует.' };
    }
    if (!STATIC_ID_PATTERN.test(String(leaderStaticId || ''))) {
      return { ok: false, error: 'Укажи корректный статик ID лидера.' };
    }

    const leader = this.accountByStaticId(leaderStaticId);
    if (!leader || !leader.character) {
      return { ok: false, error: 'Для лидера нужен существующий персонаж.' };
    }
    if (leader.character.organizationId) {
      return { ok: false, error: 'Лидер уже состоит в криминальной организации.' };
    }
    if (!this.organizationAllowedForFaction(characterFactionId(leader.character))) {
      return { ok: false, error: 'Госфракция несовместима с криминальной организацией.' };
    }

    let id;
    do {
      id = `org-${crypto.randomBytes(4).toString('hex')}`;
    } while (this.organizationById(id));
    const organization = {
      id,
      name,
      createdAt: this.now(),
      createdByStaticId
    };
    const previousOrganizationId = leader.character.organizationId;
    const previousOrganizationRank = leader.character.organizationRank;
    leader.character.organizationId = id;
    leader.character.organizationRank = 'leader';

    try {
      this.saveAccounts();
      this.saveState({
        ...cloneState(this.state),
        organizations: [...this.state.organizations, organization]
      });
    } catch (error) {
      leader.character.organizationId = previousOrganizationId;
      leader.character.organizationRank = previousOrganizationRank;
      try {
        this.saveAccounts();
      } catch (rollbackError) {
        throw new Error(
          `Could not create organization or roll back leader membership: ${rollbackError.message}`
        );
      }
      throw error;
    }

    return { ok: true, organization };
  }

  assignRank(scope, entityId, targetStaticId, rankId) {
    const target = this.accountByStaticId(targetStaticId);
    if (!target || !target.character) {
      return { ok: false, error: 'Персонаж с таким статик ID не найден.' };
    }

    if (scope === 'faction') {
      const faction = factionById(entityId);
      if (!faction) return { ok: false, error: 'Неизвестная фракция.' };
      const rank = this.rankOption(scope, faction.id, rankId);
      if (!rank) return { ok: false, error: 'Неизвестное звание для этой фракции.' };
      const currentFactionId = characterFactionId(target.character);
      if (currentFactionId && currentFactionId !== 'civilian' &&
          currentFactionId !== faction.id) {
        return { ok: false, error: 'Сначала персонаж должен выйти из текущей фракции.' };
      }
      if (target.character.organizationId &&
          !this.organizationAllowedForFaction(faction.id)) {
        return { ok: false, error: 'Нельзя назначить госфракцию участнику криминальной организации.' };
      }

      this.updateCharacter(target.character, {
        faction: faction.name,
        factionRank: rank.id
      });
      return {
        ok: true,
        target: targetStaticId,
        entityName: faction.name,
        rank: rank.id,
        rankName: rank.name
      };
    }

    if (scope === 'organization') {
      const organization = this.organizationById(entityId);
      if (!organization) return { ok: false, error: 'Организация не найдена.' };
      const rank = this.rankOption(scope, organization.id, rankId);
      if (!rank) return { ok: false, error: 'Неизвестный ранг.' };
      if (target.character.organizationId &&
          target.character.organizationId !== organization.id) {
        return { ok: false, error: 'Сначала персонаж должен выйти из текущей организации.' };
      }
      if (!this.organizationAllowedForFaction(characterFactionId(target.character))) {
        return { ok: false, error: 'Госфракция несовместима с криминальной организацией.' };
      }

      this.updateCharacter(target.character, {
        organizationId: organization.id,
        organizationRank: rank.id
      });
      return {
        ok: true,
        target: targetStaticId,
        entityName: organization.name,
        rank: rank.id,
        rankName: rank.name
      };
    }

    return { ok: false, error: 'Укажи тип: faction или organization.' };
  }

  updateCharacter(character, changes) {
    const previous = {};
    Object.keys(changes).forEach((key) => {
      previous[key] = character[key];
      character[key] = changes[key];
    });

    try {
      this.saveAccounts();
    } catch (error) {
      Object.keys(previous).forEach((key) => {
        if (previous[key] === undefined) delete character[key];
        else character[key] = previous[key];
      });
      throw error;
    }
  }

  invite(scope, entityId, inviterStaticId, targetStaticId) {
    if (!STATIC_ID_PATTERN.test(String(targetStaticId || ''))) {
      return { ok: false, error: 'Укажи корректный статик ID игрока.' };
    }
    const inviter = this.accountByStaticId(inviterStaticId);
    const target = this.accountByStaticId(targetStaticId);
    if (!inviter || !inviter.character) {
      return { ok: false, error: 'Персонаж приглашающего не найден.' };
    }
    if (inviterStaticId === targetStaticId) {
      return { ok: false, error: 'Нельзя пригласить самого себя.' };
    }
    if (!target || !target.character) {
      return { ok: false, error: 'Персонаж с таким статик ID не найден.' };
    }

    const entity = scope === 'faction'
      ? factionById(entityId)
      : scope === 'organization'
        ? this.organizationById(entityId)
        : null;
    if (!entity) return { ok: false, error: 'Фракция или организация не найдена.' };
    const inviterMembership = this.membership(inviter.character, scope);
    if (!inviterMembership || inviterMembership.id !== entity.id ||
        !this.rankCanInvite(inviter.character, scope)) {
      return { ok: false, error: 'Приглашать может только старший состав фракции или организации.' };
    }

    const targetMembership = this.membership(target.character, scope);
    const replaceableCivilianFaction = scope === 'faction' &&
      targetMembership && targetMembership.id === 'civilian' &&
      entity.id !== 'civilian';
    if (targetMembership && !replaceableCivilianFaction) {
      return { ok: false, error: 'Персонаж уже состоит в этой фракции или организации.' };
    }
    if (scope === 'faction') {
      const targetFactionId = characterFactionId(target.character);
      if (targetFactionId && targetFactionId !== 'civilian') {
        return { ok: false, error: 'Игрок уже состоит в другой фракции.' };
      }
      if (target.character.organizationId &&
          !this.organizationAllowedForFaction(entity.id)) {
        return { ok: false, error: 'Нельзя пригласить участника криминальной организации в госфракцию.' };
      }
    } else {
      if (target.character.organizationId) {
        return { ok: false, error: 'Игрок уже состоит в криминальной организации.' };
      }
      if (!this.organizationAllowedForFaction(characterFactionId(target.character))) {
        return { ok: false, error: 'Госфракция несовместима с криминальной организацией.' };
      }
    }

    const existing = this.state.invitations.find((invitation) =>
      invitation.scope === scope &&
      invitation.entityId === entity.id &&
      invitation.targetStaticId === targetStaticId &&
      invitation.expiresAt > this.now()
    );
    if (existing) return { ok: false, error: 'У игрока уже есть действующее приглашение.' };

    let invitationId;
    do {
      invitationId = crypto.randomBytes(12).toString('hex');
    } while (this.state.invitations.some((entry) => entry.id === invitationId));
    const invitation = {
      id: invitationId,
      scope,
      entityId: entity.id,
      targetStaticId,
      inviterStaticId,
      createdAt: this.now(),
      expiresAt: this.now() + INVITATION_TTL_MS
    };
    this.saveState({
      ...cloneState(this.state),
      invitations: [...this.state.invitations, invitation]
    });
    return { ok: true, invitation, entityName: entity.name };
  }

  accept(invitationId, targetStaticId) {
    const invitation = this.state.invitations.find((entry) => entry.id === invitationId);
    if (!invitation || invitation.targetStaticId !== targetStaticId) {
      return { ok: false, error: 'Приглашение не найдено или принадлежит другому игроку.' };
    }
    if (invitation.expiresAt <= this.now()) {
      this.saveState({
        ...cloneState(this.state),
        invitations: this.state.invitations.filter((entry) => entry.id !== invitation.id)
      });
      return { ok: false, error: 'Срок приглашения истёк.' };
    }

    const target = this.accountByStaticId(targetStaticId);
    if (!target || !target.character) {
      return { ok: false, error: 'Персонаж не найден.' };
    }

    const entity = invitation.scope === 'faction'
      ? factionById(invitation.entityId)
      : this.organizationById(invitation.entityId);
    if (!entity) return { ok: false, error: 'Фракция или организация больше не существует.' };

    if (invitation.scope === 'faction') {
      const currentFactionId = characterFactionId(target.character);
      if (currentFactionId && currentFactionId !== 'civilian') {
        return { ok: false, error: 'Сначала выйди из текущей фракции.' };
      }
      if (target.character.organizationId &&
          !this.organizationAllowedForFaction(entity.id)) {
        return { ok: false, error: 'Нельзя вступить в госфракцию из криминальной организации.' };
      }
      const previousFaction = target.character.faction;
      const previousRank = target.character.factionRank;
      this.updateCharacter(target.character, {
        faction: entity.name,
        factionRank: this.defaultRank('faction', entity.id)
      });
      try {
        this.saveState({
          ...cloneState(this.state),
          invitations: this.state.invitations.filter((entry) => entry.id !== invitation.id)
        });
      } catch (error) {
        try {
          this.updateCharacter(target.character, {
            faction: previousFaction,
            factionRank: previousRank
          });
        } catch (rollbackError) {
          throw new Error(
            `Could not finish faction acceptance or restore the account: ${rollbackError.message}`
          );
        }
        throw error;
      }
    } else {
      if (target.character.organizationId) {
        return { ok: false, error: 'Сначала выйди из текущей криминальной организации.' };
      }
      if (!this.organizationAllowedForFaction(characterFactionId(target.character))) {
        return { ok: false, error: 'Госфракция несовместима с криминальной организацией.' };
      }
      const previousOrganizationId = target.character.organizationId;
      const previousRank = target.character.organizationRank;
      this.updateCharacter(target.character, {
        organizationId: entity.id,
        organizationRank: 'member'
      });
      try {
        this.saveState({
          ...cloneState(this.state),
          invitations: this.state.invitations.filter((entry) => entry.id !== invitation.id)
        });
      } catch (error) {
        try {
          this.updateCharacter(target.character, {
            organizationId: previousOrganizationId,
            organizationRank: previousRank
          });
        } catch (rollbackError) {
          throw new Error(
            `Could not finish organization acceptance or restore the account: ${rollbackError.message}`
          );
        }
        throw error;
      }
    }
    return {
      ok: true,
      entityName: entity.name,
      scope: invitation.scope,
      rankName: invitation.scope === 'faction'
        ? this.rankOption('faction', entity.id, this.defaultRank('faction', entity.id)).name
        : RANKS.member
    };
  }

  decline(invitationId, targetStaticId) {
    const invitation = this.state.invitations.find((entry) => entry.id === invitationId);
    if (!invitation || invitation.targetStaticId !== targetStaticId) {
      return { ok: false, error: 'Приглашение не найдено или принадлежит другому игроку.' };
    }
    this.saveState({
      ...cloneState(this.state),
      invitations: this.state.invitations.filter((entry) => entry.id !== invitation.id)
    });
    return { ok: true };
  }

  leave(scope, staticId) {
    const entry = this.accountByStaticId(staticId);
    if (!entry || !entry.character) return { ok: false, error: 'Персонаж не найден.' };
    const membership = this.membership(entry.character, scope);
    if (!membership) return { ok: false, error: 'Ты не состоишь в этой фракции или организации.' };

    if (scope === 'faction') {
      this.updateCharacter(entry.character, {
        faction: null,
        factionRank: null
      });
    } else if (scope === 'organization') {
      this.updateCharacter(entry.character, {
        organizationId: null,
        organizationRank: null
      });
    } else {
      return { ok: false, error: 'Укажи тип: faction или organization.' };
    }
    return { ok: true, entityName: membership.name };
  }

  setMemberRank(scope, entityId, actorStaticId, targetStaticId, rankId) {
    const actor = this.accountByStaticId(actorStaticId);
    const target = this.accountByStaticId(targetStaticId);
    if (!actor || !actor.character || !target || !target.character) {
      return { ok: false, error: 'Персонаж не найден.' };
    }
    if (actorStaticId === targetStaticId) {
      return { ok: false, error: 'Нельзя изменить собственный ранг через это меню.' };
    }
    if (!this.rankCanManage(actor.character, scope)) {
      return { ok: false, error: 'Менять ранги может только лидер.' };
    }

    const entity = this.membership(actor.character, scope);
    const targetEntity = this.membership(target.character, scope);
    if (!entity || entity.id !== entityId ||
        !targetEntity || targetEntity.id !== entityId) {
      return { ok: false, error: 'Игрок должен состоять в той же фракции или организации.' };
    }
    const newRank = this.rankOption(scope, entityId, rankId);
    if (!newRank) return { ok: false, error: 'Неизвестное звание для этой фракции.' };
    if (newRank.tier === 'leader') {
      return { ok: false, error: 'Назначить лидера может только администратор.' };
    }
    if (this.rankFor(target.character, scope).tier === 'leader') {
      return { ok: false, error: 'Ранг другого лидера может изменить только администратор.' };
    }

    const changes = scope === 'faction'
      ? { factionRank: newRank.id }
      : { organizationRank: newRank.id };
    this.updateCharacter(target.character, changes);
    return {
      ok: true,
      target: targetStaticId,
      entityName: entity.name,
      rank: newRank.id,
      rankName: newRank.name
    };
  }

  addFactionRank(factionId, nameValue, tier) {
    const name = validRankName(nameValue);
    const faction = factionById(factionId);
    if (!FACTION_RANK_SET_IDS.includes(factionId) || !faction) {
      return { ok: false, error: 'Для этой фракции нельзя настроить отдельные звания.' };
    }
    if (!name || !validRankTier(tier)) {
      return { ok: false, error: 'Укажи название звания и уровень доступа.' };
    }
    const ranks = this.rankOptions('faction', factionId);
    if (ranks.some((rank) =>
      rank.name.toLocaleLowerCase('ru-RU') === name.toLocaleLowerCase('ru-RU')
    )) {
      return { ok: false, error: `Такое звание уже есть в списке фракции «${faction.name}».` };
    }

    let id;
    do {
      id = `${factionId}_custom_${crypto.randomBytes(4).toString('hex')}`;
    } while (ranks.some((rank) => rank.id === id));
    ranks.push({ id, name, tier, order: ranks.length });
    this.saveState({
      ...cloneState(this.state),
      rankSets: { ...cloneRankSets(this.state.rankSets), [factionId]: ranks }
    });
    return { ok: true, ranks: this.rankOptions('faction', factionId) };
  }

  updateFactionRank(factionId, rankId, nameValue, tier) {
    const name = validRankName(nameValue);
    const faction = factionById(factionId);
    if (!FACTION_RANK_SET_IDS.includes(factionId) || !faction) {
      return { ok: false, error: 'Для этой фракции нельзя настроить отдельные звания.' };
    }
    if (!name || !validRankTier(tier)) {
      return { ok: false, error: 'Укажи название звания и уровень доступа.' };
    }
    const ranks = this.rankOptions('faction', factionId);
    const rank = ranks.find((entry) => entry.id === rankId);
    if (!rank) return { ok: false, error: 'Звание не найдено.' };
    if (ranks.some((entry) =>
      entry.id !== rankId &&
      entry.name.toLocaleLowerCase('ru-RU') === name.toLocaleLowerCase('ru-RU')
    )) {
      return { ok: false, error: `Такое звание уже есть в списке фракции «${faction.name}».` };
    }
    if (rank.tier === 'leader' && tier !== 'leader' &&
        !ranks.some((entry) => entry.id !== rankId && entry.tier === 'leader')) {
      return { ok: false, error: 'В списке должно остаться хотя бы одно звание лидера.' };
    }
    if (rank.tier === 'member' && tier !== 'member' &&
        !ranks.some((entry) => entry.id !== rankId && entry.tier === 'member')) {
      return { ok: false, error: 'В списке должно остаться хотя бы одно базовое звание участника.' };
    }

    rank.name = name;
    rank.tier = tier;
    this.saveState({
      ...cloneState(this.state),
      rankSets: { ...cloneRankSets(this.state.rankSets), [factionId]: ranks }
    });
    return { ok: true, ranks: this.rankOptions('faction', factionId) };
  }

  moveFactionRank(factionId, rankId, direction) {
    if (direction !== 'up' && direction !== 'down') {
      return { ok: false, error: 'Укажи направление перемещения.' };
    }
    if (!FACTION_RANK_SET_IDS.includes(factionId)) {
      return { ok: false, error: 'Для этой фракции нельзя настроить отдельные звания.' };
    }
    const ranks = this.rankOptions('faction', factionId);
    const index = ranks.findIndex((rank) => rank.id === rankId);
    const targetIndex = index + (direction === 'up' ? -1 : 1);
    if (index < 0 || targetIndex < 0 || targetIndex >= ranks.length) {
      return { ok: false, error: 'Звание нельзя переместить в эту сторону.' };
    }

    const current = ranks[index];
    ranks[index] = ranks[targetIndex];
    ranks[targetIndex] = current;
    ranks.forEach((rank, order) => {
      rank.order = order;
    });
    this.saveState({
      ...cloneState(this.state),
      rankSets: { ...cloneRankSets(this.state.rankSets), [factionId]: ranks }
    });
    return { ok: true, ranks: this.rankOptions('faction', factionId) };
  }

  removeFactionRank(factionId, rankId) {
    if (!FACTION_RANK_SET_IDS.includes(factionId)) {
      return { ok: false, error: 'Для этой фракции нельзя настроить отдельные звания.' };
    }
    const ranks = this.rankOptions('faction', factionId);
    const rank = ranks.find((entry) => entry.id === rankId);
    if (!rank) return { ok: false, error: 'Звание не найдено.' };
    if (ranks.length === 1) {
      return { ok: false, error: 'В списке должно остаться хотя бы одно звание.' };
    }
    if (rank.tier === 'leader' &&
        !ranks.some((entry) => entry.id !== rankId && entry.tier === 'leader')) {
      return { ok: false, error: 'В списке должно остаться хотя бы одно звание лидера.' };
    }
    if (rank.tier === 'member' &&
        !ranks.some((entry) => entry.id !== rankId && entry.tier === 'member')) {
      return { ok: false, error: 'В списке должно остаться хотя бы одно базовое звание участника.' };
    }
    const assigned = Object.values(this.accounts).some((account) =>
      account && account.character &&
      characterFactionId(account.character) === factionId &&
      this.rankFor(account.character, 'faction').id === rankId
    );
    if (assigned) {
      return { ok: false, error: 'Сначала переведи всех носителей этого звания на другое звание.' };
    }

    const remaining = ranks.filter((entry) => entry.id !== rankId);
    remaining.forEach((entry, order) => {
      entry.order = order;
    });
    this.saveState({
      ...cloneState(this.state),
      rankSets: { ...cloneRankSets(this.state.rankSets), [factionId]: remaining }
    });
    return { ok: true, ranks: this.rankOptions('faction', factionId) };
  }
}

module.exports = {
  FACTIONS,
  RANKS,
  FactionManager
};
