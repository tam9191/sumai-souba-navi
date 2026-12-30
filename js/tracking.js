/**
 * 広告クリックID引き回し・CAPI/ポストバック重複排除・A8プラス記号保護トラッキングモジュール
 *
 * 役割:
 * 1. Meta(fbclid) / Google(gclid, wbraid, gbraid) / Yahoo!(yclid) / LINE(ldtag_cl) のクリックIDとUTMを保持
 * 2. ASP遷移URLにクリックIDと診断属性を安全に引き渡し、A8.net(px.a8.net)のa8mat内「+」記号を一切変質させず保護する
 * 3. 未設定・プレースホルダーURLを判定して誤送客や本番広告CVの誤発火を防止する
 * 4. ピクセル(ブラウザ)とCAPI(サーバー)の重複排除用 eventId を一貫生成する
 */

const STORAGE_KEY = "sumai_souba_attribution_v1";

export const TRACKED_PARAMS = [
  "fbclid",
  "gclid",
  "wbraid",
  "gbraid",
  "yclid",
  "ldtag_cl",
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "angle",
  "area",
  "pref",
  "v",
];

/**
 * URLが未設定またはダミー/プレースホルダーかどうかを判定する（純粋関数）
 * @param {string} baseUrl
 * @param {{ isPlaceholderUrl?: boolean }} options
 * @returns {boolean}
 */
export function isPlaceholderAffiliateUrl(baseUrl = "", options = {}) {
  if (options && options.isPlaceholderUrl === true) return true;
  if (!baseUrl || typeof baseUrl !== "string") return true;
  const trimmed = baseUrl.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return true;
  if (/^https?:\/\/(www\.)?example\.com(\/|$|\?)/i.test(trimmed)) return true;
  if (/(YOUR_AFFILIATE|PLACEHOLDER_URL|DUMMY_A8|TODO_URL)/i.test(trimmed)) return true;
  return false;
}

/**
 * URLクエリ文字列から計測パラメータを抽出する（純粋関数）
 * @param {string} search
 * @returns {Record<string, string>}
 */
export function extractAttributionFromSearch(search = "") {
  const params = new URLSearchParams(search || "");
  const extracted = {};
  for (const key of TRACKED_PARAMS) {
    const raw = (params.get(key) || "").trim();
    if (raw) {
      extracted[key] = raw.slice(0, 120);
    }
  }
  return extracted;
}

/**
 * 最も優先度の高い広告クリックIDと媒体種別を返す（純粋関数）
 * @param {Record<string, string>} attribution
 * @returns {{ channel: string, clickId: string } | null}
 */
export function getPrimaryClickId(attribution = {}) {
  if (attribution.fbclid) return { channel: "meta", clickId: attribution.fbclid };
  if (attribution.gclid) return { channel: "google", clickId: attribution.gclid };
  if (attribution.wbraid) return { channel: "google", clickId: attribution.wbraid };
  if (attribution.gbraid) return { channel: "google", clickId: attribution.gbraid };
  if (attribution.yclid) return { channel: "yahoo", clickId: attribution.yclid };
  if (attribution.ldtag_cl) return { channel: "line", clickId: attribution.ldtag_cl };
  return null;
}

/**
 * 重複排除用の一意な eventId を生成する
 * @param {string} prefix
 * @returns {string}
 */
export function generateEventId(prefix = "nb") {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${ts}_${rand}`;
}

/**
 * ASPリンクへクリックID引き回しパラメータを安全に付与する（純粋関数）
 * ・未設定/プレースホルダー時は空文字を返し、誤送客と誤CV発火を防ぐ
 * ・A8.net(px.a8.net)は new URL() / URLSearchParams による a8mat 内の「+」→「%2B」破壊を防ぐため文字列連結で安全付与する
 * @param {string} baseUrl
 * @param {string} clickIdParam ASP側で指定されたフリーパラメータ名
 * @param {Record<string, string>} attribution
 * @param {string} eventId
 * @param {{ isPlaceholderUrl?: boolean }} options
 * @returns {string}
 */
export function buildTrackedAffiliateUrl(
  baseUrl,
  clickIdParam,
  attribution = {},
  eventId = "",
  options = {}
) {
  if (isPlaceholderAffiliateUrl(baseUrl, options)) return "";
  const cleanUrl = baseUrl.trim();
  if (!clickIdParam) return cleanUrl;

  const primary = getPrimaryClickId(attribution);
  const rawToken = primary ? `${primary.channel}:${primary.clickId}` : eventId ? `ev:${eventId}` : "";

  // A8.netリンク（px.a8.net）は a8mat=XXXX+YYYY+ZZZZ 内の「+」を絶対にエンコード・変質させない
  if (cleanUrl.indexOf("px.a8.net/") !== -1) {
    if (!rawToken) return cleanUrl;
    const hashIdx = cleanUrl.indexOf("#");
    const beforeHash = hashIdx === -1 ? cleanUrl : cleanUrl.slice(0, hashIdx);
    const hashPart = hashIdx === -1 ? "" : cleanUrl.slice(hashIdx);

    // A8のsid等で確実に受け取れる安全文字（英数字・._-）へ正規化
    const a8SafeToken = rawToken.replace(/:/g, "_").replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 128);
    if (!a8SafeToken) return cleanUrl;

    // a8ejpredirect= はA8仕様上末尾パラメータである必要があるため、存在する場合はその直前に安全挿入する
    const paramPair = `${encodeURIComponent(clickIdParam)}=${encodeURIComponent(a8SafeToken)}`;
    const redirMatch = beforeHash.match(/([?&])a8ejpredirect=/i);
    if (redirMatch && typeof redirMatch.index === "number") {
      const idx = redirMatch.index;
      const prefixSep = redirMatch[1];
      return `${beforeHash.slice(0, idx)}${prefixSep}${paramPair}&${beforeHash.slice(idx + 1)}${hashPart}`;
    }

    const sep = beforeHash.indexOf("?") === -1 ? "?" : "&";
    return `${beforeHash}${sep}${paramPair}${hashPart}`;
  }

  try {
    const url = new URL(cleanUrl);
    if (rawToken) {
      url.searchParams.set(clickIdParam, rawToken.slice(0, 150));
    }
    return url.toString();
  } catch {
    return cleanUrl;
  }
}

/**
 * ブラウザ環境で流入パラメータを保存・マージして返す
 * @returns {Record<string, string>}
 */
export function captureAndLoadAttribution() {
  if (typeof window === "undefined") return {};

  let stored = {};
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw) stored = JSON.parse(raw);
  } catch {
    stored = {};
  }

  const incoming = extractAttributionFromSearch(window.location.search);
  const merged = { ...stored, ...incoming };

  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // プライベートブラウズ等で保存不可でも動作を継続
  }

  return merged;
}
