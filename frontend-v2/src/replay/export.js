import { download } from '../lab/export.js';
import { validDecisions } from './archive.js';

export function csv(rows) {
  return '\uFEFF' + rows.map(row => row.map(value => {
    const cell = value ?? '';
    const text = typeof cell === 'string' && /^[=+\-@\t\r]/.test(cell) ? "'" + cell : String(cell);
    return '"' + text.replaceAll('"', '""') + '"';
  }).join(',')).join('\r\n');
}
export function exportRound(record, kind, rows = []) {
  const prefix = 'mahjong-round-' + record.result.round;
  if (kind === 'json') return download(prefix + '.json', JSON.stringify(record, null, 2));
  const traces = [...validDecisions(record).values()];
  const tables = {
    actions: [['步骤','提交后版本','座位','动作','响应','动作编号','确认事件'],
      ...rows.filter(row => row.actionId).map(row => [row.step,row.revision,row.seat,row.type,row.choice,row.actionId,row.events.map(event => event.type).join('/')])],
    decisions: [['版本（决策前）','座位','策略','算法','动作编号','原始计算毫秒','来源'],
      ...traces.map(row => [row.revision,row.seat,row.difficulty,row.algorithm??'rules',row.actionId,row.algorithmMs,
        record.source === 'import' ? '导入记录' : '当场计时'])],
    scores: [['座位','昵称','本局净分','累计积分','终局'],
      ...record.result.players.map(row => [row.seat,row.nickname,row.delta,row.score,record.result.title])],
  };
  download(prefix + '-' + kind + '.csv', csv(tables[kind]), 'text/csv;charset=utf-8');
}
