import { useEffect, useRef, useState } from 'react';
import { Minimize, Presentation } from 'lucide-react';
import type { MonitorState, Node } from '../types';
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

function percent(value?: number) {
  return value == null ? '—' : Math.round(value) + '%';
}

function Tile({ host, failed }: { host: Host; failed: boolean }) {
  const { node, result, stateLabel, readingOK, readingFailed } = host;
  const name = node.ssh_connection?.display_name || node.alias;
  const status = failed ? '更新失敗' : stateLabel === 'Pending' ? '等待中' : stateLabel;
  const snapshot = !failed && readingOK ? result?.snapshot : null;
  const ram = snapshot?.memory_total_mb && snapshot.memory_used_mb != null
    ? snapshot.memory_used_mb / snapshot.memory_total_mb * 100 : undefined;
  const gpu = snapshot?.gpus?.flatMap(g => g.utilization_percent == null ? [] : [g.utilization_percent]);
  return <li className="playback-tile" data-tone={failed || readingFailed ? 'error' : snapshot ? 'live' : 'idle'}>
    <strong title={name}>{name}</strong>
    <span>{status}</span>
    {snapshot && <div className="playback-readings">
      <span>CPU {percent(snapshot.cpu_percent)}</span>
      <span>RAM {percent(ram)}</span>
      {snapshot.gpu_error ? <span>GPU 不可用</span> : gpu?.length ? <span>GPU 最高 {percent(Math.max(...gpu))}</span> : null}
    </div>}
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
