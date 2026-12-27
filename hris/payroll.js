/* Perhitungan gaji contoh.
   Lembur: PP 35/2021 (1/173 upah sebulan; jam pertama 1,5x, berikutnya 2x, hari kerja).
   Iuran karyawan: JHT 2%, JP 1% (batas upah 2026), BPJS Kesehatan 1% (batas 12 juta).
   PPh 21: tarif efektif rata-rata bulanan (TER), PP 58/2023. */
'use strict';

const CAP_JP = 11086300, CAP_KES = 12000000, JKK = 0.0089, JKM = 0.003, KES_CO = 0.04;
const TER = {
  A: [[5.4,0],[5.65,.25],[5.95,.5],[6.3,.75],[6.75,1],[7.5,1.25],[8.55,1.5],[9.65,1.75],[10.05,2],[10.35,2.25],[10.7,2.5],[11.05,3],[11.6,3.5],[12.5,4],[13.75,5],[15.1,6],[16.95,7],[19.75,8],[24.15,9],[26.45,10],[28,11],[30.05,12],[32.4,13],[35.4,14],[39.1,15],[43.85,16],[47.8,17],[51.4,18],[56.3,19],[62.2,20],[68.6,21],[77.5,22],[89,23],[103,24],[125,25],[157,26],[206,27],[337,28],[454,29],[550,30],[695,31],[910,32],[1400,33],[Infinity,34]],
  B: [[6.2,0],[6.5,.25],[6.85,.5],[7.3,.75],[9.2,1],[10.75,1.5],[11.25,2],[11.6,2.5],[12.6,3],[13.6,4],[14.95,5],[16.4,6],[18.45,7],[21.85,8],[26,9],[27.7,10],[29.35,11],[31.45,12],[33.95,13],[37.1,14],[41.1,15],[45.8,16],[49.5,17],[53.8,18],[58.5,19],[64,20],[71,21],[80,22],[93,23],[109,24],[129,25],[163,26],[211,27],[374,28],[459,29],[555,30],[704,31],[957,32],[1405,33],[Infinity,34]],
  C: [[6.6,0],[6.95,.25],[7.35,.5],[7.8,.75],[8.85,1],[9.8,1.25],[10.95,1.5],[11.2,1.75],[12.05,2],[12.95,3],[14.15,4],[15.55,5],[17.05,6],[19.5,7],[22.7,8],[26.6,9],[28.1,10],[30.1,11],[32.6,12],[35.4,13],[38.9,14],[43,15],[47.4,16],[51.2,17],[55.8,18],[60.4,19],[66.7,20],[74.5,21],[83.2,22],[95.6,23],[110,24],[134,25],[169,26],[221,27],[390,28],[463,29],[561,30],[709,31],[965,32],[1419,33],[Infinity,34]]
};
const PTKP = { 'TK/0': 'A', 'TK/1': 'A', 'K/0': 'A', 'TK/2': 'B', 'TK/3': 'B', 'K/1': 'B', 'K/2': 'B', 'K/3': 'C' };

const terRate = (ptkp, gross) => TER[PTKP[ptkp]].find(([max]) => gross <= Math.round(max * 1e6))[1];

function overtimePay(wage, hours) {
  if (hours <= 0) return 0;
  return wage / 173 * (Math.min(hours, 1) * 1.5 + Math.max(hours - 1, 0) * 2);
}

function computePay(emp, period, att, requests, loans = []) {
  const days = workdays(period.from, period.to);
  const active = days.filter(d => d >= emp.join).length;
  const wage = emp.base + emp.allow, part = active / days.length;
  const alpa = days.filter(d => att[d] && att[d].s === 'A').length;
  const ot = requests.filter(r => r.emp === emp.id && r.type === 'Lembur' && r.status === 'disetujui' && r.from >= period.from && r.from <= period.to);
  const base = Math.round(emp.base * part), allow = Math.round(emp.allow * part);
  const otHours = ot.reduce((n, r) => n + r.hours, 0);
  const otPay = Math.round(ot.reduce((n, r) => n + overtimePay(wage, r.hours), 0));
  const cut = Math.round(wage / days.length * alpa);
  const jht = Math.round(wage * .02), jp = Math.round(Math.min(wage, CAP_JP) * .01), kes = Math.round(Math.min(wage, CAP_KES) * .01);
  const taxable = base + allow + otPay - cut + Math.round(wage * (JKK + JKM)) + Math.round(Math.min(wage, CAP_KES) * KES_CO);
  const rate = terRate(emp.ptkp, taxable), tax = Math.floor(taxable * rate / 100);
  const kasbon = Math.round(loans.filter(l => l.emp === emp.id && l.status === 'jalan' && l.paid < l.n).reduce((n, l) => n + l.amount / l.n, 0));
  const gross = base + allow + otPay, deduct = cut + jht + jp + kes + tax + kasbon;
  return { id: emp.id, name: emp.name, div: emp.div, title: emp.title, ptkp: emp.ptkp, wage, kasbon, base, allow, otHours, otPay, alpa, cut, jht, jp, kes, taxable, rate, tax, gross, deduct, net: gross - deduct };
}

if (typeof module !== 'undefined') module.exports = { terRate, overtimePay, TER };
