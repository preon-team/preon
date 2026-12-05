export function executionLocation(provider, resourceId) {
  if (provider === 'teams') {
    const parts = /^(channel:[^:]+:[^:]+)(?::thread:(\d+))?$/.exec(resourceId || '');
    return { channel: parts?.[1] || resourceId, thread: parts?.[2] };
  }
  const [channel, thread] = String(resourceId || '').split(':');
  return { channel, thread };
}

export function executionThread(provider, channel, id) {
  return provider === 'teams' ? `${channel}:thread:${id}` : `${channel}:${id}`;
}
