/**
 * 広告計測タグ共通ローダー＆イベント送信モジュール
 *
 * 対応媒体:
 * - Metaピクセル (metaPixelId)
 * - Google広告 gtag.js (googleAdsId)
 * - Yahoo!広告 サイトジェネラルタグ ytag.js (yahooAdsId)
 * - LINE Tag lt.js (lineTagId)
 *
 * 設計方針:
 * - SITE_CONFIG の各IDが空のときはDOM操作・外部読み込みを一切行わず安全にスキップする
 * - 複数回呼ばれても同じタグを二重挿入しない（冪等）
 * - 未設定/プレースホルダー枠クリック時は本番CV（AffiliateClick）を誤発火させず媒体学習汚染を防ぐ
 * - 計測エラーが起きてもサイト操作・診断UIを絶対に止めない
 */
import { SITE_CONFIG } from "../config/affiliates.js";
import { generateEventId, getPrimaryClickId, isPlaceholderAffiliateUrl } from "./tracking.js";

export const AD_TAG_SCRIPT_URLS = {
  meta: "https://connect.facebook.net/en_US/fbevents.js",
  google: (id) => `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`,
  yahoo: "https://s.yimg.jp/images/listing/tool/cv/ytag.js",
  line: "https://d.line-scdn.net/n/line_tag/public/release/v1/lt.js",
};

const ALL_CHANNELS = ["meta", "google", "yahoo", "line"];

function cleanId(value) {
  if (typeof value !== "string") return "";
  return value.trim().replace(/[\s<>"']/g, "");
}

function cleanLabelMap(map) {
  if (!map || typeof map !== "object") return {};
  const out = {};
  for (const [k, v] of Object.entries(map)) {
    const cleaned = cleanId(v);
    if (cleaned) out[k] = cleaned;
  }
  return out;
}

/**
 * 設定オブジェクトから各広告タグIDを安全に正規化する（純粋関数）
 * @param {object} config
 */
export function normalizeTagConfig(config = SITE_CONFIG) {
  return {
    metaPixelId: cleanId(config?.metaPixelId),
    googleAdsId: cleanId(config?.googleAdsId),
    googleAdsConversionLabels: cleanLabelMap(config?.googleAdsConversionLabels),
    yahooAdsId: cleanId(config?.yahooAdsId),
    yahooAdsConversionLabels: cleanLabelMap(config?.yahooAdsConversionLabels),
    lineTagId: cleanId(config?.lineTagId),
  };
}

function resolveEnv(env) {
  const win = env?.win ?? (typeof window !== "undefined" ? window : null);
  const doc = env?.doc ?? (typeof document !== "undefined" ? document : null);
  return { win, doc };
}

function injectScriptOnce(doc, tagKey, src) {
  if (!doc || typeof doc.createElement !== "function") return false;
  if (typeof doc.querySelector === "function") {
    const existing = doc.querySelector(`script[data-ad-tag="${tagKey}"]`);
    if (existing) return false;
  }

  const script = doc.createElement("script");
  script.async = true;
  script.src = src;
  if (typeof script.setAttribute === "function") {
    script.setAttribute("data-ad-tag", tagKey);
  } else {
    script.dataset = { ...(script.dataset || {}), adTag: tagKey };
  }

  const target = doc.head || doc.documentElement || doc.body;
  if (target && typeof target.appendChild === "function") {
    target.appendChild(script);
    return true;
  }
  return false;
}

function initMetaPixel(win, doc, metaPixelId, pageViewEventId) {
  if (!win.fbq) {
    const fbq = function () {
      if (fbq.callMethod) {
        fbq.callMethod.apply(fbq, arguments);
      } else {
        fbq.queue.push(arguments);
      }
    };
    if (!win._fbq) win._fbq = fbq;
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";
    fbq.queue = [];
    win.fbq = fbq;
  }
  injectScriptOnce(doc, "meta", AD_TAG_SCRIPT_URLS.meta);
  win.fbq("init", metaPixelId);
  win.fbq("track", "PageView", {}, { eventID: pageViewEventId });
}

function initGoogleAds(win, doc, googleAdsId) {
  win.dataLayer = win.dataLayer || [];
  if (typeof win.gtag !== "function") {
    win.gtag = function () {
      win.dataLayer.push(arguments);
    };
  }
  injectScriptOnce(doc, "google", AD_TAG_SCRIPT_URLS.google(googleAdsId));
  win.gtag("js", new Date());
  win.gtag("config", googleAdsId);
}

function initYahooAds(win, doc, yahooAdsId) {
  win.yjDataLayer = win.yjDataLayer || [];
  if (typeof win.ytag !== "function") {
    win.ytag = function () {
      win.yjDataLayer.push(arguments);
    };
  }
  injectScriptOnce(doc, "yahoo", AD_TAG_SCRIPT_URLS.yahoo);
  win.ytag({ type: "ycl_cookie" });
  win.ytag({
    type: "yjad_retargeting",
    config: {
      yahoo_retargeting_id: yahooAdsId,
      yahoo_retargeting_label: "",
      yahoo_retargeting_page_type: "page_view",
    },
  });
}

function initLineTag(win, doc, lineTagId) {
  if (typeof win._lt !== "function") {
    const lt = function () {
      lt.q.push(arguments);
    };
    lt.q = [];
    win._lt = lt;
  }
  injectScriptOnce(doc, "line", AD_TAG_SCRIPT_URLS.line);
  win._lt("init", {
    customerType: "lap",
    tagId: lineTagId,
    shared: true,
  });
  win._lt("send", "pv", [lineTagId]);
}

/**
 * 設定済みの広告計測タグを自動挿入し、初回 PageView を送信する
 * @param {object} config
 * @param {{ win?: any, doc?: any }} env
 * @returns {{ loaded: string[], skipped: string[], pageViewEventId: string }}
 */
export function initAdTags(config = SITE_CONFIG, env = {}) {
  const { win, doc } = resolveEnv(env);
  const normalized = normalizeTagConfig(config);

  if (!win || !doc) {
    return { loaded: [], skipped: [...ALL_CHANNELS], pageViewEventId: "" };
  }

  const state = (win.__NEWBIZ_AD_TAGS__ = win.__NEWBIZ_AD_TAGS__ || {
    initialized: {},
    pageViewEventId: "",
  });

  const pageViewEventId = state.pageViewEventId || generateEventId("pv");
  state.pageViewEventId = pageViewEventId;

  const loaded = [];
  const skipped = [];

  const tasks = [
    ["meta", normalized.metaPixelId, () => initMetaPixel(win, doc, normalized.metaPixelId, pageViewEventId)],
    ["google", normalized.googleAdsId, () => initGoogleAds(win, doc, normalized.googleAdsId)],
    ["yahoo", normalized.yahooAdsId, () => initYahooAds(win, doc, normalized.yahooAdsId)],
    ["line", normalized.lineTagId, () => initLineTag(win, doc, normalized.lineTagId)],
  ];

  for (const [channel, id, runner] of tasks) {
    if (!id) {
      skipped.push(channel);
      continue;
    }
    if (state.initialized[channel] === id) {
      loaded.push(channel);
      continue;
    }
    try {
      runner();
      state.initialized[channel] = id;
      loaded.push(channel);
    } catch {
      skipped.push(channel);
    }
  }

  state.loaded = [...loaded];
  state.skipped = [...skipped];

  if (!state.pageViewLogged) {
    state.pageViewLogged = true;
    try {
      win.__NEWBIZ_EVENTS__ = win.__NEWBIZ_EVENTS__ || [];
      win.__NEWBIZ_EVENTS__.push({
        event: "PageView",
        at: new Date().toISOString(),
        eventId: pageViewEventId,
        loadedTags: [...loaded],
      });
    } catch {
      // ignore
    }
  }

  return { loaded, skipped, pageViewEventId };
}

/**
 * カスタムイベント（DiagnosisStart / DiagnosisComplete / AffiliateClick 等）を
 * 設定済みの全広告タグへ安全に送信する
 * ・未設定/プレースホルダーURLクリック時は本番CV（AffiliateClick）の発火を自動ブロックする
 * @param {string} eventName
 * @param {Record<string, any>} payload
 * @param {Record<string, string>} attribution
 * @param {object} config
 * @param {{ win?: any }} env
 * @returns {string} eventId
 */
export function trackAdEvent(eventName, payload = {}, attribution = {}, config = SITE_CONFIG, env = {}) {
  const { win } = resolveEnv(env);
  const normalized = normalizeTagConfig(config);

  const hasExplicitTargetUrl = Object.prototype.hasOwnProperty.call(payload || {}, "targetUrl");
  const isBlockedPlaceholderCv =
    eventName === "AffiliateClick" &&
    (payload?.isPlaceholder === true ||
      payload?.preview === true ||
      (hasExplicitTargetUrl && isPlaceholderAffiliateUrl(payload.targetUrl, { isPlaceholderUrl: payload?.isPlaceholder })));

  const safeEventName = isBlockedPlaceholderCv ? "AffiliatePreviewClick" : eventName;
  const eventId = payload.eventId || generateEventId(String(safeEventName || "ev").toLowerCase().slice(0, 6));
  const primary = getPrimaryClickId(attribution);
  const enriched = {
    ...payload,
    eventId,
    channel: primary ? primary.channel : "organic_or_direct",
    ...(isBlockedPlaceholderCv ? { blockedCv: true } : {}),
  };

  if (!win) return eventId;

  try {
    win.__NEWBIZ_EVENTS__ = win.__NEWBIZ_EVENTS__ || [];
    win.__NEWBIZ_EVENTS__.push({
      event: safeEventName,
      at: new Date().toISOString(),
      ...enriched,
    });
  } catch {
    // ignore
  }

  // プレースホルダー枠クリック時は内部イベント記録のみ残し、外部広告媒体のCV・カスタムイベントは一切誤発火させない
  if (isBlockedPlaceholderCv || safeEventName === "AffiliatePreviewClick") {
    return eventId;
  }

  // 1. Metaピクセル
  if (normalized.metaPixelId && typeof win.fbq === "function") {
    try {
      win.fbq("trackCustom", safeEventName, enriched, { eventID: eventId });
    } catch {
      // ignore
    }
  }

  // 2. Google広告 gtag
  if (normalized.googleAdsId && typeof win.gtag === "function") {
    try {
      win.gtag("event", safeEventName, enriched);
      const convLabel = normalized.googleAdsConversionLabels[safeEventName];
      if (convLabel) {
        win.gtag("event", "conversion", {
          send_to: `${normalized.googleAdsId}/${convLabel}`,
          transaction_id: eventId,
        });
      }
    } catch {
      // ignore
    }
  }

  // 3. Yahoo!広告 ytag
  if (normalized.yahooAdsId && typeof win.ytag === "function") {
    try {
      const convLabel = normalized.yahooAdsConversionLabels[safeEventName];
      if (convLabel) {
        win.ytag({
          type: "yjad_conversion",
          config: {
            yahoo_ydn_conv_io: normalized.yahooAdsId,
            yahoo_ydn_conv_label: convLabel,
            yahoo_ydn_conv_transaction_id: eventId,
          },
        });
      } else {
        win.ytag({
          type: "yjad_retargeting",
          config: {
            yahoo_retargeting_id: normalized.yahooAdsId,
            yahoo_retargeting_label: safeEventName,
            yahoo_retargeting_page_type: "custom_event",
          },
        });
      }
    } catch {
      // ignore
    }
  }

  // 4. LINE Tag
  if (normalized.lineTagId && typeof win._lt === "function") {
    try {
      win._lt("send", "cv", { type: safeEventName }, [normalized.lineTagId]);
    } catch {
      // ignore
    }
  }

  return eventId;
}
