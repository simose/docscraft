/**
 * 带超时的 fetch 封装。
 * 翻译类请求超过指定时间仍未返回时，主动中断（abort）并抛出 FetchTimeoutError，
 * 让界面能明确提示用户「当前情况」，而不是一直转圈。
 */

export const TRANSLATE_TIMEOUT_MS = 10000;

export class FetchTimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`request timed out after ${timeoutMs}ms`);
    this.name = 'FetchTimeoutError';
    this.timeoutMs = timeoutMs;
  }
}

export function isTimeoutError(err: any): boolean {
  return err instanceof FetchTimeoutError || err?.name === 'FetchTimeoutError';
}

type FetchInput = Parameters<typeof fetch>[0];

export async function fetchWithTimeout(
  input: FetchInput,
  init: RequestInit = {},
  timeoutMs: number = TRANSLATE_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const externalSignal = init.signal;
  let timedOut = false;

  // 若调用方传入了外部 signal，一并把其中断转发到本次请求
  const forwardAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', forwardAbort, { once: true });
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (err: any) {
    if (timedOut) throw new FetchTimeoutError(timeoutMs);
    throw err;
  } finally {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', forwardAbort);
  }
}
