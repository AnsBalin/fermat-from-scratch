import test from 'node:test';
import assert from 'node:assert/strict';
import { keyOf, merge, pack, parse, toRows, unpack, type Bookmark } from './bookmarks.ts';
import type { SearchRecord } from './search.ts';

const record = (type: SearchRecord['type'], id: string, kind: string, name: string, code: string, url: string): SearchRecord => ({ id, type, kind, name, code, url, place: '', text: '', uses: 0 });
const records = [
  record('unit', 'groups', 'Unit', 'Groups', 'ALG 101', '/contents/groups/'),
  record('unit', 'curves', 'Unit', 'Curves', 'EC 201', '/contents/curves/'),
  record('page', '0001', 'Page', 'Tenth', 'ALG 101.10', '/nodes/0001/'),
  record('page', '0002', 'Page', 'Second', 'ALG 101.2', '/nodes/0002/'),
  record('page', '0003', 'Page', 'Curves, an overview', 'EC 201', '/nodes/0003/'),
  record('result', '0190', 'Lemma', "Bézout's lemma", 'ALG 101.2.1', '/nodes/0002/#r-0190'),
];
const url = (id: string) => `/nodes/${id}/`;
const list: Bookmark[] = [
  { page: '0003', at: 10 },
  { page: '0001', at: 50 },
  { page: '0002', spot: 'δοκιμή--1', text: 'Values of ψ “at” 1', at: 30 },
  { page: '0002', spot: 'r-0190', at: 20 },
  { page: '0002', at: 40 },
];

test('a list survives the trip through a link', () => {
  assert.deepEqual(unpack(pack(list)), list);
  assert.match(pack(list), /^[\w-]+$/);
});

test('damaged or hostile data gives no bookmarks and no error', () => {
  for (const s of ['', '%%%', 'abc', pack([]), btoa('{"a":1}'), btoa('[1,null,["../x",1]]')]) assert.deepEqual(unpack(s), []);
  for (const s of [null, '', 'nonsense', '{}', '[null,3,{"page":"javascript:"}]']) assert.deepEqual(parse(s), []);
  assert.ok(parse('[{"page":"0001","at":99999999999}]')[0].at < 99999999999, 'not saved in the future');
});

test('merging keeps what is there and knows a result by its id, whichever page it is on', () => {
  const moved = { page: '0001', spot: 'r-0190', at: 99 };
  assert.equal(keyOf(moved), keyOf(list[3]));
  assert.deepEqual(merge(list, [moved, { page: '0003', at: 99 }]), list);
  assert.equal(merge(list, [{ page: '0001', spot: 'proof', at: 1 }]).length, list.length + 1);
});

test('a link copied when places still had a number opens', () => {
  assert.deepEqual(unpack(btoa('[["0002",30,"proof",4,"Proof"]]')), [{ page: '0002', at: 30, spot: 'proof', text: 'Proof' }]);
});

test('the list has the newest first, with names from the index', () => {
  const rows = toRows(list, records, url);
  assert.deepEqual(rows.map((r) => r.label), ['Page ALG 101.10', 'Page ALG 101.2', 'Section', 'Lemma ALG 101.2.1', 'Page EC 201']);
  assert.equal(rows[2].url, `/nodes/0002/#${encodeURIComponent('δοκιμή--1')}`);
  assert.equal(rows[3].place, 'Second');
  const tied = [{ page: '0001', at: 5 }, { page: '0002', at: 5 }];
  assert.deepEqual(toRows(tied, records, url).map((r) => r.name), ['Second', 'Tenth']);
});

test('a result is followed to its new page, and a page that has gone is still listed', () => {
  const rows = toRows([{ page: '00ZZ', at: 1 }, { page: '0001', spot: 'r-0190', at: 2 }], records, url);
  assert.deepEqual(rows.map((r) => r.url), ['/nodes/0002/#r-0190', '/nodes/00ZZ/']);
});
