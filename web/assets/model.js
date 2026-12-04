/* 评分模型与文案
 *
 * 评分口径沿用小程序原版 pdq4.js 的公式：
 *   - 普通条目：勾选「是」计 1 分
 *   - 成对条目（如 6 / 100）：同一特质的两种问法，只计 1 分，避免重复计分
 *   - 106、107 两道多选题：勾选任意一项即计 1 分
 *   - 效度分量表：3 - (12 + 25 + 38) + (51 + 64 + 76)，仅作参考
 */
window.PDQ4_MODEL = (function () {

  var SCALES = [
    {
      key: 'paranoid', name: '偏执型', en: 'Paranoid', short: '偏执',
      items: [11, 24, 37, 50, 62, 85, 96], pairs: [], extras: [], threshold: 4,
      detail: '对别人的动机长期设防：容易把中性的话读成贬低或试探，记住冒犯的时间比记住善意长；不愿托付，不愿解释自己的私事，担心被拿去对付自己。',
      high: '你在信任这件事上默认设防。真正拉开差别的是校正：新证据出现时，能不能松手。如果这套警觉只出现在某段特定关系里，多半是经验教出来的；到处如此、持续很多年，才更像人格层面的东西。'
    },
    {
      key: 'schizoid', name: '分裂样', en: 'Schizoid', short: '分裂样',
      items: [9, 22, 34, 47, 60, 71, 95], pairs: [], extras: [], threshold: 4,
      detail: '情感表达的范围窄，独处比亲密更省力；对赞美和批评的反应都淡，在亲密关系里常被说「冷」。',
      high: '要和回避型分开看。回避型想亲近，怕被拒绝，被拒了会难受；分裂样是本身不太需要，独处不觉得缺什么。'
    },
    {
      key: 'schizotypal', name: '分裂型', en: 'Schizotypal', short: '分裂型',
      items: [10, 23, 36, 48, 60, 61, 72, 74, 86], pairs: [], extras: [], threshold: 5,
      detail: '想法和言语容易发散、跳跃；会有「这事像是在对我说话」的牵连感，或对感应、超自然类的解释格外当真；社交时焦虑并伴随多疑。',
      high: '这个维度在普通人群里很少见，和创造性思维也有重叠，想法松散本身不等于有病。只有当它带来明显痛苦，或者实际功能受损，才有临床意义。'
    },
    {
      key: 'histrionic', name: '癔病型', en: 'Histrionic', short: '癔病',
      items: [8, 20, 33, 46, 59, 75, 94], pairs: [], extras: ['107'], threshold: 3,
      detail: '情绪外放、起落快，容易被环境和他人的暗示带走；在意自己的外表与吸引力；描述事情偏印象式，细节经不起追问；容易把刚认识的关系想得比实际更亲密。',
      high: '高分更多反映表达风格，不代表人格有问题。值得留意的是两件事：情绪表达有没有替代真实沟通，关系是不是总在追逐关注。'
    },
    {
      key: 'narcissistic', name: '自恋型', en: 'Narcissistic', short: '自恋',
      items: [32, 45, 58, 69, 78, 93], pairs: [[6, 100], [19, 101]], extras: ['106'], threshold: 5,
      detail: '需要被特别对待：渴望被仰视，对批评异常敏感，共情别人的处境时容易绕回自己；常高估自己的成绩与应得的待遇。',
      high: '健康的自尊和病理性自恋差在一个地方：能不能承受不被特别对待。前者被忽视会失落，过一阵能恢复；后者会引出强烈的贬低或报复冲动。'
    },
    {
      key: 'borderline', name: '边缘型', en: 'Borderline', short: '边缘',
      items: [4, 17, 30, 43, 55, 80, 90], pairs: [[102, 67]], extras: [], threshold: 5,
      detail: '关系与自我感受剧烈摇摆：此刻理想化，下一刻彻底否定；强烈害怕被抛弃，会为挽留做出极端举动；情绪起落快，愤怒难收，常伴随空虚感和冲动行为。',
      high: '这是本次筛查里和痛苦程度最相关的维度。它过线，而你又确实经常被情绪和关系拖着走，值得找专业人士谈一次。这类问题有成熟的疗法，不是无解。'
    },
    {
      key: 'antisocial', name: '反社会型', en: 'Antisocial', short: '反社会',
      items: [5, 18, 31, 44, 57, 68, 73, 79], pairs: [[92, 103]], extras: ['106'], threshold: 5,
      detail: '持续无视他人的权利：欺骗、冲动、易怒、爱冒险，造成伤害后缺少悔意；通常 15 岁前就有品行问题（打架、逃学、破坏），成年后延续。',
      high: '这一维度容易误读。反社会不等于不合群或者叛逆，核心是从少年期开始、跨场合地侵犯他人权利，并且不以为意。'
    },
    {
      key: 'avoidant', name: '回避型', en: 'Avoidant', short: '回避',
      items: [13, 26, 39, 52, 83, 87], pairs: [[98, 1]], extras: [], threshold: 4,
      detail: '因为怕负面评价而回避：不敢争取机会，不敢表达不同意见，自认能力不如人；渴望亲近，但先设防、先退出。',
      high: '回避的代价常常是机会。你避开的是被拒绝，一起避开的还有被接纳。'
    },
    {
      key: 'dependent', name: '依赖型', en: 'Dependent', short: '依赖',
      items: [2, 15, 27, 40, 53, 65, 82, 88], pairs: [], extras: [], threshold: 5,
      detail: '独自做决定困难，需要别人反复保证；怕失去支持而顺从、不敢反对；独处时感到无助，常让别人替自己做本该自己做的选择。',
      high: '和合作性好的区别在这里：依赖型顺着对方，不是因为认同，是因为不敢承担不同意的后果。'
    },
    {
      key: 'obsessive', name: '强迫型', en: 'Obsessive-Compulsive', short: '强迫',
      items: [16, 29, 41, 54, 66, 81], pairs: [[99, 3], [105, 89]], extras: [], threshold: 4,
      detail: '完美主义妨碍完成：过度关注规则、清单、细节，常因此错过截止；做事刻板，难以委派，对金钱和旧物难以放手。',
      high: '这里的强迫指人格风格，和强迫症（OCD）不是一回事。OCD 是反复冒出来的闯入性念头和仪式行为，本人觉得荒谬；强迫型人格觉得自己这样才对。'
    },
    {
      key: 'passive', name: '被动攻击型', en: 'Passive-Aggressive', short: '被动',
      items: [7, 21, 35, 49, 63, 77, 91], pairs: [], extras: [], threshold: 4,
      detail: '不满不直说，用拖延、忘记、消极配合、阴阳怪气来表达；表面答应，实际抵抗；事后又为没表达而积攒怨气。',
      high: '它常常是处境逼出来的，不是性格缺陷：直说会付代价，于是用拖延和忘记表达不满。改变通常从找到一句能安全说出口的反对开始。'
    },
    {
      key: 'depressive', name: '抑郁型', en: 'Depressive', short: '抑郁',
      items: [14, 28, 42, 56, 70, 84, 97], pairs: [], extras: [], threshold: 5,
      detail: '长期基调偏阴郁：习惯性自责、悲观，对愉悦反应迟钝，常觉得自己给别人添麻烦；未必是抑郁发作，更像一种持久的看世界的方式。',
      high: '这一维度测的是性格基调，和抑郁发作是两件事。如果最近睡眠、食欲、精力明显变了，或者低落持续两周以上，那要按抑郁障碍单独评估。'
    }
  ];

  // 效度分量表（原版 Charscore[12]）
  var VALIDITY = {
    key: 'validity', name: '效度参考', en: 'Validity',
    items: [51, 64, 76], reverse: [12, 25, 38], base: 3, threshold: 5,
    note: '这一分量表的题目设计本身有争议（例如「我从未说过一次谎」与「我在这份问卷里说了不少谎」会同时加分），因此只作为作答一致性的参考，不参与任何维度解读。'
  };

  var COPY = {
    howToRead: [
      {
        t: '分数是勾了几项',
        d: '每个维度的满分就是它的题目数。4/7 的意思是：七条描述里你认了四条。分数不能当严重程度用。'
      },
      {
        t: '阈值低，过线的人多',
        d: 'PDQ-4 为筛查设计，宁可多抓。普通人群里单项过线的不少，真符合诊断的很少。所以一条都不过，反而更有信息量。'
      },
      {
        t: '诊断还差三个条件',
        d: 'DSM 要求这些模式长期稳定、跨场合出现、已经造成痛苦或功能损害，并且通常从青少年期就开始。问卷只问了像不像。'
      },
      {
        t: '看整簇，不看单点',
        d: '分裂样和分裂型共用第 60 题，成对条目也只计一次。几项一起高，比单独一项高更值得注意。'
      }
    ],
    disclaimer: '本测试不能用于诊断。人格障碍属精神障碍，诊断必须由医疗机构给出。如果你正经历持续的痛苦、自伤念头，或者生活已经明显受影响，请尽快联系精神科或心理治疗机构。'
  };

  function q(id) { return window.PDQ4_QUESTIONS[id - 1]; }

  function isAnswered(v) {
    if (v === null || v === undefined) return false;
    if (Array.isArray(v)) return true; // 空数组表示「选了：以上都没有」
    return true;
  }

  /** 计算 13 个分量表得分：12 个维度 + 1 个效度参考 */
  function score(answers) {
    return SCALES.map(function (s) {
      var total = s.items.length + s.pairs.length + s.extras.length;
      var got = 0;
      s.items.forEach(function (id) { if (answers[id - 1] === 1) got++; });
      s.pairs.forEach(function (p) {
        if (answers[p[0] - 1] === 1 || answers[p[1] - 1] === 1) got++;
      });
      s.extras.forEach(function (key) {
        var v = answers[Number(key) - 1];
        if (Array.isArray(v) && v.length) got++;
      });
      return {
        key: s.key, name: s.name, en: s.en, short: s.short,
        score: got, max: total, threshold: s.threshold,
        flagged: got >= s.threshold
      };
    });
  }

  function validity(answers) {
    var v = VALIDITY.base;
    VALIDITY.items.forEach(function (id) { if (answers[id - 1] === 1) v++; });
    VALIDITY.reverse.forEach(function (id) { if (answers[id - 1] === 1) v--; });
    return { score: v, note: VALIDITY.note };
  }

  return {
    SCALES: SCALES,
    VALIDITY: VALIDITY,
    COPY: COPY,
    score: score,
    validity: validity,
    isAnswered: isAnswered,
    question: q,
    total: function () { return window.PDQ4_QUESTIONS.length; }
  };
})();
