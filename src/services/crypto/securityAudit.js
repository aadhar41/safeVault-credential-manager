export function isWeakPassword(password) {
  const pwd = String(password || '');
  if (!pwd) return true;
  if (pwd.length < 12) return true;
  let classes = 0;
  if (/[a-z]/.test(pwd)) classes++;
  if (/[A-Z]/.test(pwd)) classes++;
  if (/[0-9]/.test(pwd)) classes++;
  if (/[^a-zA-Z0-9]/.test(pwd)) classes++;
  return classes < 3;
}

export function runSecurityAudit(credentials = []) {
  const active = credentials.filter((c) => !c.isTrashed && !c.isArchived);
  if (active.length === 0) {
    return {
      score: 100,
      total: 0,
      weak: [],
      reused: [],
      missing2fa: [],
    };
  }

  const weak = [];
  const missing2fa = [];
  const pwdMap = new Map();

  for (const item of active) {
    const pwd = String(item.password || '');
    if (isWeakPassword(pwd)) {
      weak.push(item);
    }
    if (!item.totpSecret) {
      missing2fa.push(item);
    }
    if (pwd) {
      const list = pwdMap.get(pwd) || [];
      list.push(item);
      pwdMap.set(pwd, list);
    }
  }

  const reusedSet = new Set();
  for (const list of pwdMap.values()) {
    if (list.length > 1) {
      for (const item of list) reusedSet.add(item);
    }
  }
  const reused = Array.from(reusedSet);

  const weakPenalty = (weak.length / active.length) * 45;
  const reusedPenalty = (reused.length / active.length) * 40;
  const twoFaPenalty = (missing2fa.length / active.length) * 15;
  const score = Math.max(0, Math.round(100 - weakPenalty - reusedPenalty - twoFaPenalty));

  return {
    score,
    total: active.length,
    weak,
    reused,
    missing2fa,
  };
}
