// Unit tests for the Store block in index.html. Run: node --test tests/
// The block is taken straight from index.html, so the tests cover the shipped code.
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const begin = html.indexOf('// STORE-BEGIN'), end = html.indexOf('// STORE-END');
assert.ok(begin > 0 && end > begin, 'Store block markers not found in index.html');
const block = html.slice(begin, end);

// fresh copy of the Store for each test
function loadStore() {
  const ctx = vm.createContext({ console });
  return vm.runInContext(block + '\n;({ Store, storeBuild, storeRead })', ctx);
}

// canonical JSON (sorted keys) so key order does not matter when comparing
const canon = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x)) ? Object.keys(x).sort().reduce((o, key) => (o[key] = x[key], o), {}) : x);

// a data-format-7 ledger with every collection filled in
function sampleLedger(n = 3) {
  const d = {
    version: 7, createdAt: '2026-01-01T00:00:00.000Z', savedAt: null,
    settings: { horizonMonths: 3, catSort: 'alpha' },
    categories: ['Income', 'Groceries'], archives: [], serviceItems: ['Oil change'],
    accounts: [{ id: 'a1', name: 'Chequing', type: 'Chequing / current', currency: 'CAD', startingBalance: 100, openedOn: '2026-01-01' },
               { id: 'a2', name: 'Visa', type: 'Credit card / charge', startingBalance: 0, openedOn: '2026-01-01' }],
    recurring: [{ id: 'r1', accountId: 'a1', text: 'Rent', category: 'Housing', amount: -1200, frequency: 'monthly', startDate: '2026-01-01', skipped: [], overrides: {}, changes: [] }],
    reconciliations: { 'a1|2026-01': { accountId: 'a1', month: '2026-01', statementBalance: 50, difference: 0, itemCount: 2, completedAt: '2026-02-01T00:00:00.000Z' } },
    records: [],
    vehicles: [{ id: 'v1', name: 'Car', unit: 'km', readings: [], schedule: {} }],
    services: [{ id: 's1', vehicleId: 'v1', date: '2026-02-01', items: ['Oil change'], deleted: false }],
    portfolios: [{ id: 'p1', institution: 'Broker', name: 'Main', accounts: [], createdAt: '2026-01-01T00:00:00.000Z' }],
    invStart: { p1: { 2026: 1000 } },
    invDays: { p1: { '2026-01-02': { value: 1001 }, '2026-01-03': { value: 1010 } } },
    holdings: [{ id: 'h1', accountId: 'a1', symbol: 'ENB', shares: 10 }],
    instruments: { ENB: { name: 'Enbridge', cur: 'CAD', price: 50, priceDate: '2026-01-02' } },
  };
  for (let i = 0; i < n; i++) d.records.push({ id: 'e' + i, accountId: 'a1', text: 'Item ' + i, category: 'Groceries', amount: -10 - i, date: '2026-01-0' + (i + 1), createdAt: '2026-01-01T00:00:00.000Z', deleted: false, deletedAt: null });
  return d;
}

test('import then export gives back the same ledger', async () => {
  const { Store } = loadStore();
  Store.open('test');
  const d = sampleLedger();
  await Store.importAll(d);
  assert.equal(canon(Store.exportAll()), canon(d));
});

test('export writes every collection, even when empty', async () => {
  const { Store } = loadStore();
  Store.open('test');
  await Store.importAll({ version: 7, settings: {}, categories: [], accounts: [] });
  const out = Store.exportAll();
  for (const k of ['accounts', 'recurring', 'records', 'vehicles', 'services', 'portfolios', 'holdings', 'reconciliations', 'instruments', 'invDays', 'invStart']) {
    assert.ok(k in out, 'missing key ' + k);
  }
});

test('unknown top-level keys survive a round trip', async () => {
  const { Store } = loadStore();
  Store.open('test');
  const d = sampleLedger(); d.futureThing = { x: [1, 2] };
  await Store.importAll(d);
  assert.equal(canon(Store.exportAll().futureThing), canon({ x: [1, 2] }));
});

test('a commit with no changes writes nothing', async () => {
  const { Store } = loadStore();
  Store.open('test');
  const d = sampleLedger();
  await Store.importAll(d);
  await Store.commit(d);
  assert.deepEqual({ set: Store.lastWrite.set, del: Store.lastWrite.del, batches: Store.lastWrite.batches }, { set: 0, del: 0, batches: 0 });
});

test('changing one entry writes exactly one document', async () => {
  const { Store } = loadStore();
  Store.open('test');
  const d = sampleLedger();
  await Store.importAll(d);
  d.records[1].amount = -99;
  await Store.commit(d);
  assert.deepEqual({ set: Store.lastWrite.set, del: Store.lastWrite.del }, { set: 1, del: 0 });
});

test('adding an entry writes one document; removing one deletes one', async () => {
  const { Store } = loadStore();
  Store.open('test');
  const d = sampleLedger();
  await Store.importAll(d);
  d.records.push({ id: 'new1', accountId: 'a2', text: 'New', category: '', amount: -5, date: '2026-02-02', createdAt: 'x', deleted: false, deletedAt: null });
  await Store.commit(d);
  assert.deepEqual({ set: Store.lastWrite.set, del: Store.lastWrite.del }, { set: 1, del: 0 });
  d.records = d.records.filter(r => r.id !== 'e0');
  await Store.commit(d);
  assert.deepEqual({ set: Store.lastWrite.set, del: Store.lastWrite.del }, { set: 0, del: 1 });
});

test('removing an early entry does not rewrite the entries after it', async () => {
  const { Store } = loadStore();
  Store.open('test');
  const d = sampleLedger(200);
  await Store.importAll(d);
  d.records = d.records.filter(r => r.id !== 'e0');
  await Store.commit(d);
  assert.deepEqual({ set: Store.lastWrite.set, del: Store.lastWrite.del }, { set: 0, del: 1 });
  const out = Store.exportAll();
  assert.equal(canon(out.records), canon(d.records));          // and the order is still right
});

test('an edit to a reconciliation or a day value writes only that document', async () => {
  const { Store } = loadStore();
  Store.open('test');
  const d = sampleLedger();
  await Store.importAll(d);
  d.reconciliations['a1|2026-01'].difference = 4;
  await Store.commit(d);
  assert.deepEqual({ set: Store.lastWrite.set, del: Store.lastWrite.del }, { set: 1, del: 0 });
  d.invDays.p1['2026-01-03'].value = 1020;
  await Store.commit(d);
  assert.deepEqual({ set: Store.lastWrite.set, del: Store.lastWrite.del }, { set: 1, del: 0 });
});

test('a change to settings writes only the meta document', async () => {
  const { Store } = loadStore();
  Store.open('test');
  const d = sampleLedger();
  await Store.importAll(d);
  d.settings.horizonMonths = 6;
  await Store.commit(d);
  assert.deepEqual({ set: Store.lastWrite.set, del: Store.lastWrite.del }, { set: 1, del: 0 });
});

test('large changes are sent in batches of at most 500 writes', async () => {
  const { Store } = loadStore();
  Store.open('test');
  const d = sampleLedger(0);
  await Store.importAll(d);
  for (let i = 0; i < 1200; i++) d.records.push({ id: 'b' + i, accountId: 'a1', text: 'Bulk', category: '', amount: -1, date: '2026-03-01', createdAt: 'x', deleted: false, deletedAt: null });
  await Store.commit(d);
  assert.equal(Store.lastWrite.set, 1200);
  assert.equal(Store.lastWrite.batches, 3);
});

test('an item without an id is refused with a clear message', async () => {
  const { Store } = loadStore();
  Store.open('test');
  const d = sampleLedger(); delete d.records[0].id;
  await assert.rejects(() => Store.importAll(d), /has no id/);
});

test('remote changes reach the listener and are not written back', async () => {
  const { Store } = loadStore();
  Store.open('test');
  const d = sampleLedger();
  await Store.importAll(d);
  let heard = null;
  Store.onRemoteChange(ch => { heard = ch; });
  const changed = { collection: 'entries', id: 'e1', seq: 2, data: Object.assign({}, d.records[1], { amount: -777 }) };
  await Store._simulateRemote({ set: [changed] });
  assert.equal(heard.set.length, 1);
  // the local copy now has the remote value, so committing the same data writes nothing
  d.records[1].amount = -777;
  await Store.commit(d);
  assert.deepEqual({ set: Store.lastWrite.set, del: Store.lastWrite.del }, { set: 0, del: 0 });
});

// A fake cloud backend: keeps documents in a Map and records every batch it is asked to write.
function fakeCloud(initial = []) {
  const docs = new Map(initial.map(d => [d.collection + '\u0001' + d.id, d]));
  const batches = [];
  return {
    cloud: true, docs, batches,
    async readAll() { return Array.from(docs.values()); },
    async write(b) {
      batches.push(b);
      for (const d of b.set) docs.set(d.collection + '\u0001' + d.id, d);
      for (const d of b.del) docs.delete(d.collection + '\u0001' + d.id);
    }
  };
}

test('attach loads the stored documents, and a commit then writes only real changes', async () => {
  const { Store, storeBuild } = loadStore();
  const d = sampleLedger();
  const seeded = storeBuild(d, new Map());
  const be = fakeCloud(Array.from(seeded.values()));
  const docs = await Store.attach('L1', be);
  assert.equal(docs.length, seeded.size);
  assert.equal(Store.isCloud, true);
  const loaded = docs.length;
  await Store.commit(d);                                   // nothing changed
  assert.deepEqual({ set: Store.lastWrite.set, del: Store.lastWrite.del }, { set: 0, del: 0 });
  d.records[0].amount = -77;
  await Store.commit(d);
  assert.deepEqual({ set: Store.lastWrite.set, del: Store.lastWrite.del }, { set: 1, del: 0 });
  assert.equal(be.batches.length, 1);
  assert.ok(loaded > 0);
});

test('importAll on a cloud ledger writes the new data and deletes what is no longer there', async () => {
  const { Store, storeBuild, storeRead } = loadStore();
  const old = sampleLedger();
  const be = fakeCloud(Array.from(storeBuild(old, new Map()).values()));
  await Store.attach('L1', be);
  const fresh = sampleLedger(); fresh.records = [fresh.records[0]];   // drop two entries
  fresh.holdings = [];
  await Store.importAll(fresh);
  // a full import rewrites every document in the new data and deletes the three that are gone (two entries, one holding)
  assert.deepEqual({ set: Store.lastWrite.set, del: Store.lastWrite.del }, { set: storeBuild(fresh, new Map()).size, del: 3 });
  const stored = Array.from(be.docs.values());
  assert.equal(stored.filter(x => x.collection === 'entries').length, 1);
  assert.equal(stored.filter(x => x.collection === 'holdings').length, 0);
  assert.equal(canon(storeRead(stored).records), canon(fresh.records));
});

test('a new cloud ledger starts empty and fills when the default data is imported', async () => {
  const { Store } = loadStore();
  const be = fakeCloud([]);
  const docs = await Store.attach('L2', be);
  assert.equal(docs.length, 0);
  await Store.importAll({ version: 7, settings: {}, categories: [], accounts: [] });
  assert.ok(be.docs.size > 0);
});

test('a change from the cloud is applied without being written back', async () => {
  const { Store, storeBuild, storeRead } = loadStore();
  const d = sampleLedger();
  const seeded = storeBuild(d, new Map());
  const be = fakeCloud(Array.from(seeded.values()));
  await Store.attach('L1', be);
  const writesBefore = be.batches.length;
  // another device changed one entry
  const other = JSON.parse(JSON.stringify(d)); other.records[0].amount = -500;
  const theirs = storeBuild(other, new Map());
  const entry = Array.from(theirs.values()).find(x => x.collection === 'entries' && x.id === d.records[0].id);
  assert.equal(Store.applyRemote({ set: [entry] }), true);
  assert.equal(Store.applyRemote({ set: [entry] }), false);          // the same change again changes nothing
  assert.equal(be.batches.length, writesBefore);                     // nothing written back
  assert.equal(storeRead(Store.docs()).records[0].amount, -500);
  await Store.commit(storeRead(Store.docs()));                       // and the next local save sees no difference
  assert.deepEqual({ set: Store.lastWrite.set, del: Store.lastWrite.del }, { set: 0, del: 0 });
});

test('a deletion from the cloud removes the document from the Store', async () => {
  const { Store, storeBuild, storeRead } = loadStore();
  const d = sampleLedger();
  const be = fakeCloud(Array.from(storeBuild(d, new Map()).values()));
  await Store.attach('L1', be);
  assert.equal(Store.applyRemote({ del: [{ collection: 'entries', id: d.records[1].id }] }), true);
  assert.equal(storeRead(Store.docs()).records.length, d.records.length - 1);
});
