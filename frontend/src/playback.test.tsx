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
