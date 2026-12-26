import type { AskResponse } from './types';

export async function readAnswer(
  response: Response,
  show: (text: string) => void,
): Promise<AskResponse> {
  if (!response.headers?.get('content-type')?.includes('application/x-ndjson'))
    return response.json();
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Empty answer stream');
  const decoder = new TextDecoder();
  let buffer = '',
    text = '',
    pending = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split('\n');
      buffer = done ? '' : lines.pop()!;
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line);
        if (event.final) return event.final;
        if (typeof event.delta !== 'string') throw new Error('Invalid answer stream');
        text += event.delta;
        show(text);
        if (++pending % 8 === 0 && document.visibilityState === 'visible') {
          await new Promise((resolve) => setTimeout(resolve, 16));
        }
      }
      if (done) throw new Error('Answer interrupted. Please try again.');
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
