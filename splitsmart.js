/**
 * SplitSmart — localStorage state, balances, minimal transfers
 */
(function (global) {
  const STORAGE_KEY = 'splitsmart_v1';

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return { ...defaultState(), ...JSON.parse(raw) };
    } catch {
      return defaultState();
    }
  }

  function defaultState() {
    return {
      currentGroupId: null,
      groups: [],
      settledTransferKeys: {},
      meMemberIdByGroup: {},
    };
  }

  function save(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function uid() {
    return 'id_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function getState() {
    return load();
  }

  function setCurrentGroup(id) {
    const s = load();
    s.currentGroupId = id;
    save(s);
  }

  function setMeMemberId(groupId, memberId) {
    const s = load();
    if (!s.meMemberIdByGroup) s.meMemberIdByGroup = {};
    s.meMemberIdByGroup[groupId] = memberId;
    save(s);
  }

  function getMeMemberId(group) {
    const s = load();
    const m = s.meMemberIdByGroup && s.meMemberIdByGroup[group.id];
    if (m && group.members.some((x) => x.id === m)) return m;
    return group.members[0] ? group.members[0].id : null;
  }

  function createGroup(name, memberNames) {
    const s = load();
    const members = memberNames
      .map((n) => String(n).trim())
      .filter(Boolean)
      .map((name) => ({ id: uid(), name }));
    if (!name.trim() || members.length === 0) return null;
    const group = {
      id: uid(),
      name: name.trim(),
      members,
      expenses: [],
      createdAt: new Date().toISOString(),
    };
    s.groups.push(group);
    s.currentGroupId = group.id;
    if (!s.meMemberIdByGroup) s.meMemberIdByGroup = {};
    s.meMemberIdByGroup[group.id] = members[0].id;
    save(s);
    return group;
  }

  function getGroup(id) {
    const s = load();
    return s.groups.find((g) => g.id === id) || null;
  }

  function getCurrentGroup() {
    const s = load();
    if (!s.currentGroupId) return null;
    return getGroup(s.currentGroupId);
  }

  function listGroups() {
    return load().groups;
  }

  function addExpense(groupId, amount, description, paidById) {
    const s = load();
    const g = s.groups.find((x) => x.id === groupId);
    if (!g) return null;
    const n = g.members.length;
    if (n === 0) return null;
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) return null;
    const payer = g.members.find((m) => m.id === paidById);
    if (!payer) return null;
    g.expenses.push({
      id: uid(),
      amount: Math.round(amt * 100) / 100,
      description: String(description || 'Expense').trim() || 'Expense',
      paidById,
      split: 'equal',
      date: new Date().toISOString(),
    });
    save(s);
    return g.expenses[g.expenses.length - 1];
  }

  function netBalances(group) {
    const map = {};
    group.members.forEach((m) => {
      map[m.id] = 0;
    });
    const n = group.members.length;
    if (n === 0) return map;
    group.expenses.forEach((ex) => {
      const share = ex.amount / n;
      group.members.forEach((m) => {
        map[m.id] -= share;
      });
      map[ex.paidById] += ex.amount;
    });
    Object.keys(map).forEach((k) => {
      map[k] = Math.round(map[k] * 100) / 100;
    });
    return map;
  }

  function transferKey(fromId, toId, amount) {
    return `${fromId}|${toId}|${Math.round(amount * 100)}`;
  }

  function simplifyTransfers(balances, members) {
    const name = (id) => members.find((m) => m.id === id)?.name || 'Member';
    const creditors = [];
    const debtors = [];
    Object.entries(balances).forEach(([id, net]) => {
      if (net > 0.005) creditors.push({ id, amount: net });
      else if (net < -0.005) debtors.push({ id, amount: -net });
    });
    creditors.sort((a, b) => b.amount - a.amount);
    debtors.sort((a, b) => b.amount - a.amount);
    const transfers = [];
    let i = 0;
    let j = 0;
    while (i < debtors.length && j < creditors.length) {
      const pay = Math.min(debtors[i].amount, creditors[j].amount);
      const rounded = Math.round(pay * 100) / 100;
      if (rounded > 0.005) {
        transfers.push({
          from: debtors[i].id,
          to: creditors[j].id,
          amount: rounded,
          fromName: name(debtors[i].id),
          toName: name(creditors[j].id),
        });
      }
      debtors[i].amount -= pay;
      creditors[j].amount -= pay;
      if (debtors[i].amount < 0.005) i++;
      if (creditors[j].amount < 0.005) j++;
    }
    return transfers;
  }

  function getSummaryForMember(group, memberId) {
    const b = netBalances(group);
    const net = b[memberId] || 0;
    const youOwe = net < 0 ? Math.abs(net) : 0;
    const youAreOwed = net > 0 ? net : 0;
    return { net, youOwe, youAreOwed };
  }

  function totalExpenses(group) {
    return group.expenses.reduce((s, e) => s + e.amount, 0);
  }

  function deleteGroup(groupId) {
    const s = load();
    s.groups = s.groups.filter((g) => g.id !== groupId);
    if (s.currentGroupId === groupId) s.currentGroupId = null;
    if (s.meMemberIdByGroup) delete s.meMemberIdByGroup[groupId];
    save(s);
  }

  function clearAllData() {
    save(defaultState());
  }

  function markTransferSettled(fromId, toId, amount) {
    const s = load();
    const k = transferKey(fromId, toId, amount);
    s.settledTransferKeys[k] = true;
    save(s);
  }

  function isTransferSettled(fromId, toId, amount) {
    const s = load();
    return !!s.settledTransferKeys[transferKey(fromId, toId, amount)];
  }

  function resetSettledFlags() {
    const s = load();
    s.settledTransferKeys = {};
    save(s);
  }

  function formatINR(n) {
    const v = Number(n);
    if (!Number.isFinite(v)) return '₹0.00';
    return '₹' + v.toFixed(2);
  }

  function formatDate(iso) {
    try {
      const d = new Date(iso);
      return d.toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    } catch {
      return iso;
    }
  }

  global.SplitSmart = {
    STORAGE_KEY,
    getState,
    setCurrentGroup,
    setMeMemberId,
    getMeMemberId,
    createGroup,
    getGroup,
    getCurrentGroup,
    listGroups,
    addExpense,
    netBalances,
    simplifyTransfers,
    getSummaryForMember,
    totalExpenses,
    deleteGroup,
    clearAllData,
    markTransferSettled,
    isTransferSettled,
    resetSettledFlags,
    transferKey,
    formatINR,
    formatDate,
  };
})(typeof window !== 'undefined' ? window : this);



let arr{
  name:dewanshi;
  class:g12;
  roll_no:
}
