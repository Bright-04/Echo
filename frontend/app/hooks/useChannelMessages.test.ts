import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { authFetch } from '@/lib/apiClient';
import { useChannelMessages } from './useChannelMessages';

vi.mock('@/lib/apiClient', () => ({ authFetch: vi.fn() }));
const fetchMock = vi.mocked(authFetch);

const message = (n: number, channelId = 'c1') => ({
  id: `m${n}`,
  channelId,
  content: `message ${n}`,
  createdAt: `2026-01-01T00:00:0${n}.000Z`,
});
const respond = (items: object[], nextCursor: string | null) =>
  new Response(JSON.stringify({ items, nextCursor }), { status: 200 });

function setup(channelId = 'c1') {
  const view = renderHook(({ id }) => useChannelMessages(id), { initialProps: { id: channelId } });
  return { ...view, ids: () => view.result.current.messages.map((m) => m.id) };
}

describe('useChannelMessages', () => {
  beforeEach(() => fetchMock.mockReset());

  it('loads the newest page, then puts older ones in front', async () => {
    fetchMock.mockResolvedValueOnce(respond([message(3), message(4)], 'm3'));
    fetchMock.mockResolvedValueOnce(respond([message(1), message(2)], null));
    const { result, ids } = setup();

    await act(() => result.current.loadLatest());
    expect(ids()).toEqual(['m3', 'm4']);
    expect(result.current.hasOlder).toBe(true);

    await act(() => result.current.loadOlder());
    expect(ids()).toEqual(['m1', 'm2', 'm3', 'm4']);
    expect(result.current.hasOlder).toBe(false);
    expect(String(fetchMock.mock.calls[1][0])).toMatch(/\/channels\/c1\/messages\?before=m3$/);
  });

  it('asks for a page once when loadOlder is called twice in a row', async () => {
    fetchMock.mockResolvedValueOnce(respond([message(3)], 'm3'));
    fetchMock.mockResolvedValue(respond([message(2)], null));
    const { result } = setup();
    await act(() => result.current.loadLatest());
    await act(async () => {
      await Promise.all([result.current.loadOlder(), result.current.loadOlder()]);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('drops an older page that arrives after switching channel', async () => {
    let finishOlder: (r: Response) => void = () => {};
    fetchMock.mockResolvedValueOnce(respond([message(3)], 'm3'));
    fetchMock.mockReturnValueOnce(new Promise((resolve) => (finishOlder = resolve)));
    fetchMock.mockResolvedValueOnce(respond([message(9, 'c2')], null));
    const { result, rerender, ids } = setup();

    await act(() => result.current.loadLatest());
    let older: Promise<void> = Promise.resolve();
    act(() => {
      older = result.current.loadOlder();
    });
    rerender({ id: 'c2' });
    await act(() => result.current.loadLatest());
    await act(async () => {
      finishOlder(respond([message(1)], null));
      await older;
    });

    expect(ids()).toEqual(['m9']);
    expect(result.current.loadingOlder).toBe(false);
  });

  it('adds a live message once, and only to its own channel', async () => {
    fetchMock.mockResolvedValueOnce(respond([message(1)], null));
    const { result, ids } = setup();
    await act(() => result.current.loadLatest());
    act(() => {
      result.current.addMessage(message(2));
      result.current.addMessage(message(2));
      result.current.addMessage(message(3, 'c2'));
    });
    expect(ids()).toEqual(['m1', 'm2']);
  });

  it('keeps the cursor when an older page fails, so it can be retried', async () => {
    fetchMock.mockResolvedValueOnce(respond([message(3)], 'm3'));
    fetchMock.mockResolvedValueOnce(new Response('{"message":"boom"}', { status: 500 }));
    const { result, ids } = setup();
    await act(() => result.current.loadLatest());
    await act(async () => {
      await expect(result.current.loadOlder()).rejects.toThrow('boom');
    });
    await waitFor(() => expect(result.current.loadingOlder).toBe(false));
    expect(ids()).toEqual(['m3']);
    expect(result.current.hasOlder).toBe(true);
  });
});
