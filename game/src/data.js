// 烬原棋局 — static data: terrain, weapons, classes and the three
// chapters. Everything the engine and the painter need to know about
// the world lives here; no logic, so balancing is a data edit.
'use strict';

const TILE = 63;               // board is 12 x 9 tiles of 63 px
const COLS = 12, ROWS = 9;

// Terrain: move cost per movement type (foot / armor / fly),
// defensive bonuses, and whether a unit standing here heals.
const TERRAIN = {
  '.': { name: '平原', cost: { foot: 1, armor: 1, fly: 1 }, def: 0, avoid: 0 },
  'R': { name: '道路', cost: { foot: 1, armor: 1, fly: 1 }, def: 0, avoid: 0 },
  'F': { name: '森林', cost: { foot: 2, armor: 3, fly: 1 }, def: 1, avoid: 20 },
  'V': { name: '村庄', cost: { foot: 1, armor: 1, fly: 1 }, def: 1, avoid: 10 },
  '#': { name: '要塞', cost: { foot: 2, armor: 2, fly: 1 }, def: 2, avoid: 10, heal: 0.2 },
  '=': { name: '桥梁', cost: { foot: 1, armor: 1, fly: 1 }, def: 0, avoid: 0 },
  '~': { name: '河流', cost: { foot: 99, armor: 99, fly: 1 }, def: 0, avoid: 0 },
  '^': { name: '山地', cost: { foot: 99, armor: 99, fly: 1 }, def: 0, avoid: 0 },
};

// Weapon triangle: sword > axe > lance > sword. Bow, tome and staff
// stand outside it. range is [min, max] in Manhattan tiles.
const WEAPONS = {
  sword: { name: '铁剑',   kind: 'sword', mt: 6,  hit: 92, crit: 5,  range: [1, 1], icon: '🗡' },
  lance: { name: '铁枪',   kind: 'lance', mt: 7,  hit: 86, crit: 0,  range: [1, 1], icon: '🔱' },
  axe:   { name: '铁斧',   kind: 'axe',   mt: 8,  hit: 76, crit: 0,  range: [1, 1], icon: '🪓' },
  bow:   { name: '长弓',   kind: 'bow',   mt: 6,  hit: 88, crit: 5,  range: [2, 3], icon: '🏹' },
  fire:  { name: '火焰书', kind: 'tome',  mt: 6,  hit: 92, crit: 0,  range: [1, 2], icon: '🔥', magic: true },
  dark:  { name: '暗影书', kind: 'tome',  mt: 7,  hit: 82, crit: 10, range: [1, 2], icon: '🌑', magic: true },
  staff: { name: '治疗杖', kind: 'staff', mt: 12, hit: 100, crit: 0, range: [1, 2], icon: '✚', heal: true },
  bossaxe: { name: '烬铁巨斧', kind: 'axe', mt: 10, hit: 78, crit: 5, range: [1, 1], icon: '🪓' },
  bosssword: { name: '王座之剑', kind: 'sword', mt: 9, hit: 90, crit: 10, range: [1, 1], icon: '🗡' },
};
const TRIANGLE = { sword: 'axe', axe: 'lance', lance: 'sword' };

// Classes: movement type, portrait glyph, cloak colours for the
// painter, level-up growth rates (percent) and the passive skill.
const CLASSES = {
  lord:    { name: '义勇军主将', moveType: 'foot',  face: '👩‍🦰', cloak: '#2e6fb7', trim: '#ffd94d',
             growth: { hp: 80, str: 55, skl: 60, spd: 55, def: 40, res: 35 },
             skill: '领袖气场：相邻同伴命中 +10' },
  knight:  { name: '重甲骑士',   moveType: 'armor', face: '🛡', cloak: '#5b7a99', trim: '#d7e6f5',
             growth: { hp: 90, str: 50, skl: 40, spd: 25, def: 65, res: 20 },
             skill: '铁壁：受到的物理伤害 −2' },
  fighter: { name: '斧战士',     moveType: 'foot',  face: '🧔', cloak: '#7a9a3d', trim: '#e8d5a8',
             growth: { hp: 90, str: 65, skl: 45, spd: 45, def: 35, res: 15 },
             skill: '狂战：生命过半时力量 +3' },
  archer:  { name: '弓箭手',     moveType: 'foot',  face: '🏹', cloak: '#3d8a5f', trim: '#ffe9a8',
             growth: { hp: 70, str: 55, skl: 70, spd: 55, def: 30, res: 25 },
             skill: '鹰眼：命中 +15、必杀 +10；弓箭对飞行特效 +6'  },
  mage:    { name: '火焰法师',   moveType: 'foot',  face: '🧙‍♀️', cloak: '#8a3d6b', trim: '#ffb3d9',
             growth: { hp: 60, str: 10, skl: 55, spd: 50, def: 20, res: 55 },
             skill: '余烬：必杀 +15；法术攻击魔防' },
  cleric:  { name: '牧师',       moveType: 'foot',  face: '👱‍♀️', cloak: '#e8e2d2', trim: '#ffd94d',
             growth: { hp: 65, str: 5,  skl: 50, spd: 45, def: 20, res: 65 },
             skill: '圣光：治疗量 +6（射程 1–2）' },
  pegasus: { name: '飞马骑士',   moveType: 'fly',   face: '🪽', cloak: '#7fb7d9', trim: '#ffffff',
             growth: { hp: 75, str: 50, skl: 60, spd: 70, def: 30, res: 45 },
             skill: '天马：飞越河流与山地，移动 7' },
  brigand: { name: '山贼',       moveType: 'foot',  face: '👹', cloak: '#8a4a2e', trim: '#5c2e1a',
             growth: { hp: 85, str: 60, skl: 35, spd: 40, def: 30, res: 10 }, skill: '' },
  soldier: { name: '枪兵',       moveType: 'foot',  face: '💂', cloak: '#6b5a8a', trim: '#c9b8e8',
             growth: { hp: 80, str: 50, skl: 50, spd: 45, def: 40, res: 20 }, skill: '' },
  darkmage:{ name: '暗法师',     moveType: 'foot',  face: '🧙', cloak: '#3d2e5c', trim: '#9a7fd9',
             growth: { hp: 60, str: 10, skl: 50, spd: 45, def: 20, res: 55 }, skill: '暗影：必杀较高' },
  boss:    { name: '敌将',       moveType: 'foot',  face: '👑', cloak: '#7a1f1f', trim: '#ffd94d',
             growth: { hp: 90, str: 60, skl: 55, spd: 45, def: 50, res: 35 }, skill: '威压：难以撼动' },
};

// A spawn: [name, class, x, y, level, hp, str, mag, skl, spd, def, res, mov, weapon]
function spawn(side, s) {
  return { side, name: s[0], cls: s[1], x: s[2], y: s[3], level: s[4], maxHp: s[5], hp: s[5],
           str: s[6], mag: s[7], skl: s[8], spd: s[9], def: s[10], res: s[11], mov: s[12],
           weapon: s[13], xp: 0, acted: false, alive: true, boss: false, lord: false };
}

const CHAPTERS = [
  {
    id: 0, icon: '🌲', name: '第一章 · 林道伏击', objective: 'rout', par: 5,
    intro: '山贼截断了林道。艾琳率义勇军迎战——先抢森林，再逐个击破。',
    map: [
      '..F....F....',
      '.V...F....#.',
      '....RR..F...',
      '.F..R....F..',
      '....RRR.....',
      '..F...R..F..',
      '....F.R.....',
      '.#....R..F..',
      '....F...V...',
    ],
    player: [
      ['艾琳', 'lord',    1, 4, 3, 30, 10, 2, 11, 11, 8, 6, 5, 'sword'],
      ['布兰', 'knight',  2, 3, 3, 34, 11, 0, 8, 5, 13, 3, 4, 'lance'],
      ['希尔', 'archer',  1, 2, 3, 24, 10, 0, 13, 11, 6, 5, 5, 'bow'],
      ['米娅', 'mage',    1, 6, 3, 23, 2, 12, 10, 10, 5, 9, 5, 'fire'],
      ['露娜', 'cleric',  0, 5, 3, 23, 1, 11, 8, 10, 4, 11, 5, 'staff'],
      ['戈登', 'fighter', 2, 5, 3, 32, 13, 0, 9, 9, 8, 3, 5, 'axe'],
    ],
    enemy: [
      ['山贼', 'brigand', 6, 3, 2, 22, 8, 0, 5, 6, 5, 1, 5, 'axe'],
      ['山贼', 'brigand', 7, 5, 2, 22, 8, 0, 5, 6, 5, 1, 5, 'axe'],
      ['枪兵', 'soldier', 8, 2, 2, 22, 7, 0, 7, 7, 7, 3, 5, 'lance'],
      ['弓手', 'archer', 10, 1, 2, 19, 6, 0, 9, 7, 4, 3, 5, 'bow'],
      ['暗法师', 'darkmage', 8, 6, 2, 18, 1, 8, 7, 7, 3, 7, 5, 'dark'],
      ['山贼头目', 'boss', 10, 4, 4, 28, 10, 0, 7, 6, 7, 3, 4, 'bossaxe'],
      ['枪兵', 'soldier', 7, 1, 2, 22, 7, 0, 7, 7, 7, 3, 5, 'lance'],
    ],
    reinforcements: [],
  },
  {
    id: 1, icon: '🌉', name: '第二章 · 河湾要塞', objective: 'boss', par: 6,
    intro: '敌将据守河对岸的要塞。夺桥、渡河，飞马骑士可绕后奇袭弓手。',
    map: [
      '...F..~~..F.',
      '.V....~~.#..',
      '..F.R.==.F..',
      '....R.~~....',
      '.F..R.~~..#.',
      '....R.~~....',
      '..F.R.==.F..',
      '.#...R~~....',
      '...F..~~.V..',
    ],
    player: [
      ['艾琳', 'lord',    1, 4, 5, 32, 12, 5, 12, 13, 9, 7, 5, 'sword'],
      ['布兰', 'knight',  2, 3, 5, 37, 13, 2, 8, 7, 15, 4, 4, 'lance'],
      ['希尔', 'archer',  1, 2, 5, 29, 12, 2, 14, 13, 8, 6, 5, 'bow'],
      ['米娅', 'mage',    1, 6, 5, 27, 4, 14, 11, 12, 7, 11, 5, 'fire'],
      ['露娜', 'cleric',  0, 5, 5, 27, 3, 13, 9, 12, 6, 13, 5, 'staff'],
      ['戈登', 'fighter', 2, 5, 5, 36, 15, 2, 9, 11, 9, 4, 5, 'axe'],
      ['菲奥', 'pegasus', 1, 1, 5, 30, 11, 4, 13, 16, 8, 10, 7, 'lance'],
    ],
    enemy: [
      ['枪兵', 'soldier', 5, 2, 4, 26, 9, 0, 8, 8, 8, 4, 5, 'lance'],
      ['山贼', 'brigand', 5, 6, 4, 27, 11, 0, 6, 7, 6, 2, 5, 'axe'],
      ['弓手', 'archer', 9, 1, 4, 22, 9, 0, 11, 9, 5, 4, 5, 'bow'],
      ['枪兵', 'soldier', 8, 3, 4, 26, 9, 0, 8, 8, 8, 4, 5, 'lance'],
      ['暗法师', 'darkmage', 9, 5, 4, 21, 1, 11, 8, 9, 4, 9, 5, 'dark'],
      ['山贼', 'brigand', 8, 6, 4, 27, 11, 0, 6, 7, 6, 2, 5, 'axe'],
      ['守桥剑士', 'soldier', 7, 2, 5, 26, 10, 0, 11, 11, 7, 5, 5, 'sword'],
      ['守桥剑士', 'soldier', 7, 6, 5, 26, 10, 0, 11, 11, 7, 5, 5, 'sword'],
      ['河湾守将·巴洛', 'boss', 10, 4, 7, 40, 13, 0, 10, 8, 13, 6, 4, 'bossaxe'],
    ],
    reinforcements: [],
  },
  {
    id: 2, icon: '🏰', name: '第三章 · 烬原王座', objective: 'boss', par: 7,
    intro: '烬王坐在高台王座上。山道狭窄，援军将至——速战速决，或步步为营。',
    map: [
      '^^..F....F^^',
      '^...#..#...^',
      '..F......F..',
      '.V..F^^F..V.',
      '....^^^^....',
      '..F......F..',
      '.#..F..F..#.',
      '....R..R....',
      '..F.R..R.F..',
    ],
    player: [
      ['艾琳', 'lord',    5, 8, 7, 35, 14, 6, 14, 15, 10, 8, 5, 'sword'],
      ['布兰', 'knight',  4, 7, 7, 41, 15, 2, 9, 8, 17, 5, 4, 'lance'],
      ['希尔', 'archer',  3, 8, 7, 32, 14, 2, 16, 15, 9, 7, 5, 'bow'],
      ['米娅', 'mage',    7, 8, 7, 29, 4, 16, 13, 14, 8, 13, 5, 'fire'],
      ['露娜', 'cleric',  6, 8, 7, 29, 3, 15, 11, 14, 7, 15, 5, 'staff'],
      ['戈登', 'fighter', 7, 7, 7, 40, 17, 2, 11, 13, 10, 5, 5, 'axe'],
      ['菲奥', 'pegasus', 2, 7, 7, 33, 13, 5, 15, 18, 9, 12, 7, 'lance'],
    ],
    enemy: [
      ['禁卫枪兵', 'soldier', 4, 2, 6, 25, 9, 0, 10, 9, 9, 4, 5, 'lance'],
      ['禁卫枪兵', 'soldier', 7, 2, 6, 25, 9, 0, 10, 9, 9, 4, 5, 'lance'],
      ['弓手', 'archer', 4, 1, 6, 20, 8, 0, 13, 11, 5, 4, 5, 'bow'],
      ['弓手', 'archer', 7, 1, 6, 20, 8, 0, 13, 11, 5, 4, 5, 'bow'],
      ['暗法师', 'darkmage', 5, 3, 6, 19, 1, 11, 10, 11, 4, 10, 5, 'dark'],
      ['山贼', 'brigand', 1, 4, 6, 26, 11, 0, 7, 9, 6, 2, 5, 'axe'],
      ['山贼', 'brigand', 10, 4, 6, 26, 11, 0, 7, 9, 6, 2, 5, 'axe'],
      ['剑士', 'soldier', 2, 5, 6, 24, 10, 0, 13, 13, 7, 5, 5, 'sword'],
      ['剑士', 'soldier', 9, 5, 6, 24, 10, 0, 13, 13, 7, 5, 5, 'sword'],
      ['烬王·奥德', 'boss', 5, 1, 9, 44, 14, 2, 14, 12, 15, 11, 5, 'bosssword'],
    ],
    reinforcements: [
      { turn: 3, units: [
        ['援军山贼', 'brigand', 0, 3, 6, 30, 13, 0, 7, 9, 7, 3, 5, 'axe'],
        ['援军山贼', 'brigand', 11, 3, 6, 30, 13, 0, 7, 9, 7, 3, 5, 'axe'],
      ] },
      { turn: 5, units: [
        ['援军暗法师', 'darkmage', 0, 6, 6, 23, 1, 13, 10, 11, 5, 11, 5, 'dark'],
        ['援军弓手', 'archer', 11, 6, 6, 24, 10, 0, 13, 11, 6, 5, 5, 'bow'],
      ] },
    ],
  },
];
