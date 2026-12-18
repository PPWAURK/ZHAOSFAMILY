const SAMPLE_QUIZ_QUESTIONS = [
  {
    type: 'single',
    prompt: '处理生熟食材时，正确的做法是？',
    options: [
      { key: 'a', label: '使用同一块砧板节省时间' },
      { key: 'b', label: '生熟分开，使用不同砧板和刀具' },
      { key: 'c', label: '只要看起来干净即可' },
    ],
    correctKeys: ['b'],
    explanation: '生熟分开可避免交叉污染，是食品安全的基本要求。',
    sortOrder: 1,
  },
  {
    type: 'multiple',
    prompt: '以下哪些属于洗手的关键时刻？（多选）',
    options: [
      { key: 'a', label: '接触生肉后' },
      { key: 'b', label: '上洗手间后' },
      { key: 'c', label: '处理即食食品前' },
      { key: 'd', label: '下班离店时' },
    ],
    correctKeys: ['a', 'b', 'c'],
    explanation: '接触污染源后和接触即食食品前都必须洗手。',
    sortOrder: 2,
  },
  {
    type: 'boolean',
    prompt: '冷藏区温度应保持在 4°C 或以下。',
    options: [
      { key: 'true', label: '正确' },
      { key: 'false', label: '错误' },
    ],
    correctKeys: ['true'],
    explanation: '冷藏温度应保持在 4°C 或以下以抑制细菌繁殖。',
    sortOrder: 3,
  },
];

module.exports = { SAMPLE_QUIZ_QUESTIONS };
