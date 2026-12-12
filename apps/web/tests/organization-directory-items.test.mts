import assert from 'node:assert/strict';
import test from 'node:test';
import {uniqueById} from '../src/features/organizations/directory-items.ts';

test('directory lists keep one card per record and preserve server order', () => {
  const first = {id:'468',name:'Chiến dịch đầu tiên'};
  const second = {id:'467',name:'Chiến dịch tiếp theo'};
  const third = {id:'18446744073709551615',name:'Mã 64 bit'};
  const source = Object.freeze([first,second,{...first,name:'Bản ghi trùng'},third]);

  assert.deepEqual(uniqueById(source),[first,second,third]);
  assert.equal(source.length,4);
});
