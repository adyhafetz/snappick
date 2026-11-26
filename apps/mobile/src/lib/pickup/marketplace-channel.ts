import { supabase } from '@/lib/supabase';

type Listener = { onRefresh: () => void; onStatus?: (status: string) => void };

// Activity and Collect both listen for marketplace changes. The client gives one channel per topic, so when each screen
// created and removed "its own", leaving one screen silently stopped the other. Here they share one channel, which is
// removed only when the last listener goes.
const listeners = new Set<Listener>();
let channel: ReturnType<typeof supabase.channel> | null = null;
let lastStatus: string | null = null;

export function subscribeMarketplace(onRefresh: () => void, onStatus?: (status: string) => void): () => void {
  const listener = { onRefresh, onStatus };
  listeners.add(listener);
  if (!channel) {
    channel = supabase
      .channel('pickup-marketplace')
      .on('broadcast', { event: 'refresh' }, () => listeners.forEach((l) => l.onRefresh()))
      .subscribe((status: string) => {
        lastStatus = status;
        listeners.forEach((l) => l.onStatus?.(status));
      });
  } else if (lastStatus) {
    onStatus?.(lastStatus);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && channel) {
      const gone = channel;
      channel = null;
      lastStatus = null;
      void supabase.removeChannel(gone);
    }
  };
}
