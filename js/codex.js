// IMMUNE PULSE v5.0 — Unified Dark-Field Microscopy Atlas Data
// Every entry links directly to sprites.js (Real Morphology === Game Model === 220px Codex Stage!)

export const CODEX_AGENTS = [
  {
    id: 'neutrophil',
    scale: '12 μm',
    morph: '多叶状细胞核（3~4 叶以染色质细丝相连）',
    name: '中性粒先锋 · Neutrophil',
    badge: '先天免疫第一梯队',
    stats: { mobility: 4, firepower: 3, survival: 4 },
    gameTip: '机动均衡、清屏波冷却短；面对红线冲锋与毒池时容错率最高。',
    science: '占人类白细胞 50%~70%，感染发生数分钟内即借趋化作用游走至病灶，通过吞噬、呼吸爆发及撒出中性粒细胞胞外诱捕网（NETs）迅速围剿细菌。'
  },
  {
    id: 'tcell',
    scale: '8 μm',
    morph: '大圆深染淋巴细胞核 + 表面 TCR 受体 + 穿孔素颗粒',
    name: '杀手T特工 · CD8+ T-Cell',
    badge: '适应性精准狙杀',
    stats: { mobility: 5, firepower: 5, survival: 2 },
    gameTip: '移速极快、30% 高暴击，穿透激光可直接打穿前排肉盾，优先清理远程射手与生物膜菌。',
    science: '识别 MHC-I 类分子呈递的病毒或肿瘤异常抗原后，精准释放“穿孔素”打孔并注入“颗粒酶”，诱导靶细胞程序性凋亡。'
  },
  {
    id: 'macrophage',
    scale: '22 μm',
    morph: '巨大变形虫伪足 + 肾形细胞核 + 溶酶体消化泡',
    name: '巨噬泰坦 · Macrophage',
    badge: '近战吞噬清道夫',
    stats: { mobility: 3, firepower: 4, survival: 5 },
    gameTip: '撞向普通脆皮细菌零伤直接生吞回血！但冲锋菌红线猛冲、地面酸池与敌方弹幕仍会造成伤害。',
    science: '由单核细胞迁入组织分化而成，伸出灵活伪足将整颗细菌包裹进吞噬体，再与充满酸性水解酶的溶酶体融合消化，并呈递抗原激活后续免疫。'
  },
  {
    id: 'nkcell',
    scale: '10 μm',
    morph: '大颗粒淋巴细胞 + 双月牙穿孔素刃 + 嗜天青杀伤颗粒',
    name: 'NK 暗影刺客 · NK Cell',
    badge: '先天细胞毒斩杀者',
    stats: { mobility: 5, firepower: 5, survival: 3 },
    gameTip: '42% 恐怖暴击 + 冲刺冷却 -30%！专克 Boss 与残血目标（低于 40% 血量触发 +45% 斩杀伤）。',
    science: '自然杀伤细胞无需预先致敏即可识别“丢失 MHC-I 自我标志”的癌变细胞或病毒感染细胞，是人体抵抗肿瘤逃逸的第一道暗夜防线。'
  },
  {
    id: 'plasma',
    scale: '14 μm',
    morph: '偏心“车轮状”染色质核 + 同心圆粗面内质网（抗体工厂）',
    name: '浆细胞工程师 · Plasma B-Cell',
    badge: '体液免疫炮台师',
    stats: { mobility: 3, firepower: 4, survival: 4 },
    gameTip: '每 7 秒部署 1 座【免疫抗体炮塔】（上限 3 座），持续齐射并吸引小怪仇恨，轻松阵地防守！',
    science: 'B 淋巴细胞受抗原激活后终末分化而成，胞内塞满发达的粗面内质网，每秒可分泌数千枚 Y 型特异性免疫球蛋白（抗体）中和病原体。'
  }
];

export const CODEX_ENEMIES = [
  {
    id: 'strep', scale: '1.0 μm / 链', morph: '成串珠链状排列的革兰阳性球菌',
    name: '溶血性链球菌', latin: 'Streptococcus pyogenes', threat: '★☆☆☆☆',
    stats: { speed: 2, threat: 1, armor: 1 },
    tactic: '成群游动贴脸的基础先锋，巨噬细胞可直接撞入生吞回血。',
    science: '镜下呈典型串珠状长链排列，常引起急性咽炎、扁桃体炎与猩红热，是上呼吸道最常见的化脓性致病菌。'
  },
  {
    id: 'flu', scale: '110 nm', morph: '球形脂质包膜 + 蘑菇状 HA/NA 糖蛋白刺突 + 螺旋 RNA',
    name: '甲型流感病毒', latin: 'Influenza A Virus', threat: '★★☆☆☆',
    stats: { speed: 5, threat: 2, armor: 1 },
    tactic: '移速极快、善于合围，配合干扰素冰霜新星或穿透激光成排清理。',
    science: '包膜单链分节段 RNA 病毒，表面密布血凝素（HA）与神经氨酸酶（NA）刺突，极易变异引发季节性大流行。'
  },
  {
    id: 'mrsa', scale: '1.2 μm / 团', morph: '葡萄串状金黄色菌团 + 增厚耐药肽聚糖壁',
    name: 'MRSA 耐药菌', latin: 'Methicillin-Resistant S. aureus', threat: '★★★☆☆',
    stats: { speed: 2, threat: 3, armor: 5 },
    tactic: '高血量重甲前排，建议用广谱抗生素空袭或高暴击穿透激光破防。',
    science: '金黄色葡萄球菌因多平面分裂聚成“葡萄串”状而得名；获得 mecA 基因后对几乎全部 β-内酰胺类抗生素产生耐药。'
  },
  {
    id: 'spitter', scale: '2.5 μm', morph: '荧光绿杆状菌体 + 尾部摆动单极鞭毛',
    name: '绿脓毒液射手', latin: 'Pseudomonas aeruginosa', threat: '★★★★☆',
    stats: { speed: 3, threat: 4, armor: 2 },
    tactic: '停在 250px 外持续连射毒液弹！绝不能站着不动，要蛇皮走位切入击杀。',
    science: '铜绿假单胞菌借助尾部极生鞭毛灵活游动，并分泌绿脓菌素与外毒素 A，是重症肺部与肠道机会性感染常客。'
  },
  {
    id: 'bomber', scale: '4.0 μm', morph: '方头竹节状杆菌 + 厚重多聚谷氨酸抗吞噬荚膜',
    name: '炭疽腐蚀毒囊', latin: 'Bacillus anthracis', threat: '★★★★☆',
    stats: { speed: 3, threat: 4, armor: 2 },
    tactic: '近身或死亡后炸开持续 4.6s 的剧毒酸池！踩中会高速扣血，立刻撤离。',
    science: '两端平截呈竹节状排列的大杆菌，外裹抗吞噬荚膜，释放致死因子与水肿因子导致局部组织强烈坏死。'
  },
  {
    id: 'healer', scale: '15 μm 菌落', morph: '半透明多糖黏液基质穹顶包裹微菌落',
    name: '生物膜护盾菌', latin: 'Biofilm Matrix Colony', threat: '★★★★☆',
    stats: { speed: 2, threat: 4, armor: 4 },
    tactic: '不断向周围队友发射青蓝治疗光束并套 35% 减伤盾，必须第一时间集火点杀！',
    science: '细菌分泌胞外多糖（EPS）构筑黏液“生物膜堡垒”，可将抗生素渗透效率与免疫清除能力降低数十倍。'
  },
  {
    id: 'spore', scale: '1.5 μm', morph: '椭圆形双层折光厚壁芽孢 + 紫毒核心',
    name: '产毒自爆芽孢', latin: 'Toxigenic Endospore', threat: '★★★☆☆',
    stats: { speed: 3, threat: 3, armor: 3 },
    tactic: '死亡瞬间向 5 个方向炸出紫色毒弹，近身击杀后立即侧移错开弹道。',
    science: '细菌在逆境下形成的休眠厚壁结构，具极强耐热耐药性，萌发后迅速释放大量外毒素破坏宿主膜结构。'
  },
  {
    id: 'charger', scale: '1.8 μm', morph: '短钝杆菌 + 尾部灼热肌动蛋白彗尾',
    name: '李斯特冲锋菌', latin: 'Listeria monocytogenes', threat: '★★★★☆',
    stats: { speed: 5, threat: 4, armor: 2 },
    tactic: '拉出猩红瞄准虚线停顿 0.65s 后高速冲刺！冲刺时连巨噬细胞也不可吞噬，必须侧闪。',
    science: '能劫持宿主细胞肌动蛋白在尾部聚合成“肌动蛋白彗尾”高速推进穿行，甚至突破血脑屏障引发脑膜炎。'
  },
  {
    id: 'sniper', scale: '120 nm', morph: '六边形二十面体包膜 + gp120 刺突 + 标志性锥形衣壳',
    name: '逆转录穿刺毒', latin: 'Mutant Retrovirus', threat: '★★★★★',
    stats: { speed: 3, threat: 5, armor: 2 },
    tactic: '在屏幕边缘锁定玩家拉出红色狙击线，0.9s 后射出超高速穿刺毒刺，保持走位即可甩开。',
    science: '通过逆转录酶将 RNA 逆转录为 DNA 整合入宿主基因组，典型锥形核心衣壳，突变与潜伏逃逸能力极强。'
  },
  {
    id: 'tumor', scale: '28 μm', morph: '正在畸形缢裂的多核异型癌细胞',
    name: '异变分裂瘤', latin: 'Clonal Tumor Cell', threat: '★★★★☆',
    stats: { speed: 1, threat: 4, armor: 5 },
    tactic: '死后会一分为二爆出高速子代细胞，击碎母体后记得补刀清干净。',
    science: '脱离细胞周期检查点控制的恶性细胞，核质比剧增、形态高度异型并呈指数级有丝分裂扩增。'
  }
];

export const CODEX_BOSSES = [
  {
    id: 'boss_omicron', scale: '140 nm 巨株', morph: '高密度冠突糖蛋白巨型包膜球体',
    chapter: '第 1 章关底 · 肺泡防线', name: '变异刺突巨兽 · Omicron',
    stats: { speed: 3, threat: 3, armor: 3 },
    tactic: '齐射大扇面刺突弹雨并召唤高速流感群；抢先撞破场内 O2 氧气泡边回血边拉扯！',
    science: '刺突蛋白受体结合域（RBD）累积数十处突变，大幅增强与呼吸道 ACE2 受体亲和力与免疫逃逸力。'
  },
  {
    id: 'boss_mrsa', scale: '8 μm 超级菌团', morph: '厚重金甲包裹的七联葡萄球菌王者团',
    chapter: '第 2 章关底 · 主动脉急流', name: '超级耐药菌王 · MRSA Alpha',
    stats: { speed: 3, threat: 4, armor: 5 },
    tactic: '释放旋转黄金螺旋弹幕并周期拉红线冲锋；善用动脉顺流湍流带拉开身位！',
    science: '耐甲氧西林金葡菌集群入血可致凶险菌血症与感染性心内膜炎，需动用最后防线级抗菌药物。'
  },
  {
    id: 'boss_cdiff', scale: '6 μm 产毒母体', morph: '周身鞭毛丛生的鼓槌状芽孢大杆菌',
    chapter: '第 3 章关底 · 肠道迷宫', name: '难辨梭菌母体 · C. diff',
    stats: { speed: 2, threat: 4, armor: 4 },
    tactic: '在玩家脚下预判投放 3 连红圈毒池轰炸，落地化作持久腐蚀沼泽，绝不原地贪刀！',
    science: '肠道正常菌群遭抗生素破坏后迅速霸占生态位，分泌毒素 A/B 引发严重伪膜性肠炎。'
  },
  {
    id: 'boss_aspergillus', scale: '45 μm 分生孢子头', morph: '星芒放射状分生孢子梗与链状孢子头',
    chapter: '第 4 章关底 · 肝窦熔炉', name: '侵袭性曲霉巨擘 · Aspergillus',
    stats: { speed: 3, threat: 4, armor: 4 },
    tactic: '旋转十字孢子射流逼你绕圈走位，别让它赖在肝酶解毒泉眼里持续回血！',
    science: '丝状真菌烟曲霉的典型放射状分生孢子头，侵入血管壁可引发凶险组织坏死与血栓。'
  },
  {
    id: 'boss_meningo', scale: '2.4 μm 荚膜双球菌', morph: '高压多糖荚膜内的肾形咖啡豆成对双球菌',
    chapter: '第 5 章关底 · 血脑屏障', name: '脑膜炎双球菌君主 · Meningococcus',
    stats: { speed: 5, threat: 5, armor: 3 },
    tactic: '节奏最快！红线极速冲锋 + 交叉神经电弧弹，看清红线立刻直角侧闪！',
    science: '典型肾形/咖啡豆状成对革兰阴性双球菌，少数能穿透血脑屏障引发急性化脓性脑膜炎的烈性致病菌。'
  },
  {
    id: 'boss_carcinoma', scale: '80 μm 瘤巢', morph: '多核血管化恶性增殖母巢团块',
    chapter: '第 6 章终局 · 骨髓圣殿', name: '终极癌变母巢 · Carcinoma Prime',
    stats: { speed: 3, threat: 5, armor: 5 },
    tactic: '血量跌破 50% 进入二阶段狂暴：双螺旋弹幕 + 4 连红圈轰炸 + 分裂瘤召唤，务必提前合成传说超武！',
    science: '高度异质性的恶性肿瘤细胞巢，分泌免疫抑制微环境逃避免疫清除；现代 CAR-T 与免疫检查点疗法正是重启免疫反攻的利器。'
  }
];

export const CODEX_EVOS = [
  { icon: '🌟', name: '单克隆暴雨分裂弹', recipe: 'Y型追踪抗体 Lv.3 + 免疫狂暴攻速 Lv.1', effect: '命中引爆分裂出 3 枚次级追踪微抗体，清场效率拉满。' },
  { icon: '☀️', name: '吞噬者恒星激光环', recipe: '环绕巨噬卫队 Lv.3 + 干细胞修复再生 Lv.1', effect: '8 颗恒星激光首尾相连绞杀，兼顾贴身护盾与续航。' },
  { icon: '💠', name: '穿刺棱镜三联炮',   recipe: '杀手T细胞激光 Lv.3 + 趋化因子强磁吸 Lv.1', effect: '扇形三联超粗穿透死光齐射，一炮蒸发整排后排与 Boss。' },
  { icon: '☢️', name: '碳青霉烯等离子天罚', recipe: '广谱抗生素空袭 Lv.3 + 细胞因子烈焰环 Lv.1', effect: '轰炸留下 4 秒荧光蓝等离子酸池，专融重甲与 Boss。' }
];
