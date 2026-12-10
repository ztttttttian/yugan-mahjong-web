import { strategyNames } from './batch.js';

export const recordKey = 'lintable.v2.lab-records';
const maxStorage = 1_400_000;
const csv = rows => '\uFEFF' + rows.map(row => row.map(value => {
  const cell = value ?? '';
  const text = typeof cell === 'string' && /^[=+\-@\t\r]/.test(cell) ? "'" + cell : String(cell);
  return '"' + text.replaceAll('"', '""') + '"';
}).join(',')).join('\r\n');

export function summaryCsv(record) {
  return csv([
    ['实验', '编号', '版本', '种子', '计划', '已处理', '自然终局', '胡局', '流局', '异常', '运行毫秒'],
    [record.config.name, record.id, record.version, record.config.seed, record.config.rounds, record.rows.length, record.summary.natural,
      record.summary.wins, record.summary.draws, record.summary.errors, record.elapsedMs],
    ['策略', '参赛人次', '胡牌人次', '人次胜率', '策略参赛局', '策略胜局', '策略胜局占比', '净积分', '每人次净积分', '调用数', '均值 ms', '中位数 ms', 'P95 ms'],
    ...Object.entries(record.summary.strategies).map(([key, result]) => [strategyNames[key], result.players, result.wins, result.winRate,
      result.games, result.wonGames, result.gameRate, result.score, result.meanScore, result.timing.n, result.timing.mean,
      result.timing.median, result.timing.p95]),
  ]);
}
export function roundsCsv(record) {
  return csv([['版本', '局号', '种子', '结果', '步骤', '庄家座位(0-3)', '东策略', '南策略', '西策略', '北策略', '胡家(0-3)', '东分', '南分', '西分', '北分', '错误'],
    ...record.rows.map(row => [record.version, row.index + 1, row.seed, row.status, row.steps, row.dealer, ...row.strategies,
      row.winners?.join('/'), ...(row.scores ?? ['', '', '', '']), row.error])]);
}
export function localRecords(storage) {
  try {
    const list = JSON.parse(storage.getItem(recordKey) || '[]');
    return Array.isArray(list) ? list.filter(row => row.id && row.config && row.summary && Array.isArray(row.rows)) : [];
  } catch { return []; }
}
export function storeRecords(storage, input) {
  const list = input.slice(0, 6);
  while (list.length > 1 && JSON.stringify(list).length > maxStorage) list.pop();
  storage.setItem(recordKey, JSON.stringify(list));
  return list;
}
export function download(name, value, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([value], { type }));
  const link = document.createElement('a');
  link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
