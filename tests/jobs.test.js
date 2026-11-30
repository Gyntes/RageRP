const test = require('node:test');
const assert = require('node:assert/strict');
const Jobs = require('../server/resources/ragerp/jobs');

test('job catalog exposes the referenced professions but enables only implemented jobs', () => {
  assert.equal(Jobs.JOB_CATALOG.length, 8);
  assert.deepEqual(
    Jobs.JOB_CATALOG.filter((job) => job.available).map((job) => job.id),
    ['courier', 'fuel-trucker']
  );
});

test('job experience is isolated per profession and each level requires more XP', () => {
  const character = {};
  const firstAward = Jobs.awardExperience(character, 'courier', 1);
  assert.equal(firstAward.gained, 100);
  assert.equal(firstAward.profile.level, 0);
  assert.equal(firstAward.profile.experienceIntoLevel, 100);
  assert.equal(firstAward.profile.experienceForNextLevel, 1000);

  character.jobProgress.courier.experience = 1000;
  assert.equal(Jobs.progressFor(character, 'courier').level, 1);
  assert.equal(Jobs.progressFor(character, 'courier').experienceForNextLevel, 2000);
  assert.equal(Jobs.progressFor(character, 'fuel-trucker').experience, 0);

  character.jobProgress.courier.experience = 15000;
  assert.equal(Jobs.progressFor(character, 'courier').level, 5);
  assert.equal(Jobs.progressFor(character, 'courier').rank, 'Опытный курьер');
});

test('double-XP event doubles rewards and progress can be restored after failed persistence', () => {
  const character = {};
  assert.equal(Jobs.parseExperienceMultiplier(undefined), 1);
  assert.equal(Jobs.parseExperienceMultiplier('2'), 2);

  const before = Jobs.snapshotProgress(character);
  const award = Jobs.awardExperience(character, 'fuel-trucker', 2);
  assert.equal(award.gained, 200);
  Jobs.restoreProgress(character, before);
  assert.equal(Jobs.progressFor(character, 'fuel-trucker').experience, 0);
  assert.throws(() => Jobs.parseExperienceMultiplier('3'), /must be 1 or 2/);
});
