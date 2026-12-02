const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { FactionManager } = require('../server/resources/ragerp/factions');

function createManager() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ragerp-factions-'));
  const filePath = path.join(directory, 'factions.json');
  const accounts = {
    leader: {
      staticId: '100-001',
      character: {
        firstName: 'Иван',
        lastName: 'Лидер',
        faction: 'Police',
        factionRank: 'leader'
      }
    },
    senior: {
      staticId: '100-002',
      character: {
        firstName: 'Пётр',
        lastName: 'Старший',
        faction: 'Police',
        factionRank: 'senior'
      }
    },
    civilian: {
      staticId: '100-003',
      character: {
        firstName: 'Анна',
        lastName: 'Гражданская',
        faction: 'Civilian',
        factionRank: 'member'
      }
    },
    mechanic: {
      staticId: '100-004',
      character: {
        firstName: 'Олег',
        lastName: 'Механик',
        faction: 'Mechanic',
        factionRank: 'member'
      }
    },
    criminal: {
      staticId: '100-005',
      character: {
        firstName: 'Сергей',
        lastName: 'Гражданский',
        faction: 'Civilian',
        factionRank: 'member'
      }
    },
    armyMajor: {
      staticId: '100-006',
      character: {
        firstName: 'Алексей',
        lastName: 'Майор',
        faction: 'army',
        factionRank: 'army_13'
      }
    },
    armyCaptain: {
      staticId: '100-007',
      character: {
        firstName: 'Борис',
        lastName: 'Капитан',
        faction: 'army',
        factionRank: 'army_12'
      }
    },
    armyLeader: {
      staticId: '100-008',
      character: {
        firstName: 'Виктор',
        lastName: 'Генерал',
        faction: 'army',
        factionRank: 'army_19'
      }
    },
    policeMajor: {
      staticId: '100-009',
      character: {
        firstName: 'Илья',
        lastName: 'Майор',
        faction: 'МВД',
        factionRank: 'police_12'
      }
    },
    policeCaptain: {
      staticId: '100-010',
      character: {
        firstName: 'Кирилл',
        lastName: 'Капитан',
        faction: 'МВД',
        factionRank: 'police_11'
      }
    },
    gibddMajor: {
      staticId: '100-011',
      character: {
        firstName: 'Лев',
        lastName: 'Майор',
        faction: 'ГИБДД',
        factionRank: 'gibdd_12'
      }
    },
    gibddCaptain: {
      staticId: '100-012',
      character: {
        firstName: 'Марк',
        lastName: 'Капитан',
        faction: 'ГИБДД',
        factionRank: 'gibdd_11'
      }
    },
    fsinMajor: {
      staticId: '100-013',
      character: {
        firstName: 'Никита',
        lastName: 'Майор',
        faction: 'ФСИН',
        factionRank: 'fsin_12'
      }
    },
    fsinCaptain: {
      staticId: '100-014',
      character: {
        firstName: 'Олег',
        lastName: 'Капитан',
        faction: 'ФСИН',
        factionRank: 'fsin_11'
      }
    },
    mchsMajor: {
      staticId: '100-015',
      character: {
        firstName: 'Павел',
        lastName: 'Майор',
        faction: 'МЧС',
        factionRank: 'mchs_12'
      }
    },
    mchsCaptain: {
      staticId: '100-016',
      character: {
        firstName: 'Роман',
        lastName: 'Капитан',
        faction: 'МЧС',
        factionRank: 'mchs_11'
      }
    },
    prosecutorJuniorAdvisor: {
      staticId: '100-017',
      character: {
        firstName: 'Семён',
        lastName: 'Младший советник',
        faction: 'Прокуратура',
        factionRank: 'prosecutor_05'
      }
    },
    prosecutorAdvisor: {
      staticId: '100-018',
      character: {
        firstName: 'Тимур',
        lastName: 'Советник',
        faction: 'Прокуратура',
        factionRank: 'prosecutor_06'
      }
    },
    prosecutorLeader: {
      staticId: '100-019',
      character: {
        firstName: 'Фёдор',
        lastName: 'Государственный советник',
        faction: 'Прокуратура',
        factionRank: 'prosecutor_11'
      }
    },
    investigativeCaptain: {
      staticId: '100-020',
      character: {
        firstName: 'Артём',
        lastName: 'Капитан юстиции',
        faction: 'Следственный комитет',
        factionRank: 'investigative_committee_04'
      }
    },
    investigativeMajor: {
      staticId: '100-021',
      character: {
        firstName: 'Вадим',
        lastName: 'Майор юстиции',
        faction: 'Следственный комитет',
        factionRank: 'investigative_committee_05'
      }
    },
    investigativeLeader: {
      staticId: '100-022',
      character: {
        firstName: 'Глеб',
        lastName: 'Генерал юстиции',
        faction: 'Следственный комитет',
        factionRank: 'investigative_committee_11'
      }
    }
  };
  const manager = new FactionManager({
    filePath,
    accounts,
    saveAccounts() {}
  });

  return {
    directory,
    filePath,
    accounts,
    manager
  };
}

test('faction invitations require senior authority and explicit acceptance', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));

  const unauthorized = fixture.manager.invite(
    'faction',
    'police',
    '100-003',
    '100-004'
  );
  assert.equal(unauthorized.ok, false);

  const invited = fixture.manager.invite(
    'faction',
    'police',
    '100-002',
    '100-003'
  );
  assert.equal(invited.ok, true);
  assert.equal(fixture.accounts.civilian.character.faction, 'Civilian');
  assert.equal(fixture.manager.snapshot('100-003').incomingInvitations.length, 1);

  const wrongRecipient = fixture.manager.accept(invited.invitation.id, '100-004');
  assert.equal(wrongRecipient.ok, false);
  assert.equal(fixture.accounts.civilian.character.faction, 'Civilian');

  const accepted = fixture.manager.accept(invited.invitation.id, '100-003');
  assert.equal(accepted.ok, true);
  assert.equal(fixture.accounts.civilian.character.faction, 'УВД');
  assert.equal(fixture.accounts.civilian.character.factionRank, 'police_01');
  assert.equal(fixture.manager.snapshot('100-003').incomingInvitations.length, 0);
});

test('legacy МВД membership resolves to UVD and new agencies receive editable ranks', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));

  assert.equal(fixture.manager.membership(
    { faction: 'МВД' },
    'faction'
  ).name, 'УВД');
  assert.equal(fixture.manager.rankOptions('faction', 'fsb')
    .find((rank) => rank.id === 'fsb_17').name, 'Заместитель директора ФСБ');
  assert.equal(fixture.manager.rankOptions('faction', 'rosgvardiya')
    .find((rank) => rank.tier === 'leader').name, 'Генерал армии');
});

test('organization invitations preserve the primary faction and enforce conflicts', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));

  const created = fixture.manager.createOrganization(
    'Тестовая группировка',
    '100-003',
    '100-001'
  );
  assert.equal(created.ok, true);
  assert.equal(fixture.accounts.civilian.character.organizationId, created.organization.id);
  assert.equal(fixture.accounts.civilian.character.faction, 'Civilian');

  const invited = fixture.manager.invite(
    'organization',
    created.organization.id,
    '100-003',
    '100-005'
  );
  assert.equal(invited.ok, true);

  const reloaded = new FactionManager({
    filePath: fixture.filePath,
    accounts: fixture.accounts,
    saveAccounts() {}
  });
  assert.equal(reloaded.organizationById(created.organization.id).name, 'Тестовая группировка');
  assert.equal(reloaded.snapshot('100-005').incomingInvitations.length, 1);

  const accepted = reloaded.accept(invited.invitation.id, '100-005');
  assert.equal(accepted.ok, true);
  assert.equal(fixture.accounts.criminal.character.organizationId, created.organization.id);
  assert.equal(fixture.accounts.criminal.character.faction, 'Civilian');

  const incompatible = fixture.manager.assignRank(
    'faction',
    'police',
    '100-005',
    'member'
  );
  assert.equal(incompatible.ok, false);
  assert.equal(fixture.accounts.criminal.character.faction, 'Civilian');
});

test('leaving a leaderless organization is allowed and revokes their authority', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));

  const created = fixture.manager.createOrganization(
    'Одинокая организация',
    '100-003',
    '100-001'
  );
  assert.equal(created.ok, true);

  const left = fixture.manager.leave('organization', '100-003');
  assert.equal(left.ok, true);
  assert.equal(fixture.accounts.civilian.character.organizationId, null);

  const invitation = fixture.manager.invite(
    'organization',
    created.organization.id,
    '100-003',
    '100-004'
  );
  assert.equal(invitation.ok, false);
});

test('only group leaders can manage ranks and only supported ranks are assignable', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));

  const assigned = fixture.manager.assignRank(
    'faction',
    'police',
    '100-003',
    'member'
  );
  assert.equal(assigned.ok, true);

  const promoted = fixture.manager.setMemberRank(
    'faction',
    'police',
    '100-001',
    '100-003',
    'senior'
  );
  assert.equal(promoted.ok, true);
  assert.equal(fixture.accounts.civilian.character.factionRank, 'police_12');

  const unauthorized = fixture.manager.setMemberRank(
    'faction',
    'police',
    '100-002',
    '100-003',
    'member'
  );
  assert.equal(unauthorized.ok, false);

  const unsupportedRank = fixture.manager.setMemberRank(
    'faction',
    'police',
    '100-001',
    '100-003',
    'leader'
  );
  assert.equal(unsupportedRank.ok, false);
});

test('army invitations become available at Major and accepted members get the base rank', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));

  assert.ok(fixture.manager.snapshot('100-003').availableFactions.some((faction) =>
    faction.id === 'army' && faction.name === 'ВС РФ'
  ));

  const captainInvite = fixture.manager.invite(
    'faction',
    'army',
    '100-007',
    '100-003'
  );
  assert.equal(captainInvite.ok, false);

  const majorInvite = fixture.manager.invite(
    'faction',
    'army',
    '100-006',
    '100-003'
  );
  assert.equal(majorInvite.ok, true);

  const accepted = fixture.manager.accept(majorInvite.invitation.id, '100-003');
  assert.equal(accepted.ok, true);
  assert.equal(fixture.accounts.civilian.character.faction, 'ВС РФ');
  assert.equal(fixture.accounts.civilian.character.factionRank, 'army_01');
  assert.equal(fixture.manager.snapshot('100-003').faction.rankName, 'Рядовой');
});

test('MVD and GIBDD rank ladders grant invitation access from Major', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));

  assert.equal(fixture.manager.rankCanInvite(
    fixture.accounts.policeCaptain.character,
    'faction'
  ), false);
  assert.equal(fixture.manager.rankCanInvite(
    fixture.accounts.policeMajor.character,
    'faction'
  ), true);
  assert.equal(fixture.manager.rankCanManage(
    fixture.accounts.leader.character,
    'faction'
  ), true);
  assert.equal(fixture.manager.rankFor(
    fixture.accounts.leader.character,
    'faction'
  ).name, 'Генерал полиции Российской Федерации');
  assert.equal(fixture.manager.removeFactionRank('police', 'police_12').ok, false);
  assert.equal(fixture.manager.removeFactionRank('police', 'police_18').ok, false);

  const policeCaptainInvite = fixture.manager.invite(
    'faction',
    'police',
    '100-010',
    '100-003'
  );
  assert.equal(policeCaptainInvite.ok, false);
  const policeMajorInvite = fixture.manager.invite(
    'faction',
    'police',
    '100-009',
    '100-003'
  );
  assert.equal(policeMajorInvite.ok, true);

  const gibddCaptainInvite = fixture.manager.invite(
    'faction',
    'gibdd',
    '100-012',
    '100-005'
  );
  assert.equal(gibddCaptainInvite.ok, false);
  const gibddMajorInvite = fixture.manager.invite(
    'faction',
    'gibdd',
    '100-011',
    '100-005'
  );
  assert.equal(gibddMajorInvite.ok, true);

  assert.equal(fixture.manager.accept(
    policeMajorInvite.invitation.id,
    '100-003'
  ).ok, true);
  assert.equal(fixture.accounts.civilian.character.factionRank, 'police_01');
  assert.equal(fixture.manager.accept(
    gibddMajorInvite.invitation.id,
    '100-005'
  ).ok, true);
  assert.equal(fixture.accounts.criminal.character.factionRank, 'gibdd_01');
});

test('version 1 faction storage migrates without losing organizations or invitations', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const organization = {
    id: 'org-a1b2c3d4',
    name: 'Старая организация',
    createdAt: 123,
    createdByStaticId: '100-001'
  };
  const invitation = {
    id: 'a'.repeat(24),
    scope: 'organization',
    entityId: organization.id,
    targetStaticId: '100-003',
    inviterStaticId: '100-001',
    createdAt: 123,
    expiresAt: 456
  };
  fs.writeFileSync(fixture.filePath, JSON.stringify({
    version: 1,
    organizations: [organization],
    invitations: [invitation]
  }));

  const migrated = new FactionManager({
    filePath: fixture.filePath,
    accounts: fixture.accounts,
    saveAccounts() {}
  });
  const persisted = JSON.parse(fs.readFileSync(fixture.filePath, 'utf8'));
  assert.equal(migrated.state.version, 9);
  assert.deepEqual(persisted.organizations, [organization]);
  assert.deepEqual(persisted.invitations, [invitation]);
  assert.equal(persisted.rankSets.army.length, 19);
  assert.equal(persisted.rankSets.police.length, 18);
  assert.equal(persisted.rankSets.gibdd.length, 18);
  assert.equal(persisted.rankSets.fsb.length, 18);
  assert.equal(persisted.rankSets.rosgvardiya.length, 18);
  assert.equal(persisted.rankSets.fsin.length, 17);
  assert.equal(persisted.rankSets.mchs.length, 17);
  assert.equal(persisted.rankSets.prosecutor.length, 11);
  assert.equal(persisted.rankSets.investigative_committee.length, 11);
  assert.equal(persisted.rankSets.government.length, 7);
});

test('version 2 storage preserves army ranks and adds police rank ladders', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const armyRanks = fixture.manager.rankOptions('faction', 'army');
  armyRanks[0].name = 'Сохранённое звание';
  fs.writeFileSync(fixture.filePath, JSON.stringify({
    version: 2,
    organizations: [],
    invitations: [],
    rankSets: { army: armyRanks }
  }));

  const migrated = new FactionManager({
    filePath: fixture.filePath,
    accounts: fixture.accounts,
    saveAccounts() {}
  });
  assert.equal(migrated.state.version, 9);
  assert.equal(migrated.rankOptions('faction', 'army')[0].name, 'Сохранённое звание');
  assert.equal(migrated.rankOptions('faction', 'police')[11].name, 'Майор полиции');
  assert.equal(migrated.rankOptions('faction', 'gibdd')[11].name, 'Майор полиции');
});

test('version 3 migration preserves existing rank sets and adds FSIN and MCHS defaults', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const armyRanks = fixture.manager.rankOptions('faction', 'army');
  const policeRanks = fixture.manager.rankOptions('faction', 'police');
  const gibddRanks = fixture.manager.rankOptions('faction', 'gibdd');
  policeRanks[0].name = 'Сохранённый полицейский ранг';
  fs.writeFileSync(fixture.filePath, JSON.stringify({
    version: 3,
    organizations: [],
    invitations: [],
    rankSets: { army: armyRanks, police: policeRanks, gibdd: gibddRanks }
  }));

  const migrated = new FactionManager({
    filePath: fixture.filePath,
    accounts: fixture.accounts,
    saveAccounts() {}
  });
  assert.equal(migrated.state.version, 9);
  assert.equal(
    migrated.rankOptions('faction', 'police')[0].name,
    'Сохранённый полицейский ранг'
  );
  assert.equal(
    migrated.rankOptions('faction', 'fsin')[11].name,
    'Майор внутренней службы'
  );
  assert.equal(
    migrated.rankOptions('faction', 'mchs')[11].name,
    'Майор внутренней службы'
  );
});

test('version 4 migration preserves existing ranks and adds the prosecutor ladder', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const factionIds = ['army', 'police', 'gibdd', 'fsin', 'mchs'];
  const rankSets = factionIds.reduce((sets, factionId) => {
    sets[factionId] = fixture.manager.rankOptions('faction', factionId);
    return sets;
  }, {});
  rankSets.mchs[0].name = 'Сохранённое звание МЧС';
  fs.writeFileSync(fixture.filePath, JSON.stringify({
    version: 4,
    organizations: [],
    invitations: [],
    rankSets
  }));

  const migrated = new FactionManager({
    filePath: fixture.filePath,
    accounts: fixture.accounts,
    saveAccounts() {}
  });
  assert.equal(migrated.state.version, 9);
  assert.equal(migrated.rankOptions('faction', 'mchs')[0].name, 'Сохранённое звание МЧС');
  assert.equal(
    migrated.rankOptions('faction', 'prosecutor')[5].name,
    'Советник юстиции'
  );
  assert.equal(migrated.rankOptions('faction', 'investigative_committee').length, 11);
});

test('version 5 migration preserves prior rank sets and adds the investigative committee', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const factionIds = ['army', 'police', 'gibdd', 'fsin', 'mchs', 'prosecutor'];
  const rankSets = factionIds.reduce((sets, factionId) => {
    sets[factionId] = fixture.manager.rankOptions('faction', factionId);
    return sets;
  }, {});
  rankSets.prosecutor[0].name = 'Сохранённое звание прокуратуры';
  fs.writeFileSync(fixture.filePath, JSON.stringify({
    version: 5,
    organizations: [],
    invitations: [],
    rankSets
  }));

  const migrated = new FactionManager({
    filePath: fixture.filePath,
    accounts: fixture.accounts,
    saveAccounts() {}
  });
  assert.equal(migrated.state.version, 9);
  assert.equal(
    migrated.rankOptions('faction', 'prosecutor')[0].name,
    'Сохранённое звание прокуратуры'
  );
  assert.equal(
    migrated.rankOptions('faction', 'investigative_committee')[4].name,
    'Майор юстиции'
  );
});

test('version 6 migration preserves ranks and adds FSO and government rank ladders', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const rankSets = JSON.parse(JSON.stringify(fixture.manager.state.rankSets));
  delete rankSets.fso;
  delete rankSets.government;
  rankSets.army[0].name = 'Сохранённый ранг Армии';
  fs.writeFileSync(fixture.filePath, JSON.stringify({
    version: 6,
    organizations: [],
    invitations: [],
    rankSets
  }));

  const migrated = new FactionManager({
    filePath: fixture.filePath,
    accounts: fixture.accounts,
    saveAccounts() {}
  });
  assert.equal(migrated.state.version, 9);
  assert.equal(migrated.rankOptions('faction', 'army')[0].name, 'Сохранённый ранг Армии');
  assert.equal(migrated.rankOptions('faction', 'fso').length, 9);
  assert.equal(migrated.rankOptions('faction', 'government').length, 7);
  assert.equal(migrated.membership({ faction: 'ФСО РФ' }, 'faction').id, 'fso');
  assert.equal(migrated.membership({ faction: 'ВС РФ' }, 'faction').id, 'army');
  assert.equal(
    migrated.rankCanInvite({ faction: 'fso', factionRank: 'fso_05' }, 'faction'),
    false
  );
  assert.equal(
    migrated.rankCanInvite({ faction: 'fso', factionRank: 'fso_06' }, 'faction'),
    true
  );
});

test('version 7 migration preserves FSO ranks and adds government official ranks', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  const rankSets = JSON.parse(JSON.stringify(fixture.manager.state.rankSets));
  delete rankSets.government;
  rankSets.fso[0].name = 'Сохранённое звание ФСО';
  fs.writeFileSync(fixture.filePath, JSON.stringify({
    version: 7,
    organizations: [],
    invitations: [],
    rankSets
  }));

  const migrated = new FactionManager({
    filePath: fixture.filePath,
    accounts: fixture.accounts,
    saveAccounts() {}
  });
  assert.equal(migrated.state.version, 9);
  assert.equal(migrated.rankOptions('faction', 'fso')[0].name, 'Сохранённое звание ФСО');
  assert.deepEqual(
    migrated.rankOptions('faction', 'government').map((rank) => rank.name),
    [
      'Сотрудник Правительства',
      'Специалист Правительства',
      'Министр',
      'Заместитель министра',
      'Заместитель губернатора',
      'Руководитель департамента',
      'Губернатор'
    ]
  );
  assert.equal(
    migrated.rankCanInvite({ faction: 'government', factionRank: 'government_03' }, 'faction'),
    false
  );
  assert.equal(
    migrated.rankCanInvite({ faction: 'government', factionRank: 'government_07' }, 'faction'),
    true
  );
  assert.equal(
    migrated.rankFor({ faction: 'government', factionRank: 'leader' }, 'faction').id,
    'government_07'
  );
  assert.equal(
    migrated.rankFor({ faction: 'government', factionRank: 'senior' }, 'faction').id,
    'government_06'
  );
});

test('investigative committee invitations start at Major of Justice and top rank is leader', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  assert.equal(fixture.manager.rankOptions('faction', 'investigative_committee').length, 11);
  assert.equal(
    fixture.manager.rankCanInvite(
      fixture.accounts.investigativeCaptain.character,
      'faction'
    ),
    false
  );
  assert.equal(
    fixture.manager.rankCanInvite(
      fixture.accounts.investigativeMajor.character,
      'faction'
    ),
    true
  );
  assert.equal(
    fixture.manager.rankCanManage(
      fixture.accounts.investigativeLeader.character,
      'faction'
    ),
    true
  );

  const belowThreshold = fixture.manager.invite(
    'faction',
    'investigative_committee',
    '100-020',
    '100-003'
  );
  assert.equal(belowThreshold.ok, false);
  const invited = fixture.manager.invite(
    'faction',
    'investigative_committee',
    '100-021',
    '100-003'
  );
  assert.equal(invited.ok, true);
  assert.equal(fixture.manager.accept(invited.invitation.id, '100-003').ok, true);
  assert.equal(fixture.accounts.civilian.character.faction, 'Следственный комитет');
  assert.equal(
    fixture.accounts.civilian.character.factionRank,
    'investigative_committee_01'
  );
});

test('prosecutor invitations start at Justice Counselor and top rank is leader', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  assert.equal(fixture.manager.rankOptions('faction', 'prosecutor').length, 11);
  assert.equal(fixture.manager.rankOptions('faction', 'prosecutor')[10].tier, 'leader');
  assert.equal(fixture.manager.rankCanInvite(
    fixture.accounts.prosecutorJuniorAdvisor.character,
    'faction'
  ), false);
  assert.equal(fixture.manager.rankCanInvite(
    fixture.accounts.prosecutorAdvisor.character,
    'faction'
  ), true);
  assert.equal(fixture.manager.rankCanManage(
    fixture.accounts.prosecutorLeader.character,
    'faction'
  ), true);

  const belowThreshold = fixture.manager.invite(
    'faction',
    'prosecutor',
    '100-017',
    '100-003'
  );
  assert.equal(belowThreshold.ok, false);
  const invited = fixture.manager.invite(
    'faction',
    'prosecutor',
    '100-018',
    '100-003'
  );
  assert.equal(invited.ok, true);
  assert.equal(fixture.manager.accept(invited.invitation.id, '100-003').ok, true);
  assert.equal(fixture.accounts.civilian.character.faction, 'Прокуратура');
  assert.equal(fixture.accounts.civilian.character.factionRank, 'prosecutor_01');
});

test('FSIN and MCHS invitations start at Major and accepted members get the base rank', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  assert.equal(fixture.manager.rankOptions('faction', 'fsin')[16].tier, 'leader');
  assert.equal(fixture.manager.rankOptions('faction', 'mchs')[16].tier, 'leader');

  const fsinCaptainInvite = fixture.manager.invite(
    'faction',
    'fsin',
    '100-014',
    '100-003'
  );
  assert.equal(fsinCaptainInvite.ok, false);
  const fsinMajorInvite = fixture.manager.invite(
    'faction',
    'fsin',
    '100-013',
    '100-003'
  );
  assert.equal(fsinMajorInvite.ok, true);

  const mchsCaptainInvite = fixture.manager.invite(
    'faction',
    'mchs',
    '100-016',
    '100-005'
  );
  assert.equal(mchsCaptainInvite.ok, false);
  const mchsMajorInvite = fixture.manager.invite(
    'faction',
    'mchs',
    '100-015',
    '100-005'
  );
  assert.equal(mchsMajorInvite.ok, true);

  assert.equal(fixture.manager.accept(
    fsinMajorInvite.invitation.id,
    '100-003'
  ).ok, true);
  assert.equal(fixture.accounts.civilian.character.faction, 'ФСИН');
  assert.equal(fixture.accounts.civilian.character.factionRank, 'fsin_01');
  assert.equal(fixture.manager.accept(
    mchsMajorInvite.invitation.id,
    '100-005'
  ).ok, true);
  assert.equal(fixture.accounts.criminal.character.faction, 'МЧС');
  assert.equal(fixture.accounts.criminal.character.factionRank, 'mchs_01');
});

test('police and GIBDD rank sets are edited and assigned independently', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));

  const policeRank = fixture.manager.addFactionRank('police', 'Дежурный экипаж', 'member');
  const gibddRank = fixture.manager.addFactionRank('gibdd', 'Дежурный экипаж', 'member');
  assert.equal(policeRank.ok, true);
  assert.equal(gibddRank.ok, true);

  const gibddCustomRank = gibddRank.ranks.find((rank) => rank.name === 'Дежурный экипаж');
  assert.equal(fixture.manager.assignRank(
    'faction',
    'gibdd',
    '100-005',
    gibddCustomRank.id
  ).ok, true);
  assert.equal(fixture.manager.removeFactionRank('gibdd', gibddCustomRank.id).ok, false);
  assert.equal(
    fixture.manager.rankOptions('faction', 'police')
      .some((rank) => rank.id === gibddCustomRank.id),
    false
  );
});

test('army rank editor persists changes and protects assigned and final leader ranks', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));

  const added = fixture.manager.addFactionRank('army', 'Младший командир', 'member');
  assert.equal(added.ok, true);
  const customRank = added.ranks.find((rank) => rank.name === 'Младший командир');
  assert.ok(customRank);

  assert.equal(
    fixture.manager.updateFactionRank('army', customRank.id, 'Командир отделения', 'senior').ok,
    true
  );
  assert.equal(fixture.manager.moveFactionRank('army', customRank.id, 'up').ok, true);
  assert.equal(fixture.manager.moveFactionRank('army', customRank.id, 'down').ok, true);

  assert.equal(fixture.manager.assignRank(
    'faction',
    'army',
    '100-003',
    customRank.id
  ).ok, true);
  const assignedRemoval = fixture.manager.removeFactionRank('army', customRank.id);
  assert.equal(assignedRemoval.ok, false);

  assert.equal(fixture.manager.assignRank(
    'faction',
    'army',
    '100-003',
    'army_01'
  ).ok, true);
  assert.equal(fixture.manager.removeFactionRank('army', customRank.id).ok, true);
  assert.equal(fixture.manager.removeFactionRank('army', 'army_19').ok, false);
  fixture.manager.rankOptions('faction', 'army')
    .filter((rank) => rank.id !== 'army_01' && rank.tier === 'member')
    .forEach((rank) => {
      assert.equal(fixture.manager.updateFactionRank('army', rank.id, rank.name, 'senior').ok, true);
    });
  assert.equal(fixture.manager.updateFactionRank('army', 'army_01', 'Рядовой', 'senior').ok, false);
  assert.equal(fixture.manager.removeFactionRank('army', 'army_01').ok, false);

  const reloaded = new FactionManager({
    filePath: fixture.filePath,
    accounts: fixture.accounts,
    saveAccounts() {}
  });
  assert.equal(
    reloaded.rankOptions('faction', 'army').some((rank) => rank.id === customRank.id),
    false
  );
  assert.equal(reloaded.rankCanManage(fixture.accounts.armyLeader.character, 'faction'), true);
});

test('account save failures restore membership changes', (context) => {
  const fixture = createManager();
  context.after(() => fs.rmSync(fixture.directory, { recursive: true, force: true }));
  fixture.manager.saveAccounts = () => {
    throw new Error('simulated account save failure');
  };

  assert.throws(
    () => fixture.manager.leave('faction', '100-001'),
    /simulated account save failure/
  );
  assert.equal(fixture.accounts.leader.character.faction, 'Police');
  assert.equal(fixture.accounts.leader.character.factionRank, 'leader');
});
