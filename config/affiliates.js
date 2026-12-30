/**
 * 提携リンク・計測・フェーズ切替設定ファイル
 * ここを差し替えるだけで全ページへ反映される。
 *
 * LEAD_MODE:
 * - "asp": 第1〜2段階（ASP送客・クローズド特単・クロス送客モード）
 * - "direct_form": 第3段階（自社フォーム一体型・直契約反響課金モード）
 *   ※direct_formを本番化する際は、事前に個人情報第三者提供の提供先リスト確定と法務チェック必須
 */
export const SITE_CONFIG = {
  siteName: "空き家ちゃん｜実家の空き家・お金が残る順番診断",
  shortName: "空き家ちゃん",
  domain: "sumai-souba-navi.com",
  operatorName: "空き家ちゃん運営事務局",
  contactEmail: "sumaisoubanavi.info@gmail.com",
  lastUpdated: "2026年12月30日",
  leadMode: "asp", // "asp" | "direct_form"
  directFormEndpoint: "", // 第3段階で自社リード受信APIを設定
  metaPixelId: "1214341731118434", // Meta広告ピクセルID（空き家ちゃん）
  googleAdsId: "AW-18661302554", // Google広告コンバージョンID（163-520-6370）
  googleAdsConversionLabels: {
    DiagnosisStart: "",
    DiagnosisComplete: "",
    AffiliateClick: "LyKICL-YydYdEJrCs8JF", // 送客クリック（AffiliateClick）
  },
  yahooAdsId: "", // Yahoo!広告サイトジェネラルタグID取得後に設定
  yahooAdsConversionLabels: {
    DiagnosisStart: "",
    DiagnosisComplete: "",
    AffiliateClick: "",
  },
  lineTagId: "", // LINE Tag ID取得後に設定
  liveCounter: {
    enabled: false, // 景表法・広告審査リスク排除のため擬似カウンターは無効化
    min: 30,
    max: 80,
  },
  trustBadgeText:
    "個人情報・電話番号の入力なしで概算結果が見られます｜国土交通省・自治体公開データ準拠試算",
};

export const AFFILIATE_LINKS = {
  kaitai: {
    id: "kaitai",
    asp: "タウンライフ解体 / 解体一括見積もり比較",
    serviceName: "補助金対応・解体費の一括比較窓口",
    label: "解体費用の無料相見積もりを取る（複数社比較）",
    badge: "複数社の最安見積もり＋自治体補助金を比較",
    url: "", // 審査開通後に本番URLを1行設定（未設定時はプレースホルダー安全ガード）
    isPlaceholderUrl: true,
    clickIdParam: "sid",
    estimatedInputSeconds: 60,
    nextStepGuide:
      "スマホから物件の市区町村と広さの目安を選ぶだけ／現地立ち会い不要で複数社の概算を比較OK（約60秒・完全無料）",
    excludedPrefectures: ["沖縄県"],
  },
  wakeari: {
    id: "wakeari",
    asp: "訳あり・空き家専門直接買取窓口",
    serviceName: "荷物そのまま・空き家専門買取窓口",
    label: "解体せず・荷物そのままの買取相場を無料査定",
    badge: "解体費・片付け費0円｜家具そのまま全国査定",
    url: "", // 審査開通後に本番URLを1行設定（未設定時はプレースホルダー安全ガード）
    isPlaceholderUrl: true,
    clickIdParam: "sid",
    estimatedInputSeconds: 60,
    nextStepGuide:
      "物件のエリアと築年数の目安を入力するだけ／現地立ち会い不要・荷物そのままで机上概算OK（約60秒・完全無料）",
    excludedPrefectures: [],
  },
  noukigu: {
    id: "noukigu",
    asp: "農機具専門出張買取窓口",
    serviceName: "農機具専門の無料出張買取窓口",
    label: "納屋の農機具を無料出張査定する（動かなくてもOK）",
    badge: "トラクター・耕うん機｜古くても出張査定0円",
    url: "", // 農機具専門ASP審査開通後に設定（農機具対象外の建機窓口への誤送客を防止）
    isPlaceholderUrl: true,
    clickIdParam: "sid",
    estimatedInputSeconds: 45,
    nextStepGuide:
      "お住まいの地域と農機具の種類を選ぶだけ／エンジン不動・古い年式も出張費0円で査定OK（約45秒）",
    excludedPrefectures: ["沖縄県"],
  },
  kenki: {
    id: "kenki",
    asp: "A8.net（重機・建機買取専門店 建機屋.com / s00000020940002）",
    serviceName: "重機・建機の買取専門店【建機屋.com】",
    label: "ユンボ・フォークリフト・作業トラックを無料出張査定",
    badge: "重機・ユンボ・トラック｜即日現金買取",
    url: "https://px.a8.net/svt/ejp?a8mat=4BJ2A1+B72I3E+4HKO+BX3J6",
    isPlaceholderUrl: false,
    clickIdParam: "sid",
    estimatedInputSeconds: 45,
    nextStepGuide:
      "型式または目安を伝えるだけ／不動車も全国無料出張・当日現金買取（沖縄除く・農機具対象外）",
    excludedPrefectures: ["沖縄県"],
  },
};
