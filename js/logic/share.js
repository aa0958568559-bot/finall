// 邏輯層：分享範圍與可見性
// share: { mode: 'all' } | { mode: 'years', years: [114] } | { mode: 'users', users: ['uid'] }

export function canSee(item, user) {
  if (!user) return false;
  if (user.role === 'admin' || item.uploaderUid === user.uid) return true;
  if (item.status !== 'approved') return false;
  const s = item.share || { mode: 'all' };
  if (s.mode === 'years') return (s.years || []).includes(Number(user.entryYear));
  if (s.mode === 'users') return (s.users || []).includes(user.uid);
  return true;
}

export function shareText(share, usersById = {}) {
  const s = share || { mode: 'all' };
  if (s.mode === 'years') return `只給 ${(s.years || []).join('、')} 級`;
  if (s.mode === 'users') return `只給 ${(s.users || []).map(u => usersById[u]?.name || '指定同學').join('、')}`;
  return '所有已核可的人';
}

export const STATUS_LABEL = { pending: '待審核', approved: '已公開', rejected: '已退回' };
export const REPORT_STATUS = ['待處理', '處理中', '已解決'];
export const ROLE_LABEL = { student: '學生', contributor: '貢獻者', admin: '管理員' };
