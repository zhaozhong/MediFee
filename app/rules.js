/* 心血管系统医疗服务价格 - 特殊计费规则
 * 依据：正式文件-1219执行-心血管系统_430-485.md 中的「计价说明」
 * 所有规则均可在界面中查看依据，计算结果为辅助参考，最终以医院收费系统为准。
 */
window.PRICE_RULES = {
  // 替代计价方式：同一项目在不同术式/场景下的价格
  modes: {
    FKA10001: [
      { id: 'ecg', label: '无创心电监测', price: 10 },
      { id: 'spo2', label: '无创指脉血氧饱和度监测', price: 2 },
      { id: 'nbp', label: '无创血压监测', price: 2 }
    ],
    FKA10010: [
      { id: 'four', label: '同时检查四肢', price: 80 },
      { id: 'part', label: '仅检查部分肢体（20元/肢体）', price: 20 }
    ],
    FKA10012: [
      { id: 'invasive', label: '有创血流动力学监测', price: 50 },
      { id: 'noninvasive', label: '无创血流动力学监测', price: 25 }
    ],
    EACKU002: [
      { id: 'coronary', label: '冠状动脉造影', price: 2000 },
      { id: 'lv', label: '单独左心室造影', price: 1000 },
      { id: 'rv', label: '右心室造影', price: 1000 },
      { id: 'la', label: '左心房造影', price: 1000 },
      { id: 'ra', label: '右心房造影', price: 1000 }
    ],
    HKU10003: [
      { id: 'reverse', label: '逆向再通', price: 5000, cap: 10000 },
      { id: 'forward', label: '正向再通', price: 2500, cap: 5000 }
    ],
    HKU10003JSX01: [
      { id: 'reverse', label: '逆向再通（儿童加收）', price: 1500, cap: 3000 },
      { id: 'forward', label: '正向再通（儿童加收）', price: 750, cap: 1500 }
    ],
    HKU10004: [
      { id: 'debulk', label: '腔内减容', price: 3000, cap: 6000 },
      { id: 'thrombus', label: '仅行血栓抽吸', price: 900, cap: 1800 }
    ],
    HKU10004JSX01: [
      { id: 'debulk', label: '腔内减容（儿童加收）', price: 900, cap: 1800 },
      { id: 'thrombus', label: '仅行血栓抽吸（儿童加收）', price: 270, cap: 540 }
    ],
    HL950001: [
      { id: 'normal', label: '常规封堵', price: 3000 },
      { id: 'laa', label: '左心耳封堵', price: 3300 }
    ],
    HKT20007: [
      { id: 'permanent', label: '心外膜永久起搏器植入', price: 1029 },
      { id: 'temporary', label: '心外膜临时起搏器植入', price: 686 }
    ],
    HKT20007JSX01: [
      { id: 'permanent', label: '永久起搏器（儿童加收）', price: 309 },
      { id: 'temporary', label: '临时起搏器（儿童加收）', price: 205 }
    ],
    FKA10019: [
      { id: 'ecmo', label: '体外人工膜肺运行监测', price: 150 },
      { id: 'vad', label: '心室辅助循环运行监测', price: 15 }
    ],
    FKA10019KZX01: [
      { id: 'ecmo', label: '体外人工膜肺运行监测（扩展）', price: 150 },
      { id: 'vad', label: '心室辅助循环运行监测（扩展）', price: 15 }
    ],
    HKH10001: [
      { id: 'open', label: '开胸植入式', price: 16000 },
      { id: 'mini', label: '微创方式', price: 11200 },
      { id: 'interventional', label: '介入方式', price: 4800 }
    ],
    HKH10001JSX01: [
      { id: 'open', label: '开胸植入式（再次手术加收）', price: 4800 },
      { id: 'mini', label: '微创方式（再次手术加收）', price: 3360 },
      { id: 'interventional', label: '介入方式（再次手术加收）', price: 1440 }
    ],
    HKH10001JSX11: [
      { id: 'open', label: '开胸植入式（儿童加收）', price: 4800 },
      { id: 'mini', label: '微创方式（儿童加收）', price: 3360 },
      { id: 'interventional', label: '介入方式（儿童加收）', price: 1440 }
    ],
    HKH10002: [
      { id: 'open', label: '开胸植入式', price: 8000 },
      { id: 'mini', label: '微创方式', price: 5600 },
      { id: 'interventional', label: '介入方式', price: 2400 }
    ],
    HKH10002JSX01: [
      { id: 'open', label: '开胸植入式（儿童加收）', price: 2400 },
      { id: 'mini', label: '微创方式（儿童加收）', price: 1680 },
      { id: 'interventional', label: '介入方式（儿童加收）', price: 720 }
    ],
    HKH20001: [
      { id: 'aneurysm', label: '室壁瘤手术', price: 4313 },
      { id: 'septal', label: '单独行室间隔穿孔修补', price: 6901 }
    ]
  },

  // 血管计价：第二根血管起按 50% 计收，并设封顶
  vessel: {
    HKU10001: { price: 4320, secondRate: 0.5, cap: 8640 },
    HKU10001JSX01: { price: 1296, secondRate: 0.5, cap: 2592 },
    HKU10002: { price: 3000, secondRate: 0.5, cap: 6000 },
    HKU10002JSX01: { price: 900, secondRate: 0.5, cap: 1800 }
  },

  // 计时项目：标准规则（≤30分钟按0.5小时；>30分钟不足60分钟按1小时；
  // 超过1小时后以1小时为周期，每周期≤30分钟不计、>30分钟按1小时累计）
  timeMode: {
    standard: 'standard',
    // 体外循环转流费：第3小时起按10%计收
    bypass: 'bypass'
  },
  bypassCodes: ['HM941302', 'HM941302JSX01', 'HM941302JSX11'],

  // 互斥提示：说明中明确「不与……同时收取」的项目
  conflicts: [
    { a: 'FKA10001', b: 'FKA10007', reason: '直立倾斜检查费不与心电监测费同时收取' },
    { a: 'FKA10001', b: 'FKA10008', reason: '6分钟步行检查费不与心电监测费同时收取' },
    { a: 'HM941702', b: 'HM941302', reason: '备体外循环费不可与体外循环转流费在同台手术同时收取' },
    { a: 'HKU20003', b: 'HKU20001', reason: '冠状动脉肌桥松解费不与冠状动脉旁路移植费同时收取' },
    // 同一血管互斥：清单中同时出现时提示核对血管是否重复（不同血管可分别计费）
    { a: 'HKU10001', b: 'HKU10002',
      reason: '同一血管不与「冠状动脉球囊扩张费」同时收取：清单中已同时加入「冠状动脉支架置入费」和「冠状动脉球囊扩张费」，请核对是否为同一血管（不同血管可分别计费）。',
      sameVessel: true },
    { a: 'HKA30001', b: 'HM941302', reason: '开胸心脏挤压费不与体外循环各类手术费同时收费' },
    { a: 'HKT30001', b: 'HKA20001', reason: '心脏直视消融费不与心耳闭合费同时收取' },
    { a: 'HKY00001', b: 'HKK10001', reason: '法洛四联症矫治费不与右室流出道疏通费同时收取' },
    { a: 'HKY00001', b: 'HLA80001', reason: '法洛四联症矫治费不与肺动脉成形费同时收取' },
    { a: 'HKY00009', b: 'HLA80001', reason: '肺动脉闭锁矫治费不与肺动脉成形费同时收取' },
    { a: 'HKP30001', b: 'HKP10001', reason: '三尖瓣下移畸形矫治费不与三尖瓣成形费同时收取' }
  ],

  // 儿童加收子项：患者≤6周岁时，加入主项目时可自动带出
  childSurcharge: {
    EACKU002: 'EACKU002JSX01', FKA10015: 'FKA10015JSX01', FKA10016: 'FKA10016JSX01',
    HKL10001: 'HKL10001JSX01', HKT10001: 'HKT10001JSX01', HKT10002: 'HKT10002JSX01',
    HKT10003: 'HKT10003JSX01', HKT10004: 'HKT10004JSX01', HKT10005: 'HKT10005JSX01',
    FKA10017: 'FKA10017JSX01', HKT20001: 'HKT20001JSX01', HKT20002: 'HKT20002JSX01',
    HKT20003: 'HKT20003JSX01', HKT20004: 'HKT20004JSX01', HKT20005: 'HKT20005JSX01',
    HKT20006: 'HKT20006JSX11', HKT20007: 'HKT20007JSX01', HKT20008: 'HKT20008JSX01',
    HKT20009: 'HKT20009JSX01', HM941702: 'HM941702JSX01', HM962902: 'HM962902JSX01',
    HM964302: 'HM964302JSX01', HM963303: 'HM963303JSX01', HKH10001: 'HKH10001JSX11',
    HKH10002: 'HKH10002JSX01', HKU20001: 'HKU20001JSX41', HKU20002: 'HKU20002JSX01',
    HKU20003: 'HKU20003JSX01', HKH20001: 'HKH20001JSX21', HKB10001: 'HKB10001JSX01',
    HKF10001: 'HKF10001JSX01', HKB10002: 'HKB10002JSX01', HKB10003: 'HKB10003JSX11',
    HKH20002: 'HKH20002JSX11', HKA65001: 'HKA65001JSX01', HKA83001: 'HKA83001JSX01',
    HKA30001: 'HKA30001JSX01', HKM10001: 'HKM10001JSX01', HKA20001: 'HKA20001JSX11',
    HKT30001: 'HKT30001JSX11', HKY00001: 'HKY00001JSX01', HKL10002: 'HKL10002JSX11',
    HKL10003: 'HKL10003JSX01', HKM10002: 'HKM10002JSX11', HKY00002: 'HKY00002JSX01',
    HKY00003: 'HKY00003JSX01', HL950003: 'HL950003JSX01', HKY00004: 'HKY00004JSX01',
    HKY00005: 'HKY00005JSX01', HKK10001: 'HKK10001JSX01', HKK10002: 'HKK10002JSX01',
    HKE10001: 'HKE10001JSX01', HKE10002: 'HKE10002JSX01', HKR10002: 'HKR10002JSX01',
    HKQ10002: 'HKQ10002JSX11', HKP10001: 'HKP10001JSX11', HKS10001: 'HKS10001JSX01',
    HKR20002: 'HKR20002JSX21', HKJ10001: 'HKJ10001JSX01', HKQ20002: 'HKQ20002JSX21',
    HKP20001: 'HKP20001JSX01', HKS20001: 'HKS20001JSX01', HKU20004: 'HKU20004JSX01',
    HKU20005: 'HKU20005JSX01', HLB90001: 'HLB90001JSX11', HLD80001: 'HLD80001JSX01',
    HLD60001: 'HLD60001JSX11', HLB90002: 'HLB90002JSX01', HLB60001: 'HLB60001JSX11',
    HLC60001: 'HLC60001JSX01', HLB60002: 'HLB60002JSX01', HLB90003: 'HLB90003JSX01',
    HLD90001: 'HLD90001JSX01', HKY00006: 'HKY00006JSX01', HKY00007: 'HKY00007JSX01',
    HKY00008: 'HKY00008JSX01', HLA80001: 'HLA80001JSX01', HLA80002: 'HLA80002JSX01',
    HL950004: 'HL950004JSX01', HKY00009: 'HKY00009JSX01', HLA80003: 'HLA80003JSX01',
    HKY00010: 'HKY00010JSX11', HL950005: 'HL950005JSX01', HMA90001: 'HMA90001JSX11',
    HMA90002: 'HMA90002JSX11', HMA90003: 'HMA90003JSX01', HMA90004: 'HMA90004JSX01',
    HKP30001: 'HKP30001JSX01', HKA83002: 'HKA83002JSX01'
  }
};
