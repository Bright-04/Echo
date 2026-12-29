import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { io } from 'socket.io-client';
import { useSocket } from './useSocket';

vi.mock('socket.io-client', () => ({ io: vi.fn() }));

afterEach(() => vi.unstubAllGlobals());

it('reports a channel the user was removed from', async () => {
  const handlers = new Map<string, (data: unknown) => void>();
  const socket = {
    on: (event: string, handler: (data: unknown) => void) => handlers.set(event, handler),
    disconnect: vi.fn(),
  };
  vi.mocked(io).mockReturnValue(socket as unknown as ReturnType<typeof io>);
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ token: 'token' })));
  const onChannelRemoved = vi.fn();

  renderHook(() =>
    useSocket(undefined, undefined, undefined, undefined, undefined, undefined, onChannelRemoved),
  );
  await waitFor(() => expect(handlers.has('channel:removed')).toBe(true));
  handlers.get('channel:removed')?.({ channelId: 'c1' });

  expect(onChannelRemoved).toHaveBeenCalledWith({ channelId: 'c1' });
});
