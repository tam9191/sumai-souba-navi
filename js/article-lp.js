import { AFFILIATE_LINKS } from "../config/affiliates.js";
import { initAdTags, trackAdEvent } from "./ad-tags.js";
import { computeChatDiagnosis, Q1_OPTIONS, Q2_REGIONS, Q3_AGES } from "./chat-lp.js";
import { initLiveTicker } from "./live-counter.js";
import {
  buildTrackedAffiliateUrl,
  captureAndLoadAttribution,
  generateEventId,
  isPlaceholderAffiliateUrl,
} from "./tracking.js";

// 本文（「①農機具・重機現金化 → ②荷物そのまま0円片付け買取 → ③更地渡し時のみ解体補助金＆最安比較」）と100%一致する順番
export const CTA_ORDER = [
  {
    key: "noukigu",
    isFirst: false,
    isPlusAccent: true,
    tag: "順番① 納屋・倉庫に機械がある方は最優先",
    desc: '壊す前に、納屋の古い農機具を<br />先に現金化する <span class="nowrap">（1万〜50万円超の例）</span>',
    btnHtml: "農機具（トラクター等）の<br />無料出張買取額をチェック",
    includeKenkiSub: true,
  },
  {
    key: "wakeari",
    isFirst: true,
    isPlusAccent: false,
    tag: "順番② 建物・家財のそのまま買取",
    desc: "解体費も片付け費も0円で、<br />家財ごと売れる買取額を先に確認する",
    btnHtml: "荷物そのまま空き家買取の<br />無料査定額をチェック",
    includeKenkiSub: false,
  },
  {
    key: "kaitai",
    isFirst: false,
    isPlusAccent: false,
    tag: "順番③ 更地渡しが必要な場合の解体比較",
    desc: "着工前申請の解体補助金と、<br />複数社の最安見積もりをまとめて比べる",
    btnHtml: "解体補助金と最安見積もりを<br />無料でまとめて比較",
    includeKenkiSub: false,
  },
];

let attribution = {};

function trackEvent(eventName, payload = {}) {
  return trackAdEvent(eventName, payload, attribution);
}

/**
 * URLパラメータ ?area= / ?pref= を安全に（DOM生成＋textContent・XSS不可）見出しへ反映
 */
function applyAngleFromParams() {
  const params = new URLSearchParams(window.location.search);
  const rawArea = (params.get("area") || params.get("pref") || "").trim().slice(0, 16);
  const area = rawArea.replace(/[<>'"&]/g, "");
  const titleEl = document.getElementById("art-title");
  if (!area || !titleEl) return;

  titleEl.textContent = "";
  titleEl.appendChild(document.createTextNode(`${area}で解体見積もり250万円を払う前に！`));
  titleEl.appendChild(document.createElement("br"));
  titleEl.appendChild(document.createTextNode("古い実家・荷物だらけの空き家で"));
  titleEl.appendChild(document.createElement("br"));
  const accent = document.createElement("span");
  accent.className = "art-h1-accent";
  accent.textContent = "大損する人の共通点";
  titleEl.appendChild(accent);
}

function buildKenkiSubHtml() {
  const kenki = AFFILIATE_LINKS.kenki;
  if (!kenki) return "";
  const eventId = generateEventId("art_kenki");
  const isPlaceholder = isPlaceholderAffiliateUrl(kenki.url, { isPlaceholderUrl: kenki.isPlaceholderUrl });
  const trackedUrl = buildTrackedAffiliateUrl(kenki.url, kenki.clickIdParam, attribution, eventId, {
    isPlaceholderUrl: kenki.isPlaceholderUrl,
  });
  const btnInner = `<span>重機専門【建機屋.com】で<br />無料出張買取をチェック</span><span class="btn-go-arrow" aria-hidden="true">→</span>`;
  const btn =
    trackedUrl && !isPlaceholder
      ? `<a href="${trackedUrl}" class="btn-go is-navy" target="_blank" rel="noopener noreferrer sponsored" data-cta="kenki" data-event-id="${eventId}" data-target-url="${trackedUrl}">${btnInner}</a>`
      : `<button type="button" class="btn-go is-navy" data-cta-preview="kenki" data-event-id="${eventId}">${btnInner}</button>`;

  return `
    <div class="res-sub-offer">
      <p class="res-sub-head">ミニユンボ・フォークリフト・作業トラックがある方はこちら</p>
      <div class="res-service-meta">
        <span class="res-service-name">${kenki.serviceName}</span>
        <span class="res-service-badge">${kenki.badge}</span>
      </div>
      ${btn}
      <p class="res-next-guide">✓ ${kenki.nextStepGuide}</p>
    </div>
  `;
}

function bindCtaEvents(container, pageName = "article_lp") {
  container.querySelectorAll("[data-cta]").forEach((el) => {
    if (el.dataset.bound === "1") return;
    el.dataset.bound = "1";
    el.addEventListener("click", () => {
      trackEvent("AffiliateClick", {
        cta: el.dataset.cta,
        eventId: el.dataset.eventId,
        targetUrl: el.dataset.targetUrl || el.getAttribute("href") || "",
        page: pageName,
      });
    });
  });

  container.querySelectorAll("[data-cta-preview]").forEach((el) => {
    if (el.dataset.bound === "1") return;
    el.dataset.bound = "1";
    el.addEventListener("click", () => {
      const key = el.dataset.ctaPreview;
      trackEvent("AffiliatePreviewClick", {
        cta: key,
        eventId: el.dataset.eventId,
        isPlaceholder: true,
        page: pageName,
      });
      const card = el.closest(".res-step-card") || container;
      const msgEl = card.querySelector(`[data-preview-msg="${key}"]`);
      if (msgEl) msgEl.hidden = false;
    });
  });
}

function renderArticleCtas() {
  const root = document.getElementById("article-cta-stack");
  if (!root) return;

  root.innerHTML = CTA_ORDER.map(({ key, isFirst, isPlusAccent, tag, desc, btnHtml, includeKenkiSub }) => {
    const item = AFFILIATE_LINKS[key];
    if (!item) return "";
    const eventId = generateEventId(`art_${key}`);
    const isPlaceholder = isPlaceholderAffiliateUrl(item.url, { isPlaceholderUrl: item.isPlaceholderUrl });
    const trackedUrl = buildTrackedAffiliateUrl(item.url, item.clickIdParam, attribution, eventId, {
      isPlaceholderUrl: item.isPlaceholderUrl,
    });
    const btnInner = `<span>${btnHtml}</span><span class="btn-go-arrow" aria-hidden="true">→</span>`;

    const btn =
      trackedUrl && !isPlaceholder
        ? `<a href="${trackedUrl}" class="btn-go ${isFirst ? "is-orange" : ""}" target="_blank" rel="noopener noreferrer sponsored" data-cta="${key}" data-event-id="${eventId}" data-target-url="${trackedUrl}">${btnInner}</a>`
        : `<button type="button" class="btn-go ${isFirst ? "is-orange" : ""}" data-cta-preview="${key}" data-event-id="${eventId}">${btnInner}</button>`;

    const subHtml = includeKenkiSub ? buildKenkiSubHtml() : "";

    return `
      <div class="res-step-card ${isFirst ? "is-first" : ""} ${isPlusAccent ? "is-plus-card" : ""}">
        <div class="res-step-top">
          <span class="res-step-tag">${tag}</span>
          <span class="res-service-badge">${item.badge}</span>
        </div>
        <p class="res-service-name">案内窓口：${item.serviceName}</p>
        <p class="res-step-desc">${desc}</p>
        ${btn}
        <p class="res-next-guide">✓ ${item.nextStepGuide}</p>
        <p class="res-preview-note" data-preview-msg="${key}" hidden>現在こちらの専用WEB窓口はオンライン開通準備中です。開通後すぐにこのまま無料概算へ進めます。</p>
        ${subHtml}
      </div>
    `;
  }).join("");

  bindCtaEvents(root, "article_lp");
}

function initInlineSimulator() {
  const simRoot = document.getElementById("article-inline-sim");
  if (!simRoot) return;

  const simState = {
    q1: "zanchibutsu",
    region: "kanto",
    q3: "old_quake",
  };

  function renderSim() {
    const res = computeChatDiagnosis(simState.q1, simState.region, simState.q3);
    const d = res.display;
    const bar1Label = d.hasZanchibutsu
      ? d.subsidyApplicable
        ? "解体・片付け費の目安（補助金前）"
        : "解体・片付け費の目安"
      : d.subsidyApplicable
      ? "解体費の目安（補助金前）"
      : "解体費の目安";

    const bar2Label = d.hasZanchibutsu ? "荷物そのまま買取の場合" : "そのまま買取の場合";
    let subsidyHtml = "";
    if (d.subsidyApplicable) {
      if (d.isAgeUnknown) {
        subsidyHtml = `<div class="res-subsidy-pill">
          昭和56年以前の木造なら、解体補助金 <strong class="nowrap">${d.subsidyMinMan}〜${d.subsidyMaxMan}万円</strong> の対象になる可能性があります。<br />
          補助金が使えた場合の実質負担：<strong class="nowrap net-strong">${d.netMinMan}〜${d.netMaxMan}万円</strong>
        </div>`;
      } else {
        subsidyHtml = `<div class="res-subsidy-pill">
          解体補助金 <strong class="nowrap">${d.subsidyMinMan}〜${d.subsidyMaxMan}万円</strong> の対象候補です。<br />
          補助金を使えた場合の実質負担：<strong class="nowrap net-strong">${d.netMinMan}〜${d.netMaxMan}万円</strong>
        </div>`;
      }
    }

    const orderSummary = res.order
      .map((k, i) => {
        const label =
          k === "noukigu"
            ? "農機具・重機の出張現金化"
            : k === "wakeari"
            ? "荷物そのまま0円片付け買取"
            : "補助金対応の解体最安比較";
        return `<li><strong>STEP ${i + 1}：</strong>${label}</li>`;
      })
      .join("");

    simRoot.innerHTML = `
      <div class="isim-group">
        <p class="isim-label">① お家の状態</p>
        <div class="isim-chips">
          ${Q1_OPTIONS.map(
            (o) =>
              `<button type="button" class="isim-chip ${simState.q1 === o.id ? "is-active" : ""}" data-isim-q1="${o.id}">${o.titleHtml}</button>`
          ).join("")}
        </div>
      </div>
      <div class="isim-group">
        <p class="isim-label">② 地域</p>
        <div class="isim-chips is-4col">
          ${Q2_REGIONS.map(
            (r) =>
              `<button type="button" class="isim-chip ${simState.region === r.id ? "is-active" : ""}" data-isim-reg="${r.id}">${r.label}</button>`
          ).join("")}
        </div>
      </div>
      <div class="isim-group">
        <p class="isim-label">③ 築年数</p>
        <div class="isim-chips">
          ${Q3_AGES.map(
            (a) =>
              `<button type="button" class="isim-chip ${simState.q3 === a.id ? "is-active" : ""}" data-isim-q3="${a.id}">${a.label}</button>`
          ).join("")}
        </div>
      </div>

      <div class="res-diff-banner isim-result">
        <p class="res-diff-label">${res.reg.label}・${res.q1.label}の<span class="nowrap">即時試算結果</span></p>
        <p class="res-diff-big">進め方で <span class="nowrap">最大 ${d.maxDiffMan}万円の差</span></p>
        <div class="res-bars">
          <div class="rb-row">
            <div class="rb-head">
              <span>${bar1Label}</span>
              <span class="is-red">${d.grossMinMan}〜${d.grossMaxMan}万円</span>
            </div>
            <div class="rb-track"><div class="rb-fill is-red"></div></div>
          </div>
          <div class="rb-row">
            <div class="rb-head">
              <span>${bar2Label}</span>
              <span class="is-green">持ち出し 0円</span>
            </div>
            <div class="rb-track"><div class="rb-fill is-green"></div></div>
          </div>
        </div>
        ${subsidyHtml}
        <div class="isim-order-box">
          <p class="isim-order-head">あなたのお家でいちばんお金が残る<span class="nowrap">確認順</span></p>
          <ul class="isim-order-list">${orderSummary}</ul>
          <a href="#article-cta-stack" class="isim-jump-link">上の無料チェック窓口（①〜③）から確認する ↑</a>
        </div>
      </div>
    `;

    simRoot.querySelectorAll("[data-isim-q1]").forEach((b) => {
      b.addEventListener("click", () => {
        simState.q1 = b.dataset.isimQ1;
        trackEvent("DiagnosisStart", { condition: simState.q1, page: "article_inline_sim" });
        renderSim();
      });
    });
    simRoot.querySelectorAll("[data-isim-reg]").forEach((b) => {
      b.addEventListener("click", () => {
        simState.region = b.dataset.isimReg;
        renderSim();
      });
    });
    simRoot.querySelectorAll("[data-isim-q3]").forEach((b) => {
      b.addEventListener("click", () => {
        simState.q3 = b.dataset.isimQ3;
        trackEvent("DiagnosisComplete", {
          condition: simState.q1,
          region: simState.region,
          age: simState.q3,
          page: "article_inline_sim",
        });
        renderSim();
      });
    });
  }

  renderSim();
}

if (typeof document !== "undefined") {
  const boot = () => {
    attribution = captureAndLoadAttribution();
    initAdTags();
    applyAngleFromParams();
    initLiveTicker();
    renderArticleCtas();
    initInlineSimulator();
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
}
