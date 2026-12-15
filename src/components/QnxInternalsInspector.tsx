import { useMemo } from 'react';
import {
  Activity,
  ArrowUpRight,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react';
import { computeQnxKernelSnapshot } from '../engine/qnxKernelInspector';
import { useWorkbench } from '../state/WorkbenchContext';
import { QnxThreadState } from '../types/workbench';

function stateBadgeClass(state: QnxThreadState): string {
  switch (state) {
    case 'STATE_RUNNING':
      return 'border-[#5E9E7A]/50 bg-[#5E9E7A]/15 text-[#86C4A1]';
    case 'STATE_REPLY':
      return 'border-[#C6A972]/50 bg-[#C6A972]/15 text-[#DEC08A]';
    case 'STATE_SEND':
      return 'border-[#C45C5C]/50 bg-[#C45C5C]/15 text-[#E58A8A]';
    case 'STATE_INTR':
      return 'border-[#D8DCE2]/45 bg-[#D8DCE2]/12 text-[#F2EFE9]';
    case 'STATE_RECEIVE':
    default:
      return 'border-[#34373D] bg-[#1E2024] text-[#B8BDC4]';
  }
}

export function QnxInternalsInspector() {
  const {
    mode,
    faults,
    latestTelemetry,
    forcePiBoost,
    toggleForcePiBoost,
    rogueEvents,
    simulateRogueAccess,
    clearRogueEvents,
    navigateTo,
  } = useWorkbench();

  const snapshot = useMemo(
    () =>
      computeQnxKernelSnapshot({
        tick: Math.floor(latestTelemetry.t / 8),
        mode,
        faults,
        forcePiBoost,
        rogueEvents,
      }),
    [latestTelemetry.t, mode, faults, forcePiBoost, rogueEvents]
  );

  const latestRogue = rogueEvents[0] ?? null;

  return (
    <div className="space-y-3" data-testid="qnx-kernel-inspector">
      {/* Compact Top Control & Priority Inheritance Status Banner */}
      <section className="flex flex-col justify-between gap-2.5 rounded-[5px] border border-[#282A2E] bg-[#17181B] px-3.5 py-2.5 xl:flex-row xl:items-center">
        <div className="flex min-w-0 items-center gap-2.5 text-xs">
          {mode === 'qnx_rt' ? (
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#86C4A1]" aria-hidden="true" />
          ) : (
            <ShieldAlert className="h-4 w-4 shrink-0 text-[#E58A8A]" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2">
              <span className="font-semibold text-[#F2EFE9]">
                QNX Neutrino 8.0 Microkernel Model (Deterministic Sim)
              </span>
              <span aria-hidden="true" className="text-[#4F545C]">·</span>
              <span
                data-testid="pi-status-label"
                className={`font-mono text-[11px] font-bold ${
                  snapshot.piElevationActive
                    ? 'text-[#C6A972]'
                    : mode === 'qnx_rt'
                      ? 'text-[#86C4A1]'
                      : 'text-[#E58A8A]'
                }`}
              >
                {snapshot.piElevationActive
                  ? 'PI BOOST ACTIVE (25r → 63r)'
                  : mode === 'qnx_rt'
                    ? 'ChannelCreate(0) PI ARMED'
                    : 'PRIORITY INVERSION RISK'}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#9DA3AC]">{snapshot.piSummary}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleForcePiBoost}
            aria-pressed={forcePiBoost}
            className={`inline-flex items-center gap-1.5 rounded-[4px] border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              forcePiBoost
                ? 'border-[#C6A972] bg-[#C6A972] text-[#0E0F10]'
                : 'border-[#C6A972]/50 bg-[#C6A972]/10 text-[#DEC08A] hover:bg-[#C6A972]/20'
            }`}
          >
            <Zap className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {forcePiBoost ? 'Release P63 PI Boost' : 'Trigger P63 MsgSendv() PI Boost'}
            </span>
          </button>

          <button
            type="button"
            onClick={simulateRogueAccess}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#C45C5C]/55 bg-[#C45C5C]/15 px-3 py-1.5 text-xs font-semibold text-[#E58A8A] transition-colors hover:bg-[#C45C5C]/25 whitespace-nowrap"
          >
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Simulate Rogue Process Access</span>
          </button>
        </div>
      </section>

      {/* Main Split Grid: Left = Live pidin + IPC State Table | Right = procmgr_ability Matrix + Rogue Block Log */}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        {/* Left 7 Cols: Live QNX pidin & Message-Passing State Inspector */}
        <section className="flex flex-col rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#24262A] pb-2.5">
            <div className="flex items-center gap-2">
              <Activity className="h-3.5 w-3.5 text-[#C6A972]" aria-hidden="true" />
              <div>
                <h2 className="text-xs font-bold text-[#F2EFE9]">
                  Simulated QNX <span className="font-mono">pidin</span> &amp; Synchronous IPC Thread States
                </h2>
                <p className="font-mono text-[10px] text-[#7E838B]">
                  Deterministic model of pidin -F &quot;%a %b %N %p %r %J %S&quot; · ChannelCreate(0) + MsgSendv/MsgReceivev/MsgReplyv
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('static-analysis', 'auditor', 'medical')}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C6A972] hover:underline whitespace-nowrap"
            >
              <span>Inspect C99 IPC</span>
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2.5 overflow-x-auto">
            <table
              data-testid="pidin-thread-table"
              className="w-full border-collapse text-left font-mono text-[11px]"
            >
              <thead>
                <tr className="border-b border-[#24262A] text-[10px] text-[#7E838B]">
                  <th className="py-2 pr-2.5">PID/TID</th>
                  <th className="py-2 pr-2.5">Process · secpol</th>
                  <th className="py-2 pr-2.5">Priority</th>
                  <th className="py-2 pr-2.5">CPU</th>
                  <th className="py-2 pr-2.5">Thread State</th>
                  <th className="py-2">IPC Channel / Syscall</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#222428]">
                {snapshot.threads.map((t) => (
                  <tr
                    key={`${t.pid}-${t.tid}`}
                    className={
                      t.piBoosted ? 'bg-[#C6A972]/10' : 'hover:bg-[#1C1E22]'
                    }
                  >
                    <td className="py-2.5 pr-2.5 text-[#9DA3AC] tabular-nums whitespace-nowrap">
                      {t.pid}/{t.tid}
                    </td>
                    <td className="py-2.5 pr-2.5 whitespace-nowrap">
                      <div className="font-semibold text-[#F2EFE9]">{t.process}</div>
                      <div className="text-[10px] text-[#7E838B]">[{t.secpolType}]</div>
                    </td>
                    <td className="py-2.5 pr-2.5 whitespace-nowrap tabular-nums">
                      {t.piBoosted ? (
                        <div>
                          <span className="font-bold text-[#DEC08A]">
                            {t.basePriority}r → {t.effectivePriority}r
                          </span>
                          <div className="text-[9px] font-semibold text-[#C6A972]">
                            PI BOOSTED
                          </div>
                        </div>
                      ) : (
                        <span className="font-semibold text-[#D4D8DE]">
                          {t.effectivePriority}r
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-2.5 text-[#B8BDC4] tabular-nums">r{t.cpu}</td>
                    <td className="py-2.5 pr-2.5 whitespace-nowrap">
                      <span
                        className={`inline-block rounded-[3px] border px-1.5 py-0.5 text-[10px] font-bold ${stateBadgeClass(
                          t.state
                        )}`}
                      >
                        {t.state}
                      </span>
                    </td>
                    <td className="py-2.5 text-[10px] text-[#B8BDC4]">
                      <div className="text-[#D4D8DE]">{t.ipcChannel}</div>
                      <div className="text-[#7E838B]">{t.lastSyscall}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Native IPC Scatter-Gather Call Flow Strip */}
          <div className="mt-3 rounded-[4px] border border-[#24262A] bg-[#111214] px-3 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-[#F2EFE9]">
                Zero-Copy IPC &amp; Resource Manager Endpoints
              </span>
              <span className="font-mono text-[10px] text-[#86C4A1]">
                _NTO_CHF_FIXED_PRIORITY: 0 channels
              </span>
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono text-[10px]">
              <div className="rounded-[3px] border border-[#24262A] bg-[#16181B] px-2.5 py-1.5">
                <div className="font-semibold text-[#C6A972]">/dev/meddrive_infusion</div>
                <div className="mt-0.5 text-[#9DA3AC]">io_read · io_write · io_devctl</div>
              </div>
              <div className="rounded-[3px] border border-[#24262A] bg-[#16181B] px-2.5 py-1.5">
                <div className="font-semibold text-[#C6A972]">/dev/robo_gimbal</div>
                <div className="mt-0.5 text-[#9DA3AC]">1 kHz Pulse + IST IRQ 42</div>
              </div>
              <div className="rounded-[3px] border border-[#24262A] bg-[#16181B] px-2.5 py-1.5">
                <div className="font-semibold text-[#C6A972]">/meddrive_adas_ring</div>
                <div className="mt-0.5 text-[#9DA3AC]">shm_open + typed_mem DMA</div>
              </div>
            </div>
          </div>
        </section>

        {/* Right 5 Cols: Live procmgr_ability() Security Policy Matrix + Rogue Block Log */}
        <section className="flex flex-col gap-3 xl:col-span-5">
          <div className="rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5">
            <div className="flex items-center justify-between gap-2 border-b border-[#24262A] pb-2.5">
              <div className="flex items-center gap-2">
                <Lock className="h-3.5 w-3.5 text-[#C6A972]" aria-hidden="true" />
                <div>
                  <h2 className="text-xs font-bold text-[#F2EFE9]">
                    Modeled <span className="font-mono">procmgr_ability()</span> Security Policy Matrix
                  </h2>
                  <p className="font-mono text-[10px] text-[#7E838B]">
                    Matches exported C99 PROCMGR_AOP_LOCK enforcement · Immutable post-init
                  </p>
                </div>
              </div>
              <span className="font-mono text-[10px] font-bold text-[#86C4A1]">LOCKED</span>
            </div>

            <div className="mt-2.5 divide-y divide-[#222428] text-xs">
              {snapshot.abilities.map((rule) => {
                const blockedNow = Boolean(rule.lastBlockedAttempt);
                return (
                  <div
                    key={rule.ability}
                    className={`py-2 ${blockedNow ? 'bg-[#C45C5C]/10 px-2 -mx-2 rounded-[3px]' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="font-semibold text-[#F2EFE9] truncate">
                        {rule.ability}
                      </span>
                      <span
                        className={`shrink-0 font-bold ${
                          rule.status === 'DENIED'
                            ? 'text-[#E58A8A]'
                            : rule.status === 'ENFORCED'
                              ? 'text-[#DEC08A]'
                              : 'text-[#86C4A1]'
                        }`}
                      >
                        {rule.locked ? `LOCKED/${rule.status}` : rule.status}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-[#7E838B]">
                      {rule.policy}
                    </div>
                    {rule.lastBlockedAttempt && (
                      <div className="mt-1 font-mono text-[10px] font-semibold text-[#E58A8A]">
                        Blocked: {rule.lastBlockedAttempt}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rogue Access Enforcement Feed */}
          <div className="flex flex-1 flex-col rounded-[5px] border border-[#282A2E] bg-[#17181B] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="h-3.5 w-3.5 text-[#C6A972]" aria-hidden="true" />
                <h2 className="text-xs font-bold text-[#F2EFE9]">
                  Kernel Security Enforcement Log
                </h2>
              </div>
              {rogueEvents.length > 0 && (
                <button
                  type="button"
                  onClick={clearRogueEvents}
                  className="text-[11px] font-medium text-[#9DA3AC] hover:text-[#F2EFE9]"
                >
                  Clear ({rogueEvents.length})
                </button>
              )}
            </div>

            {latestRogue ? (
              <div
                role="status"
                data-testid="rogue-block-banner"
                className="mt-2 rounded-[4px] border border-[#C45C5C]/60 bg-[#C45C5C]/12 p-2.5 font-mono text-[11px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#E58A8A]">
                    QNX BLOCKED ({latestRogue.errnoCode}) · {latestRogue.targetPath}
                  </span>
                  <span className="text-[10px] text-[#9DA3AC]">{latestRogue.timestamp}</span>
                </div>
                <div className="mt-1 text-[#F2EFE9]">
                  {latestRogue.attackerProc} (uid={latestRogue.attackerUid}, type={latestRogue.secpolType}) →{' '}
                  {latestRogue.syscall}
                </div>
                <p className="mt-1 font-sans text-[11px] text-[#D4D8DE]">{latestRogue.summary}</p>
              </div>
            ) : (
              <div className="mt-2 rounded-[4px] border border-[#24262A] bg-[#111214] p-3 text-xs text-[#9DA3AC]">
                Click <strong className="text-[#F2EFE9]">Simulate Rogue Process Access</strong> to test QNX{' '}
                <span className="font-mono text-[#DEC08A]">procmgr_ability()</span> +{' '}
                <span className="font-mono text-[#DEC08A]">secpol</span> rejecting unauthorized writes to{' '}
                <span className="font-mono text-[#F2EFE9]">/dev/meddrive_infusion</span> with{' '}
                <span className="font-mono text-[#E58A8A]">EPERM / EACCES</span>.
              </div>
            )}

            {rogueEvents.length > 1 && (
              <div className="mt-2 max-h-28 space-y-1.5 overflow-y-auto font-mono text-[10px]">
                {rogueEvents.slice(1).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-2 rounded-[3px] border border-[#232529] bg-[#111214] px-2.5 py-1.5"
                  >
                    <span className="truncate text-[#D4D8DE]">
                      <strong className="text-[#E58A8A]">{ev.errnoCode}</strong> {ev.attackerProc} →{' '}
                      {ev.targetPath}
                    </span>
                    <span className="shrink-0 text-[#7E838B]">{ev.deniedAbility}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
