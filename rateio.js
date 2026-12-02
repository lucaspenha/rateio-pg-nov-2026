(function (root) {
  'use strict';

  const payerGroups = { Giovana: 'lucGio', Júlia: 'julEdu', Mônica: 'monHel', Ananda: 'ananda' };
  const installmentItems = new Set([1, 22]);

  function calculateTripTotalCents(expenses) {
    return expenses.reduce((total, expense) => {
      const cents = Math.round(expense.value * 100);
      return total + cents * (installmentItems.has(expense.n) ? 3 : 1);
    }, 0);
  }

  function allocateExpense(expense, groups) {
    const cents = Math.round(expense.value * 100);
    const weights = groups.map(group => expense.q[group.id] * 2);
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    if (!Number.isSafeInteger(cents) || cents < 0 || weights.some(weight => !Number.isInteger(weight) || weight < 0) ||
        totalWeight !== expense.quotas * 2 || totalWeight === 0) {
      throw new Error(`Cotas ou valor inválidos no item ${expense.n}`);
    }

    const shares = weights.map(weight => Math.floor(cents * weight / totalWeight));
    const remainderOrder = weights.map((weight, index) => ({
      index,
      remainder: cents * weight % totalWeight,
      tie: (index - expense.n % groups.length + groups.length) % groups.length
    })).filter(entry => weights[entry.index] > 0)
      .sort((a, b) => b.remainder - a.remainder || a.tie - b.tie);
    const remaining = cents - shares.reduce((sum, share) => sum + share, 0);
    for (let i = 0; i < remaining; i++) shares[remainderOrder[i].index]++;
    return Object.fromEntries(groups.map((group, index) => [group.id, shares[index]]));
  }

  function calculateRateio(groups, expenses) {
    const due = Object.fromEntries(groups.map(group => [group.id, 0]));
    const paid = { ...due };
    const futureDue = { ...due };
    const futurePaid = { ...due };
    for (const expense of expenses) {
      const payer = payerGroups[expense.payer];
      if (!(payer in paid)) throw new Error(`Pagador desconhecido no item ${expense.n}: ${expense.payer}`);
      const cents = Math.round(expense.value * 100);
      expense.shares = allocateExpense(expense, groups);
      paid[payer] += cents;
      for (const group of groups) due[group.id] += expense.shares[group.id];
      if (installmentItems.has(expense.n)) {
        futurePaid[payer] += cents;
        for (const group of groups) futureDue[group.id] += expense.shares[group.id];
      }
    }
    return groups.map(group => {
      const balance = paid[group.id] - due[group.id];
      const futureBalance = futurePaid[group.id] - futureDue[group.id];
      return {
        ...group,
        dueM1: due[group.id] / 100,
        paidM1: paid[group.id] / 100,
        balM1: balance / 100,
        balM2: futureBalance / 100,
        balM3: futureBalance / 100,
        total3M: (balance + 2 * futureBalance) / 100,
        status: balance >= 0 ? 'A RECEBER' : 'A PAGAR'
      };
    });
  }

  const api = { allocateExpense, calculateRateio, calculateTripTotalCents };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Rateio = api;
})(globalThis);
