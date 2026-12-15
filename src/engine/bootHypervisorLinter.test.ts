import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAndLintMkifsBuild, parseAndLintQvmConf } from './bootHypervisorLinter';
import {
  MKIFS_BUGGY_BUILD,
  MKIFS_HARDENED_BUILD,
  QVMCONF_BUGGY,
  QVMCONF_HARDENED,
} from '../data/bootHypervisorPresets';

test('mkifs .build validator catches buggy draft errors and certifies hardened production build', () => {
  const buggy = parseAndLintMkifsBuild(MKIFS_BUGGY_BUILD);
  assert.equal(buggy.instrumentedKernel, false);
  assert.equal(buggy.sloggerConfigured, false);
  assert.equal(buggy.secpolTags.length, 0);
  assert.ok(buggy.diagnostics.length >= 4);
  assert.ok(buggy.score < 50);
  assert.equal(buggy.libraries.find((l) => l.name === 'libc.so')?.present, false);
  assert.equal(buggy.libraries.find((l) => l.name === 'libsocket.so')?.present, false);

  const hardened = parseAndLintMkifsBuild(MKIFS_HARDENED_BUILD);
  assert.equal(hardened.instrumentedKernel, true);
  assert.equal(hardened.sloggerConfigured, true);
  assert.ok(hardened.secpolTags.includes('med_rt_t'));
  assert.equal(hardened.secpolTags.length, 4);
  assert.equal(hardened.kernelBinary, 'procnto-smp-instr');
  assert.equal(hardened.diagnostics.length, 0);
  assert.equal(hardened.score, 100);
  assert.equal(hardened.binaries.length, 4);
  assert.ok(hardened.binaries.every((b) => !b.insecure));
});

test('qvmconf auditor catches unpinned vCPUs, leaked MMIO, and rw shmem, and certifies hardened config', () => {
  const buggy = parseAndLintQvmConf(QVMCONF_BUGGY);
  assert.equal(buggy.isolationEnforced, false);
  assert.ok(buggy.diagnostics.length >= 4);
  assert.ok(buggy.score < 40);
  assert.equal(buggy.guests.length, 2);

  const hardened = parseAndLintQvmConf(QVMCONF_HARDENED);
  assert.equal(hardened.isolationEnforced, true);
  assert.equal(hardened.diagnostics.length, 0);
  assert.equal(hardened.score, 100);
  assert.deepEqual(hardened.guests[0].vcpus, [0, 1]);
  assert.deepEqual(hardened.guests[1].vcpus, [2, 3]);
  assert.equal(hardened.guests[1].shmemFlags, 'ro');
});
