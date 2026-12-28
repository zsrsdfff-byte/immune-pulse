// IMMUNE PULSE v2.0 — Playable Immune Agents, 3 Organ Arenas, 10 Upgrades,
// 4 Legendary Super-Weapon Evolutions & Permanent DNA Lab Meta-Progression!

export const IMMUNE_AGENTS = [
  {
    id: 'neutrophil',
    name: '中性粒先锋',
    en: 'NEUTROPHIL',
    icon: '🛡️',
    color: '#58f0ff',
    glow: '#27d8ff',
    startWeapon: 'antibody',
    hp: 100,
    speed: 278,
    crit: 0.16,
    pulseCd: 6.2,
    perk: '全能均衡 · 初始【Y型追踪抗体】，清屏波冷却 -20%'
  },
  {
    id: 'tcell',
    name: '杀手T特工',
    en: 'KILLER T-CELL',
    icon: '⚡',
    color: '#b48eff',
    glow: '#9254ff',
    startWeapon: 'tbeam',
    hp: 85,
    speed: 312,
    crit: 0.32,
    pulseCd: 7.5,
    perk: '极速暴击 · 初始【穿透激光】+ 32% 高暴击，一炮穿满屏'
  },
  {
    id: 'macrophage',
    name: '巨噬泰坦',
    en: 'MACROPHAGE',
    icon: '🔥',
    color: '#ffd466',
    glow: '#ff9d2e',
    startWeapon: 'orbit',
    hp: 160,
    speed: 274,
    crit: 0.18,
    pulseCd: 6.5,
    perk: '近战吞噬推土机 · 撞普通细菌零伤直接生吞回血！越吃越快，重甲减伤 40%'
  }
];

export const ORGAN_STAGES = [
  {
    id: 'artery',
    name: '主动脉高速通道',
    en: 'AORTA STREAM',
    icon: '❤️',
    desc: '深红血流战场，视差红细胞随心跳脉冲奔流，节奏均衡最解压',
    bgCenter: [48, 8, 22],
    bgMid: '#1d040c',
    bgEdge: '#0b0105',
    wallColor: '175, 22, 54',
    accent: '#ff4769'
  },
  {
    id: 'lung',
    name: '肺泡荧光氧场',
    en: 'ALVEOLAR NEXUS',
    icon: '🫁',
    desc: '冰蓝深海氧场！碰碎漂浮的【发光氧气泡】可回血 +6 并炸出氧自由基冲击波！',
    bgCenter: [10, 44, 58],
    bgMid: '#072230',
    bgEdge: '#030e16',
    wallColor: '48, 206, 232',
    accent: '#58f0ff'
  },
  {
    id: 'brain',
    name: '血脑屏障深渊',
    en: 'NEURAL BARRIER',
    icon: '🧠',
    desc: '暗紫电弧神经网络！高难度高收益：病原体更狂暴，但基因点数与结晶收益 ×1.4 倍！',
    bgCenter: [34, 14, 58],
    bgMid: '#19092b',
    bgEdge: '#090312',
    wallColor: '168, 85, 247',
    accent: '#c278ff'
  }
];

export const UPGRADE_POOL = [
  {
    id: 'antibody',
    icon: '🎯',
    name: 'Y型追踪抗体',
    kind: 'weapon',
    maxLv: 5,
    desc: (lv) => lv === 0
      ? '发射自动拐弯追踪敌人的高亮 Y 型抗体导弹'
      : `齐射数 +1、追踪加速与伤害提升（Lv.${lv + 1} · 搭攻速可超武进化）`
  },
  {
    id: 'orbit',
    icon: '🛡️',
    name: '环绕巨噬卫队',
    kind: 'weapon',
    maxLv: 5,
    desc: (lv) => lv === 0
      ? '召唤 2 颗发光巨噬细胞绕体高速旋转，撞碎贴脸病毒'
      : `环绕数量 +1、旋转加速与击退增强（Lv.${lv + 1} · 搭再生可超武进化）`
  },
  {
    id: 'tbeam',
    icon: '⚡',
    name: '杀手T细胞激光',
    kind: 'weapon',
    maxLv: 5,
    desc: (lv) => lv === 0
      ? '周期发射炽白电弧射线，瞬间穿透一整排病原体'
      : `光束增粗、冷却缩短且暴击伤害暴涨（Lv.${lv + 1} · 搭磁吸可超武进化）`
  },
  {
    id: 'lightning',
    icon: '🌩️',
    name: '补体连锁闪电',
    kind: 'weapon',
    maxLv: 5,
    desc: (lv) => lv === 0
      ? '释放高压免疫电弧，在附近 4 个病原体间连续弹射劈斩'
      : `弹射目标 +2、连锁伤害与电弧范围大幅提升（Lv.${lv + 1}）`
  },
  {
    id: 'frost',
    icon: '❄️',
    name: '干扰素冰霜新星',
    kind: 'weapon',
    maxLv: 5,
    desc: (lv) => lv === 0
      ? '向四周扩散冰蓝干扰素寒环，大幅冻结减速敌群并造成脆裂伤害'
      : `冰环半径扩大、冻结时间延长且寒霜伤害提升（Lv.${lv + 1}）`
  },
  {
    id: 'nova',
    icon: '🔥',
    name: '细胞因子烈焰环',
    kind: 'weapon',
    maxLv: 5,
    desc: (lv) => lv === 0
      ? '周期性爆发炽金冲击波，强力击退并灼烧近身敌群'
      : `烈焰半径扩大、击退与灼烧爆发力提升（Lv.${lv + 1}）`
  },
  {
    id: 'antibiotic',
    icon: '💊',
    name: '广谱抗生素空袭',
    kind: 'weapon',
    maxLv: 5,
    desc: (lv) => lv === 0
      ? '精准锁定敌群最密处空降荧光蓝等离子轰炸，重创耐药菌'
      : `空袭枚数 +1、爆破范围提升（Lv.${lv + 1} · 搭烈焰环可超武进化）`
  },
  {
    id: 'magnet',
    icon: '🧲',
    name: '趋化因子强磁吸',
    kind: 'passive',
    maxLv: 4,
    desc: () => '大幅扩大结晶吸附半径 +14% 移速（超武合成组件：杀手T激光）'
  },
  {
    id: 'haste',
    icon: '⏩',
    name: '免疫狂暴攻速',
    kind: 'passive',
    maxLv: 4,
    desc: () => '全武器发射频率 +18%、暴击率 +8%（超武合成组件：Y型抗体）'
  },
  {
    id: 'regen',
    icon: '❤️',
    name: '干细胞修复再生',
    kind: 'passive',
    maxLv: 4,
    desc: () => '立刻回血 +35、生命上限 +25 并持续再生（超武合成组件：巨噬卫队）'
  }
];

// 4 Legendary Super-Weapon Evolutions (Trigger when Weapon >= Lv.3 + Matching Passive >= Lv.1!)
export const SUPER_EVOLUTIONS = [
  {
    id: 'evo_antibody',
    reqWeapon: 'antibody',
    reqPassive: 'haste',
    icon: '🌟',
    name: '【超武】单克隆暴雨分裂弹',
    desc: 'Y型抗体进化为紫金双色风暴！每次命中引爆分裂出 3 枚次级追踪微抗体，满屏弹幕清场！'
  },
  {
    id: 'evo_orbit',
    reqWeapon: 'orbit',
    reqPassive: 'regen',
    icon: '☀️',
    name: '【超武】吞噬者恒星激光环',
    desc: '8 颗炽金巨噬恒星以能量射线首尾相连，化为高速旋转的黄金割草光轮并每次击杀吸血！'
  },
  {
    id: 'evo_tbeam',
    reqWeapon: 'tbeam',
    reqPassive: 'magnet',
    icon: '💠',
    name: '【超武】穿刺棱镜三联炮',
    desc: '杀手T激光进化为扇形 3 道炽白超粗穿透光束齐射，瞬间蒸发整片血管的耐药菌群！'
  },
  {
    id: 'evo_antibiotic',
    reqWeapon: 'antibiotic',
    reqPassive: 'nova',
    icon: '☢️',
    name: '【超武】碳青霉烯等离子天罚',
    desc: '抗生素空袭落地留下持续 4 秒的荧光蓝等离子力场，踏入其中的一切病毒持续融化！'
  }
];

export const DNA_META_UPGRADES = [
  { id: 'meta_hp',     icon: '❤️', name: '细胞膜强化',   maxLv: 5, baseCost: 25, desc: '永久初始最大生命 +15 / 级' },
  { id: 'meta_dmg',    icon: '⚔️', name: '基因杀伤增幅', maxLv: 5, baseCost: 30, desc: '永久全武器基础伤害 +12% / 级' },
  { id: 'meta_spd',    icon: '💨', name: '线粒体超频',   maxLv: 5, baseCost: 25, desc: '永久移动速度 +7% / 级' },
  { id: 'meta_magnet', icon: '🧲', name: '全域趋化磁力', maxLv: 5, baseCost: 20, desc: '永久结晶吸取范围 +20% / 级' }
];
