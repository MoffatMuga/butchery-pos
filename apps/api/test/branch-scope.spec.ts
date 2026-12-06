import assert from 'node:assert/strict';
import { inBranch } from '../src/common/branch-scope';

// no branch asked: everything
assert.deepEqual(inBranch(undefined, 'm'), {});
// the main branch also owns old records that have no branch
assert.deepEqual(inBranch('m', 'm'), { OR: [{ branchId: 'm' }, { branchId: null }] });
// any other branch only owns its own records
assert.deepEqual(inBranch('b2', 'm'), { branchId: 'b2' });
assert.deepEqual(inBranch('b2', null), { branchId: 'b2' });
console.log('branch-scope ok');
