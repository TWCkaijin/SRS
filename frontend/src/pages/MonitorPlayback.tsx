import { useEffect, useRef, useState } from 'react';
import { Minimize, Presentation } from 'lucide-react';
import type { MonitorState, Node, SnapshotGpu } from '../types';
import { formatMemory, percent } from '../utils';
import { Button } from '../ui';
import './playback.css';

type Host = {
  node: Node;
  result?: MonitorState['results'][string];
  stateLabel: string;
  readingFailed: boolean;
  readingOK: boolean;
};

// Maximize the smallest usable card dimension for a roughly 2:1 tile.
function gridColumns(count: number, width: number, height: number) {
  let best = 1, score = 0;
  for (let columns = 1; columns <= count; columns++) {
    const size = Math.min(width / (2 * columns), height / Math.ceil(count / columns));
    if (size > score) { best = columns; score = size; }
  }
  return best;
}

function rate(value?: number | null) {
  return value == null ? '—' : Math.round(value) + '%';
}

function GpuChart({ gpus }: { gpus: SnapshotGpu[] }) {
  const rows = Math.ceil(gpus.length / 8);
  const columns = Math.ceil(gpus.length / rows);
  return <div className="playback-gpus" role="group" aria-label="GPU 使用率"
    style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
    {gpus.map(gpu => {
      const usage = gpu.utilization_percent;
      return <div className="playback-gpu" key={gpu.uuid || gpu.index} title={gpu.name}>
        <strong>{rate(usage)}</strong>
        <div className="playback-track" aria-hidden="true">
          {usage != null && <div style={{ height: `${usage}%` }} />}
        </div>
        <span>GPU {gpu.index}</span>
      </div>;
    })}
  </div>;
}

function Tile({ host, failed }: { host: Host; failed: boolean }) {
  const { node, result, stateLabel, readingOK, readingFailed } = host;
  const name = node.ssh_connection?.display_name || node.alias;
  const status = failed ? '更新失敗' : stateLabel === 'Pending' ? '等待中' : stateLabel;
  const snapshot = !failed && readingOK ? result?.snapshot : null;
  const cpu = snapshot?.cpu_percent;
  const ram = percent(snapshot?.memory_used_mb, snapshot?.memory_total_mb);
  const cores = node.ssh_connection?.profile?.logical_cpus ?? node.hardware?.logical_cpus;
  // Tiles mount for one playback session. Ignore gaps and failed samples.
  const [peakCpu, setPeakCpu] = useState(cpu);
  const [peakRam, setPeakRam] = useState(ram);
  useEffect(() => {
    if (cpu != null) setPeakCpu(previous => Math.max(previous ?? 0, cpu));
    if (ram != null) setPeakRam(previous => Math.max(previous ?? 0, ram));
  }, [cpu, ram]);

  return <li className="playback-tile" data-tone={failed || readingFailed ? 'error' : snapshot ? 'live' : 'idle'}>
    <div className="playback-content">
      <div className="playback-heading">
        <strong title={name}>{name}</strong>
        <span>{status}</span>
      </div>
      {snapshot && <>
        <div className="playback-readings">
          <div>
            <strong>CPU {rate(cpu)}</strong>
            <span>最高 {rate(peakCpu)}{cores != null && ` · ${cores} 核心`}</span>
          </div>
          <div>
            <strong>RAM {rate(ram)}</strong>
            <span>最高 {rate(peakRam)}{snapshot.memory_total_mb != null && ` · ${formatMemory(snapshot.memory_total_mb)}`}</span>
          </div>
        </div>
        {snapshot.gpu_error ? <span className="playback-note">GPU 不可用</span>
          : snapshot.gpus?.length ? <GpuChart gpus={snapshot.gpus} />
          : <span className="playback-note">未回報 GPU</span>}
      </>}
    </div>
  </li>;
}

export function MonitorPlayback({ hosts, failed }: { hosts: Host[]; failed: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const grid = useRef<HTMLUListElement>(null);
  const ownsFullscreen = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!playing) return;
    const panel = dialog.current!;
    const observer = new ResizeObserver(([entry]) => setSize(entry.contentRect));
    observer.observe(grid.current!);
    function close() { panel.close(); }
    function fullscreenChanged() {
      if (ownsFullscreen.current && !document.fullscreenElement) close();
    }
    document.addEventListener('fullscreenchange', fullscreenChanged);
    window.addEventListener('hashchange', close);
    return () => {
      observer.disconnect();
      document.removeEventListener('fullscreenchange', fullscreenChanged);
      window.removeEventListener('hashchange', close);
      if (ownsFullscreen.current && document.fullscreenElement === document.documentElement) {
        void document.exitFullscreen().catch(() => {});
      }
      ownsFullscreen.current = false;
    };
  }, [playing]);

  function play() {
    dialog.current!.showModal();
    setSize(grid.current!.getBoundingClientRect());
    setPlaying(true);
    // The viewport-sized dialog also works when fullscreen is unavailable.
    if (document.fullscreenEnabled && !document.fullscreenElement) {
      ownsFullscreen.current = true;
      void document.documentElement.requestFullscreen().catch(() => { ownsFullscreen.current = false; });
    }
  }

  const columns = playing ? gridColumns(hosts.length, size.width, size.height) : 1;
  const rows = Math.max(1, Math.ceil(hosts.length / columns));
  const gap = Math.min(12, size.width / columns * .05, size.height / rows * .06);
  return <>
    <Button disabled={!hosts.length} onClick={play}><Presentation size={16} />播放模式</Button>
    <dialog className="monitor-playback" ref={dialog} aria-label="主機監控播放模式" onClose={() => setPlaying(false)}>
      <div className="playback-bar">
        <strong>主機監控 · {hosts.length} 台</strong>
        <Button onClick={() => dialog.current?.close()}><Minimize size={16} />退出播放</Button>
      </div>
      <ul ref={grid} style={{ gap, gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {playing && hosts.map(host => <Tile key={host.node.id} host={host} failed={failed} />)}
      </ul>
      {!hosts.length && <p>尚無主機</p>}
    </dialog>
  </>;
}
