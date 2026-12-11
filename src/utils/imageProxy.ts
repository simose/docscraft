/**
 * 把外链图片地址转换成同源代理地址，避免导出 PNG 时跨域图片污染 canvas。
 * 已经是代理地址、data URL 或相对地址则原样返回。
 */
export function proxiedImageUrl(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  // 已是代理地址 / data URL / blob / 相对路径：无需再包一层
  if (
    trimmed.startsWith('/api/image-proxy') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return `/api/image-proxy?url=${encodeURIComponent(trimmed)}`;
}
