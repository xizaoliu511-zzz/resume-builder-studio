// JD 接收：浏览器扩展把岗位描述编码进 URL hash（#jd=...），工具箱读取后预填到各模块。
// 与 #share= 只读分享视图互不干扰（App 只识别 #share=）。

export function encodePayload(text) {
  const value = String(text || '');
  if (!value) return '';
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodePayload(encoded) {
  if (!encoded || typeof encoded !== 'string') return '';
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

// 构造带 JD 的工具箱链接；会清掉原有 hash，避免与 #share= 混用。
export function buildInboxUrl(base, { jd, company, position } = {}) {
  const clean = String(base || '').split('#')[0];
  const params = new URLSearchParams();
  const jdEncoded = encodePayload(jd);
  if (jdEncoded) params.set('jd', jdEncoded);
  const companyEncoded = encodePayload(company);
  if (companyEncoded) params.set('company', companyEncoded);
  const positionEncoded = encodePayload(position);
  if (positionEncoded) params.set('position', positionEncoded);
  const query = params.toString();
  return query ? `${clean}#${query}` : clean;
}

// 从 URL 读取扩展传入的 JD；无有效 jd 返回 null。
export function readJdFromUrl(url) {
  const hash = String(url || '').split('#')[1] || '';
  if (!hash) return null;
  const params = new URLSearchParams(hash);
  const jd = decodePayload(params.get('jd'));
  if (!jd.trim()) return null;
  return {
    jd,
    company: decodePayload(params.get('company')),
    position: decodePayload(params.get('position')),
  };
}

// 读取后清理 hash 参数，避免刷新或切换简历时重复预填。
export function clearJdFromUrl() {
  if (typeof window === 'undefined' || !window.location?.hash) return;
  const params = new URLSearchParams(window.location.hash.slice(1));
  if (!params.has('jd') && !params.has('company') && !params.has('position')) return;
  params.delete('jd');
  params.delete('company');
  params.delete('position');
  const rest = params.toString();
  const next = window.location.pathname + window.location.search + (rest ? `#${rest}` : '');
  window.history.replaceState(null, '', next);
}
