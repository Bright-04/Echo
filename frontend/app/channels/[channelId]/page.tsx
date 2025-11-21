import React from 'react';
import ClientChannel from './client';

type PromiseParams = Promise<{ channelId?: string } | undefined> | undefined;

export default async function Page({ params }: { params?: PromiseParams }) {
  // Next may pass `params` as a Promise; await it (awaiting a non-promise is safe).
  const resolved = await params;
  const channelId = resolved?.channelId ?? '';
  return <ClientChannel channelId={channelId} />;
}
