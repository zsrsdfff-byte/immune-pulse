// IMMUNE PULSE v4.0 — Completely Separated Campaign Story Chapters (6)
// vs. Endless Sandbox Organ Maps (6 with Neutral Dual-Use Mechanics!)

export const IMMUNE_AGENTS = [
  {
    id: 'neutrophil',
    name: '中性粒先锋',
    en: 'NEUTROPHIL · 12 μm',
    icon: '🛡️',
    color: '#58f0ff',
    glow: '#27d8ff',
    startWeapon: 'antibody',
    hp: 105,
    speed: 282,
    crit: 0.16,
    pulseCd: 6.4,
    perk: '全能游击 · 多叶核机动免疫，初始【Y型追踪抗体】，清屏波冷却 -18%'
  },
  {
    id: 'tcell',
    name: '杀手T特工',
    en: 'CD8+ T-CELL · 8 μm',
    icon: '⚡',
    color: '#b48eff',
    glow: '#9254ff',
    startWeapon: 'tbeam',
    hp: 88,
    speed: 316,
    crit: 0.30,
    pulseCd: 7.6,
    perk: '极速狙杀 · 初始【穿透激光】+ 30% 高暴击，一炮穿破后排狙击与生物膜'
  },
  {
    id: 'macrophage',
    name: '巨噬泰坦',
    en: 'MACROPHAGE · 22 μm',
    icon: '🔥',
    color: '#ffd466',
    glow: '#ff9d2e',
    startWeapon: 'orbit',
    hp: 155,
    speed: 270,
    crit: 0.16,
    pulseCd: 6.8,
    perk: '近战吞噬者 · 撞脆皮小怪零伤生吞回血！需躲避红线冲锋、毒池与弹幕（重甲 -35%）'
  },
  {
    id: 'nkcell',
    name: 'NK 暗影刺客',
    en: 'NK CELL · 10 μm',
    icon: '🗡️',
    color: '#f0abfc',
    glow: '#e879f9',
    startWeapon: 'lightning',
    hp: 90,
    speed: 326,
    crit: 0.42,
    pulseCd: 6.2,
    unlockRule: { type: 'chapter_or_kills', chapter: 'ch1', kills: 80, label: '通关第 1 章 或 累计歼敌 80 解锁' },
    perk: '闪避刺客 · 42% 超高暴击 + 冲刺冷却 -30% + 对残血/Boss 触发背刺斩杀'
  },
  {
    id: 'plasma',
    name: '浆细胞工程师',
    en: 'PLASMA B-CELL · 14 μm',
    icon: '🏗️',
    color: '#5eead4',
    glow: '#14b8a6',
    startWeapon: 'antibody',
    hp: 112,
    speed: 268,
    crit: 0.16,
    pulseCd: 7.0,
    unlockRule: { type: 'chapter_or_kills', chapter: 'ch2', kills: 180, label: '通关第 2 章 或 累计歼敌 180 解锁' },
    perk: '炮台召唤流 · 每 7 秒自动部署【免疫抗体炮塔】（最多 3 座），持续齐射并吸引小怪仇恨'
  }
];

// ============================================================================
// MODE A: CAMPAIGN CHAPTERS — 《0号病患：危重抢救》6-Chapter Linear Storyline!
// Strictly unlocks sequentially (Ch.1 -> Ch.6), introducing new pathogens step-by-step
// with a dedicated Pre-Stage Clinical Briefing Modal!
// ============================================================================
export const CAMPAIGN_CHAPTERS = [
  {
    id: 'ch1',
    chapterNo: 1,
    mapId: 'lung',
    title: '第 1 章 · 初发咽痛',
    subtitle: '上呼吸道防线 · 链球菌试探',
    patientVital: '体温 37.9°C · 咽部充血 · 轻度咳嗽',
    story: '0号病患淋雨受凉后咽喉肿痛。显微视野内率先现身的是成串排列的【溶血性链球菌】——作为免疫防线第一梯队，立刻肃清链球菌并迎击关底突袭的变异呼吸道病毒！',
    newEnemies: ['strep'],
    roster: ['strep'], // Stage 1 ONLY spawns Streptococci before the Boss!
    bossId: 'boss_omicron',
    bossTime: 48,
    clearDna: 55,
    dnaMult: 1.0,
    diffMult: 0.92,
    stars: '★☆☆☆☆☆'
  },
  {
    id: 'ch2',
    chapterNo: 2,
    mapId: 'artery',
    title: '第 2 章 · 高热骤起',
    subtitle: '主动脉急流 · 病毒与耐药菌入血',
    patientVital: '体温 39.2°C · 心率 116 · 血培养阳性',
    story: '尽管守住了咽喉，但部分病原体突破黏膜进入血液！【甲型流感病毒】借血流高速突袭，披着厚重细胞壁的【MRSA 耐药金葡菌】也在动脉中集结！',
    newEnemies: ['flu', 'mrsa'],
    roster: ['strep', 'flu', 'mrsa'],
    bossId: 'boss_mrsa',
    bossTime: 60,
    clearDna: 75,
    dnaMult: 1.12,
    diffMult: 1.08,
    stars: '★★☆☆☆☆'
  },
  {
    id: 'ch3',
    chapterNo: 3,
    mapId: 'gut',
    title: '第 3 章 · 菌群紊乱',
    subtitle: '肠道迷宫 · 毒液远程与酸池封锁',
    patientVital: '体温 38.8°C · 剧烈腹痛 · 菌群失调',
    story: '广谱抗生素意外削弱了肠道有益菌，机会致病菌趁虚而入！带鞭毛的【绿脓毒液射手】在远处持续冷枪，【炭疽腐蚀毒囊】阵亡后会留下剧毒酸池——切忌站桩！',
    newEnemies: ['spitter', 'bomber'],
    roster: ['strep', 'flu', 'spitter', 'bomber'],
    bossId: 'boss_cdiff',
    bossTime: 68,
    clearDna: 95,
    dnaMult: 1.24,
    diffMult: 1.24,
    stars: '★★★☆☆☆'
  },
  {
    id: 'ch4',
    chapterNo: 4,
    mapId: 'liver',
    title: '第 4 章 · 内脏告急',
    subtitle: '肝窦熔炉 · 生物膜堡垒与芽孢',
    patientVital: '转氨酶飙升 · 肝区叩痛 · 脓毒倾向',
    story: '病原体顺门静脉攻入肝脏解毒核心！【生物膜护盾菌】开始搭建黏液堡垒给队友源源不断回血，【产毒自爆芽孢】死后会炸出五向毒弹，必须优先点杀后排！',
    newEnemies: ['healer', 'spore'],
    roster: ['mrsa', 'spitter', 'bomber', 'healer', 'spore'],
    bossId: 'boss_aspergillus',
    bossTime: 75,
    clearDna: 120,
    dnaMult: 1.36,
    diffMult: 1.38,
    stars: '★★★★☆☆'
  },
  {
    id: 'ch5',
    chapterNo: 5,
    mapId: 'brain',
    title: '第 5 章 · 意识模糊',
    subtitle: '血脑屏障 · 神经红线突袭',
    patientVital: '剧烈头痛 · 颈项强直 · 嗜睡预警',
    story: '最危险的警报拉响：病原体正试图撬开血脑屏障！拖着肌动蛋白彗尾的【李斯特冲锋菌】与超远距【逆转录穿刺毒】会拉出猩红预警线——看准红线立刻直角侧闪！',
    newEnemies: ['charger', 'sniper'],
    roster: ['flu', 'mrsa', 'charger', 'sniper', 'healer'],
    bossId: 'boss_meningo',
    bossTime: 82,
    clearDna: 155,
    dnaMult: 1.5,
    diffMult: 1.54,
    stars: '★★★★★☆'
  },
  {
    id: 'ch6',
    chapterNo: 6,
    mapId: 'marrow',
    title: '第 6 章 · 终局抢救',
    subtitle: '骨髓造血核心 · 癌变母巢总攻',
    patientVital: 'ICU 极危警报 · 全血细胞告急 · 最终防线',
    story: '在持续炎症风暴的刺激下，骨髓深处竟爆发了畸形增殖的【异变分裂瘤】与【终极癌变母巢】！全系病原体倾巢出动——守住人体最后的造血圣殿，救回 0号病患！',
    newEnemies: ['tumor'],
    roster: ['mrsa', 'spore', 'tumor', 'spitter', 'charger', 'bomber', 'healer', 'sniper'],
    bossId: 'boss_carcinoma',
    bossTime: 90,
    clearDna: 240,
    dnaMult: 1.75,
    diffMult: 1.72,
    stars: '★★★★★★'
  }
];

// ============================================================================
// MODE B: ENDLESS SANDBOX ORGAN MAPS — All 6 Open Freely!
// Each map has its own visual architecture, authentic organ pathogen ecosystem,
// and a NEUTRAL DUAL-USE MAP MECHANIC that BOTH player AND enemies can exploit!
// ============================================================================
export const ENDLESS_MAPS = [
  {
    id: 'lung',
    name: '肺泡富氧海',
    en: 'ALVEOLAR SEA',
    icon: '🫁',
    ecosystemLabel: '常见生态：链球菌 · 流感 · MRSA · 芽孢',
    roster: ['strep', 'flu', 'mrsa', 'spore', 'spitter'],
    neutralName: '⚖️ 富氧脉冲气囊 (O2)',
    neutralDesc: '【敌我争夺】玩家撞破回血 +8 并炸出冲击波；病原体抢先吃到会回血 25% 并进入 4s 有氧狂化加速！',
    dnaMult: 1.05,
    bgCenter: [10, 44, 62],
    bgMid: '#072233',
    bgEdge: '#030d16',
    wallColor: '56, 189, 248',
    accent: '#58f0ff'
  },
  {
    id: 'artery',
    name: '主动脉激流峡谷',
    en: 'AORTA RAPIDS',
    icon: '❤️',
    ecosystemLabel: '常见生态：MRSA · 李斯特冲锋 · 绿脓 · 流感',
    roster: ['strep', 'flu', 'mrsa', 'charger', 'spitter'],
    neutralName: '⚖️ 双向高压湍流带',
    neutralDesc: '【敌我共用】上下两条发光动脉激流带，敌我顺流皆获 +45% 极速冲刺、逆流减速 25%，风筝与追杀利器！',
    dnaMult: 1.15,
    bgCenter: [54, 10, 24],
    bgMid: '#21050f',
    bgEdge: '#0c0105',
    wallColor: '244, 63, 94',
    accent: '#fb7185'
  },
  {
    id: 'gut',
    name: '肠道微生态迷宫',
    en: 'GUT LABYRINTH',
    icon: '🧪',
    ecosystemLabel: '常见生态：绿脓毒液 · 炭疽毒囊 · 生物膜 · 链球菌',
    roster: ['strep', 'spitter', 'bomber', 'healer', 'spore'],
    neutralName: '⚖️ 营养黏液滴 (NUTRIENT)',
    neutralDesc: '【敌我争夺】玩家吃掉获 4s 代谢狂热（攻速 +35%）；病原体抢吃会瞬间膨大回血并增伤 +30%！',
    dnaMult: 1.25,
    bgCenter: [12, 50, 32],
    bgMid: '#072618',
    bgEdge: '#030f0a',
    wallColor: '52, 211, 153',
    accent: '#34d399'
  },
  {
    id: 'liver',
    name: '肝窦解毒熔炉',
    en: 'HEPATIC FURNACE',
    icon: '🩸',
    ecosystemLabel: '常见生态：炭疽毒囊 · 生物膜 · 芽孢 · MRSA',
    roster: ['mrsa', 'bomber', 'healer', 'spore', 'charger'],
    neutralName: '⚖️ 双座肝酶解毒泉眼',
    neutralDesc: '【双刃回血泉】充能期敌我站在泉眼内均持续回血；每 12s 喷发净化波清空周边毒池与敌弹！',
    dnaMult: 1.35,
    bgCenter: [58, 34, 10],
    bgMid: '#281505',
    bgEdge: '#100702',
    wallColor: '245, 158, 11',
    accent: '#fbbf24'
  },
  {
    id: 'brain',
    name: '血脑屏障星网',
    en: 'NEURAL NEXUS',
    icon: '🧠',
    ecosystemLabel: '常见生态：李斯特冲锋 · 逆转录狙击 · 生物膜 · 流感',
    roster: ['flu', 'charger', 'sniper', 'healer', 'spitter'],
    neutralName: '⚖️ 神经突触高压节点',
    neutralDesc: '【生物电过载】玩家踩中获 2.5s 闪电加速；病原体经过同样吸收生物电进入 3s 突触过载狂飙！',
    dnaMult: 1.48,
    bgCenter: [36, 14, 62],
    bgMid: '#1a092e',
    bgEdge: '#090314',
    wallColor: '168, 85, 247',
    accent: '#c084fc'
  },
  {
    id: 'marrow',
    name: '骨髓造血熔核',
    en: 'MARROW CORE',
    icon: '☢️',
    ecosystemLabel: '常见生态：异变分裂瘤 · 狙击 · 冲锋 · 全系精锐',
    roster: ['tumor', 'mrsa', 'charger', 'sniper', 'bomber', 'healer', 'spore'],
    neutralName: '⚖️ 中央造血增殖光环',
    neutralDesc: '【中心阵地战】玩家立于金色光环内全伤 +30%、经验 +25%；敌人踏入同样受因子刺激提速增伤 +25%！',
    dnaMult: 1.65,
    bgCenter: [62, 10, 32],
    bgMid: '#260414',
    bgEdge: '#0d0107',
    wallColor: '244, 63, 94',
    accent: '#f43f5e'
  }
];

export const ENEMY_SPECS = {
  strep:   { id: 'strep',   name: '溶血性链球菌', role: '链状群袭', r: 12, hp: 22,  spd: 90,  dmg: 9,  xp: 5,  color: '#4ade80', glow: '#22c55e' },
  flu:     { id: 'flu',     name: '甲型流感病毒', role: '高速突袭', r: 13, hp: 28,  spd: 136, dmg: 12, xp: 7,  color: '#fb567c', glow: '#ff1f52' },
  mrsa:    { id: 'mrsa',    name: 'MRSA 耐药菌',  role: '葡萄重甲', r: 19, hp: 92,  spd: 68,  dmg: 16, xp: 17, color: '#fbbf24', glow: '#f59e0b' },
  spore:   { id: 'spore',   name: '产毒自爆芽孢', role: '亡语弹幕', r: 15, hp: 46,  spd: 94,  dmg: 13, xp: 13, color: '#c084fc', glow: '#a855f7' },
  tumor:   { id: 'tumor',   name: '异变分裂瘤',   role: '有丝分裂', r: 22, hp: 112, spd: 58,  dmg: 16, xp: 20, color: '#f472b6', glow: '#db2777' },
  spitter: { id: 'spitter', name: '绿脓毒液射手', role: '鞭毛远程', r: 15, hp: 48,  spd: 86,  dmg: 12, xp: 14, color: '#84ff4f', glow: '#22c55e', keepDist: 255, shootCd: 2.35 },
  charger: { id: 'charger', name: '李斯特冲锋菌', role: '彗尾猛冲', r: 15, hp: 58,  spd: 92,  dmg: 18, xp: 16, color: '#fb923c', glow: '#f97316', chargeRange: 295, chargeCd: 3.3 },
  bomber:  { id: 'bomber',  name: '炭疽腐蚀毒囊', role: '荚膜酸池', r: 16, hp: 54,  spd: 102, dmg: 14, xp: 15, color: '#a3e635', glow: '#65a30d', poolRadius: 68 },
  healer:  { id: 'healer',  name: '生物膜护盾菌', role: '群体回血', r: 16, hp: 64,  spd: 76,  dmg: 11, xp: 18, color: '#38bdf8', glow: '#0284c7', healRange: 170, healCd: 1.9 },
  sniper:  { id: 'sniper',  name: '逆转录穿刺毒', role: '超远狙击', r: 14, hp: 52,  spd: 82,  dmg: 16, xp: 18, color: '#fb7185', glow: '#e11d48', keepDist: 330, snipeCd: 3.1 }
};

export const BOSS_SPECS = {
  boss_omicron:     { id: 'boss_omicron',     name: '变异刺突巨兽 · OMICRON',    shortName: '变异刺突巨兽',   r: 44, hp: 1140, spd: 76, dmg: 22, xp: 120, dna: 35, color: '#ff2a5f', glow: '#ff0044', pattern: 'fan_summon' },
  boss_mrsa:        { id: 'boss_mrsa',        name: '超级耐药菌王 · MRSA ALPHA', shortName: '超级耐药菌王',   r: 45, hp: 1500, spd: 70, dmg: 25, xp: 140, dna: 45, color: '#fbbf24', glow: '#f59e0b', pattern: 'spiral_charge' },
  boss_cdiff:       { id: 'boss_cdiff',       name: '难辨梭菌母体 · C. DIFF',    shortName: '难辨梭菌母体',   r: 48, hp: 1860, spd: 64, dmg: 24, xp: 160, dna: 55, color: '#4ade80', glow: '#16a34a', pattern: 'toxic_bombard' },
  boss_aspergillus: { id: 'boss_aspergillus', name: '侵袭性曲霉巨擘 · ASPERGILLUS', shortName: '侵袭性曲霉巨擘', r: 48, hp: 2260, spd: 68, dmg: 26, xp: 180, dna: 65, color: '#fbbf24', glow: '#d97706', pattern: 'cross_barrage' },
  boss_meningo:     { id: 'boss_meningo',     name: '脑膜炎双球菌君主 · MENINGO', shortName: '脑膜炎双球菌君主', r: 46, hp: 2700, spd: 86, dmg: 28, xp: 200, dna: 80, color: '#c084fc', glow: '#9333ea', pattern: 'triple_dash' },
  boss_carcinoma:   { id: 'boss_carcinoma',   name: '终极癌变母巢 · CARCINOMA',   shortName: '终极癌变母巢',   r: 56, hp: 3480, spd: 72, dmg: 30, xp: 260, dna: 110, color: '#f43f5e', glow: '#be123c', pattern: 'enrage_apocalypse' }
};

export const BOSS_ROTATION = ['boss_omicron', 'boss_mrsa', 'boss_cdiff', 'boss_aspergillus', 'boss_meningo', 'boss_carcinoma'];

export const UPGRADE_POOL = [
  {
    id: 'antibody', icon: '🎯', name: 'Y型追踪抗体', kind: 'weapon', maxLv: 5,
    statLine: (lv) => lv === 0 ? '自动追踪抗体 ×1' : `齐射 +1 · 伤害 +25%`,
    synergyTag: '联动：搭【杀手T激光】→ 调理素标记',
    desc: (lv) => lv === 0 ? '自动追踪最近敌人' : `Lv.${lv + 1} · 搭攻速可超武`
  },
  {
    id: 'orbit', icon: '🛡️', name: '环绕巨噬卫队', kind: 'weapon', maxLv: 5,
    statLine: (lv) => lv === 0 ? '环绕护盾 ×2' : `护盾 +1 · 旋转提速`,
    synergyTag: '超武：搭【干细胞再生】→ 恒星光环',
    desc: (lv) => lv === 0 ? '高速旋转撞碎贴脸怪' : `Lv.${lv + 1} · 搭再生可超武`
  },
  {
    id: 'tbeam', icon: '⚡', name: '杀手T细胞激光', kind: 'weapon', maxLv: 5,
    statLine: (lv) => lv === 0 ? '穿透直线死光' : `光束增粗 · 暴伤提升`,
    synergyTag: '联动：搭【追踪抗体】→ 调理素标记',
    desc: (lv) => lv === 0 ? '瞬间穿透整排病原体' : `Lv.${lv + 1} · 搭磁吸可超武`
  },
  {
    id: 'lightning', icon: '🌩️', name: '补体连锁闪电', kind: 'weapon', maxLv: 5,
    statLine: (lv) => lv === 0 ? '弹射 5 目标电弧' : `弹射 +2 · 伤害 +30%`,
    synergyTag: '联动：搭【冰霜新星】→ 超导脆裂',
    desc: (lv) => lv === 0 ? '高压电弧连续跳劈' : `Lv.${lv + 1} · 搭冰霜触发冰爆`
  },
  {
    id: 'frost', icon: '❄️', name: '干扰素冰霜新星', kind: 'weapon', maxLv: 5,
    statLine: (lv) => lv === 0 ? '扩散冰环减速 58%' : `半径 +28 · 冻结延长`,
    synergyTag: '联动：搭【连锁闪电】→ 超导脆裂',
    desc: (lv) => lv === 0 ? '冻结并减速周边敌群' : `Lv.${lv + 1} · 搭闪电触发冰爆`
  },
  {
    id: 'nova', icon: '🔥', name: '细胞因子烈焰环', kind: 'weapon', maxLv: 5,
    statLine: (lv) => lv === 0 ? '击退灼烧冲击波' : `半径 +24 · 灼烧增伤`,
    synergyTag: '联动：搭【抗生素空袭】→ 热休克溶菌',
    desc: (lv) => lv === 0 ? '击退并挂灼烧状态' : `Lv.${lv + 1} · 搭空袭触发斩杀`
  },
  {
    id: 'antibiotic', icon: '💊', name: '广谱抗生素空袭', kind: 'weapon', maxLv: 5,
    statLine: (lv) => lv === 0 ? '范围等离子轰炸' : `空袭枚数 +1 · 范围扩大`,
    synergyTag: '联动：搭【烈焰环】→ 热休克溶菌',
    desc: (lv) => lv === 0 ? '定点重创耐药菌群' : `Lv.${lv + 1} · 搭烈焰可超武`
  },
  {
    id: 'magnet', icon: '🧲', name: '趋化因子强磁吸', kind: 'passive', maxLv: 4,
    statLine: () => '吸附 +48 · 移速 +12%',
    synergyTag: '超武组件：【杀手T激光】',
    desc: () => '高机动抢晶走位核心'
  },
  {
    id: 'haste', icon: '⏩', name: '免疫狂暴攻速', kind: 'passive', maxLv: 4,
    statLine: () => '射速 +15% · 暴击 +7%',
    synergyTag: '超武组件：【Y型追踪抗体】',
    desc: () => '全局输出频率倍增'
  },
  {
    id: 'regen', icon: '❤️', name: '干细胞修复再生', kind: 'passive', maxLv: 4,
    statLine: () => '生命 +22 · 瞬回 +28',
    synergyTag: '超武组件：【环绕巨噬卫队】',
    desc: () => '持久续航与容错保障'
  }
];

// 3 Elemental Immune Chemical Reactions (Dual-Weapon Synergies!)
export const SYNERGIES = [
  { id: 'superconduct', reqA: 'frost',    reqB: 'lightning',  color: '#67e8f9', name: '超导脆裂',   desc: '闪电命中冰冻目标引爆 95px 冰晶震荡（2.4× 伤害）' },
  { id: 'heatshock',    reqA: 'nova',     reqB: 'antibiotic', color: '#fb923c', name: '热休克溶菌', desc: '空袭命中灼烧敌人直接斩杀 22% 残血（Boss +60% 爆伤）' },
  { id: 'opsonize',     reqA: 'antibody', reqB: 'tbeam',      color: '#fde047', name: '调理素标记', desc: '抗体挂标记，激光穿透标记目标必出 2.2× 超级暴击' }
];

// 6 Risk/Reward Mutation Relics (Dropped from Bosses & Inflamed Lesion Chests!)
export const MUTATION_RELICS = [
  { id: 'glass_cannon',    icon: '💥', name: '玻璃大炮基因', statLine: '全伤 +65%',       tradeoff: '代价：最大生命 -35%' },
  { id: 'blood_frenzy',    icon: '🩸', name: '嗜血连杀突变', statLine: '每 10 连杀回 +12HP', tradeoff: '代价：关闭自然回血' },
  { id: 'turret_focus',    icon: '🎯', name: '凝神超载核心', statLine: '静止 0.7s 攻速 +95%', tradeoff: '高风险定点赌爆发' },
  { id: 'graze_overclock', icon: '⚡', name: '神经反射超频', statLine: '闪避CD -35% · 擦弹×2', tradeoff: '极限微操高手神器' },
  { id: 'giant_slayer',    icon: '👑', name: '巨噬克星蛋白', statLine: '精英/Boss 伤 +50%', tradeoff: '暴击倍率升至 2.1×' },
  { id: 'vampiric_fever',  icon: '🔥', name: '狂热虹吸细胞', statLine: '狂热回 25% 血 · +3s', tradeoff: '越战越勇续航核心' }
];

export const SUPER_EVOLUTIONS = [
  { id: 'evo_antibody',   reqWeapon: 'antibody',   reqPassive: 'haste',  icon: '🌟', name: '【超武】单克隆暴雨分裂弹', desc: 'Y型抗体进化为紫金风暴！每次命中分裂出 3 枚追踪微抗体，清场利器！' },
  { id: 'evo_orbit',      reqWeapon: 'orbit',      reqPassive: 'regen',  icon: '☀️', name: '【超武】吞噬者恒星激光环', desc: '8 颗炽金巨噬恒星激光首尾相连，高速旋转绞杀并概率吸血！' },
  { id: 'evo_tbeam',      reqWeapon: 'tbeam',      reqPassive: 'magnet', icon: '💠', name: '【超武】穿刺棱镜三联炮',   desc: '杀手T激光进化为扇形 3 道炽白穿透光束齐射，瞬间贯通后排！' },
  { id: 'evo_antibiotic', reqWeapon: 'antibiotic', reqPassive: 'nova',   icon: '☢️', name: '【超武】碳青霉烯等离子天罚', desc: '抗生素空袭落地留下 4 秒荧光蓝等离子力场，踏入敌人持续融化！' }
];

export const DNA_META_UPGRADES = [
  { id: 'meta_hp',     icon: '❤️', name: '细胞膜强化',   maxLv: 5, baseCost: 30, desc: '永久初始最大生命 +15 / 级' },
  { id: 'meta_dmg',    icon: '⚔️', name: '基因杀伤增幅', maxLv: 5, baseCost: 35, desc: '永久全武器基础伤害 +10% / 级' },
  { id: 'meta_spd',    icon: '💨', name: '线粒体超频',   maxLv: 5, baseCost: 30, desc: '永久移动速度 +6% / 级' },
  { id: 'meta_magnet', icon: '🧲', name: '全域趋化磁力', maxLv: 5, baseCost: 25, desc: '永久结晶吸取范围 +18% / 级' }
];
