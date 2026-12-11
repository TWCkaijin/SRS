import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { MonitorPlayback } from './pages/MonitorPlayback';
import type { Node } from './types';

it('keeps all hosts on screen and removes readings when updates fail', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  try {
    const hosts = Array.from({ length: 37 }, (_, i) => ({
      node: { id: String(i), alias: 'Lab-' + i } as Node,
      stateLabel: i === 0 ? '已連線' : i === 1 ? '離線' : '未監控', readingOK: i === 0, readingFailed: i === 1,
      result: { status: 'online' as const, checked_at: '', error: null,
        snapshot: { status: 'online', source: 'ssh', collected_at: '', cpu_percent: 42, gpu_error: "nvidia-smi" } },
    }));
    const view = render(<MonitorPlayback hosts={hosts} failed={false} />);
    const panel = view.container.querySelector('dialog')!;
    panel.showModal = () => { panel.open = true; };
    fireEvent.click(screen.getByRole('button', { name: '播放模式' }));
    expect(within(panel).getAllByRole('listitem')).toHaveLength(37);
    expect(within(panel).getAllByText('未監控')).toHaveLength(35);
    expect(within(panel).getByText('離線')).toBeInTheDocument();
    expect(within(panel).getByText('CPU 42%')).toBeInTheDocument();
    expect(within(panel).getByText('GPU 不可用')).toBeInTheDocument();
    view.rerender(<MonitorPlayback hosts={hosts} failed />);
    expect(within(panel).queryByText('CPU 42%')).toBeNull();
    expect(within(panel).getByText('Lab-36')).toBeInTheDocument();
  } finally { vi.unstubAllGlobals(); }
});

it('shows every GPU and tracks CPU and RAM peaks only for the current playback', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  try {
    const gpus = Array.from({ length: 16 }, (_, index) => ({
      index, name: 'GPU', memory_used_mb: null, memory_total_mb: null,
      utilization_percent: index === 0 ? null : index * 5,
    }));
    function playback(cpu: number, ram: number) {
      const snapshot = { status: 'online', source: 'ssh', collected_at: '', cpu_percent: cpu,
        memory_total_mb: 100, memory_used_mb: ram, gpus };
      return <MonitorPlayback failed={false} hosts={[{
        node: { id: '1', alias: 'Lab' } as Node,
        stateLabel: '已連線', readingOK: true, readingFailed: false,
        result: { status: 'online', checked_at: '', error: null, snapshot },
      }]} />;
    }
    const view = render(playback(85, 40));
    const panel = view.container.querySelector('dialog')!;
    panel.showModal = () => { panel.open = true; };
    const start = screen.getByRole('button', { name: '播放模式' });
    fireEvent.click(start);
    view.rerender(playback(20, 75));
    view.rerender(playback(25, 55));
    expect(within(panel).getByText('CPU 25%')).toBeInTheDocument();
    expect(within(panel).getByText('RAM 55%')).toBeInTheDocument();
    expect(within(panel).getByText(/^最高 85%/)).toBeInTheDocument();
    expect(within(panel).getByText(/^最高 75%/)).toBeInTheDocument();
    const chart = within(panel).getByRole('group', { name: 'GPU 使用率' });
    expect(within(chart).getAllByText(/^GPU [0-9]+$/)).toHaveLength(16);
    expect(within(chart).getByText('—')).toBeInTheDocument();
    expect(within(chart).getByText('75%')).toBeInTheDocument();
    panel.open = false;
    fireEvent(panel, new Event('close'));
    fireEvent.click(start);
    expect(within(panel).getByText(/^最高 25%/)).toBeInTheDocument();
    expect(within(panel).getByText(/^最高 55%/)).toBeInTheDocument();
  } finally { vi.unstubAllGlobals(); }
});
