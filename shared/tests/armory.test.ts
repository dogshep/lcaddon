import { describe, expect, it } from 'vitest';
import { armoryLink, type Person, personArmory } from '../src/index.ts';

const ARMORY = 'https://worldofwarcraft.blizzard.com/en-us/forever/us/armory';

const person = (name: string, character: string | null = null): Person => ({
  id: 'p1',
  name,
  className: 'Mage',
  spec: 'Frost',
  role: 'ranged',
  status: 'going',
  order: 1,
  character,
  reserves: [],
});

describe('armoryLink', () => {
  it('opens the page of a character with a first and last name', () => {
    expect(armoryLink('  Aldo   Tankard ')).toBe(`${ARMORY}/character/aldo-tankard`);
  });

  it('keeps accents', () => {
    expect(armoryLink('Björn Åsgeir')).toBe(`${ARMORY}/character/bj%C3%B6rn-%C3%A5sgeir`);
  });

  it('searches when it is not a first and last name', () => {
    expect(armoryLink('Aldo')).toBe(`${ARMORY}?q=Aldo`);
    expect(armoryLink('Aldo of Orgrimmar')).toBe(`${ARMORY}?q=Aldo%20of%20Orgrimmar`);
  });
});

describe('personArmory', () => {
  it('prefers what an officer entered over the reserve', () => {
    expect(personArmory(person('aldo', 'Other Name'), { p1: 'Aldo Tankard' })).toBe(
      `${ARMORY}/character/aldo-tankard`,
    );
  });

  it('uses the character on softres.it before the signup name', () => {
    expect(personArmory(person('aldo', 'Aldo Tankard'), {})).toBe(
      `${ARMORY}/character/aldo-tankard`,
    );
    expect(personArmory(person('aldo', 'Aldric'), {})).toBe(`${ARMORY}?q=Aldric`);
  });

  it('only searches for a signup name, which may not be a character', () => {
    expect(personArmory(person('aldo & co'), {})).toBe(`${ARMORY}?q=aldo%20%26%20co`);
    expect(personArmory(person('Big Aldo'), {})).toBe(`${ARMORY}?q=Big%20Aldo`);
  });
});
