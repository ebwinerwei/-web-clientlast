import { useState, useEffect, useRef } from 'react';
import {
  Select,
  Slider,
  InputNumber,
  Popover,
  Tabs,
  Tag,
  Input,
  Tooltip,
  Upload,
  message,
  Checkbox,
} from 'antd';
import Header from '@/components/Header';
import { ArrowLeftOutlined, QuestionCircleOutlined, DownOutlined } from '@ant-design/icons';
import COS from '@/components/Cos';
import ImgEditor from '@/components/ImgEditor';
import { arch_prompt } from '@/config/prompts';
import { useModel, history, useLocation } from '@umijs/max';
import { useInterval, useDebounceFn } from 'ahooks';
import { startTask, getTaskByTaskId, getFeatureRemain  } from '@/services/ant-design-pro/api';
import dayjs from 'dayjs';
import { t } from '@/utils/lang';
import './index.scss';
import { ActionRightTickets, ActionRightTickets_Small } from '@/components/ActionRightTickets';
import { strPromptedit } from '../../utils'
// import { validateImageFile } from '@/utils/uploadValidator';
import { preprocessImageFile } from '@/utils/imagePreProcessor';

const { TextArea } = Input;
const { TabPane } = Tabs;
const { Dragger } = Upload;

// const SEX_BANNED_PATTERNS = [
//   // 中文常见
//   /色情|A片|AV片|裸体|性虐|强奸|强暴|鸡巴|阴道|阴茎|阴唇|乳头|乳房|胸部|乳交|口交|肛交|做爱|性交|自慰|卖淫|嫖娼|裸体|援交/gi,
//   // 日文常见
//   /エロ|セックス|わいせつ|ポルノ|ヌード|レイプ|近親相姦|児童ポルノ|アダルト|風俗|援交|痴漢|変態|凌辱/gi,
//   // 英文常见（含词干/边界）
//   /\bsex(es|ual|y)?\b/gi,
//   /\bporn(o|ography|hub)?\b/gi,
//   /\berotic(s|a)?\b/gi,
//   /\bnude(s)?\b/gi,
//   /\bnsfw\b/gi,
//   /\bblow\s?job\b/gi,
//   /\banal\b/gi,
//   /\boral\b/gi,
//   /\bfellatio\b/gi,
//   /\bcumshot\b/gi,
//   /\bboob(s)?\b/gi,
//   /\bbreast(s)?\b/gi,
//   /\bnipple(s)?\b/gi,
//   /\bgenital(s)?\b/gi,
//   /\bpenis\b/gi,
//   /\bvagina\b/gi,
//   /\bhand\s?job\b/gi,
//   /\bgang\s?bang\b/gi,
//   /\brape(d|s|r)?\b/gi,
//   /\bincest\b/gi,
//   /\bhentai\b/gi,
//   /\bxxx\b/gi,
// ];

// // function sanitizePrompt(input) {
// //   let out = (input || '').slice(0, 1500); // 严格限制 1500 字
// //   SEX_BANNED_PATTERNS.forEach((re) => { out = out.replace(re, '*'); });
// //   return out;
// // }

// // 放在文件顶部 sanitizePrompt 附近（与 import 同级作用域）
// let __lastWarnAt = 0; // 节流：防止每次按键都弹出

// function sanitizePrompt(input) {
//   let out = (input || '').slice(0, 1500); // 严格限制 1500 字
//   // 先判断是否命中任何敏感词
//   const hit = SEX_BANNED_PATTERNS.some((re) => re.test(out));

//   // 进行替换（保留你原来的替换逻辑）
//   SEX_BANNED_PATTERNS.forEach((re) => {
//     out = out.replace(re, '*');
//   });

//   // 如有命中，节流后给用户提示
//   if (hit) {
//     const now = Date.now();
//     if (now - __lastWarnAt > 2500) {
//       __lastWarnAt = now;
//       // 提示信息（中日双语示例，可按需只保留中文）
//       message.warning(t('公共良俗违反的词语不要输入。'));
//       // 也可用 t(...) 做多语言：message.warning(t('公共良俗违反的词语不要输入'));
//     }
//   }

//   return out;
// }

// ========================= 可配置：是否启用“更严格模式” =========================
const STRICT = false;

// ========================= 白名单：出现这些词时整体放行 =========================
const SAFE_ALLOWLIST = [
  /rapeseed|grapeseed/i,
  /breaststroke|breastfeed(ing)?|breastmilk/i,
  /peninsula/i,
  /analysis|analytics/i,
  /morality|floral|oralcare/i,
  /胸部(CT|X光|检|檢|检查|檢查|透视|影像|片)/i,
  /乳腺癌|乳房重建|乳房切除|乳腺检查/i,
  /艺术(裸|裸体)|裸体艺术|雕像(裸|裸体)/i,
  /胸部(CT|レントゲン|X線|検診|検査)/i,
  /乳腺(癌|検診|検査)|乳房(切除|再建|検査)/i,
  /芸術(的)?ヌード|裸体(画|像)/i,
];

// ========================= 辅助：Unicode 边界与回退 =========================
const supportsLookbehind = (() => { try { new RegExp('(?<=a)b'); return true; } catch { return false; }})();
const UNI_W = '\\p{L}\\p{N}_';
const LHB   = supportsLookbehind ? `(?<![${UNI_W}])` : `\\b`;
const RHB   = supportsLookbehind ? `(?![${UNI_W}])`  : `\\b`;
const UFLAG = 'giu';
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wb  = (body) => new RegExp(`${LHB}${body}${RHB}`, UFLAG);
const gap = `[\\s\\-_/.,|~–—]{0,3}`;
const phrase = (...tokens) => new RegExp(`${LHB}${tokens.map(esc).join(gap)}${RHB}`, UFLAG);

// ========================= 英文黑名单（拆成“短语类”和“词级类”） =========================
// —— 短语类：必须对整段字符串全局替换（跨词）
const EN_PHRASE_PATTERNS = [
  phrase('have','sex'),
  phrase('having','sex'),
  phrase('had','sex'),
  phrase('sex','with'),
  phrase('sexual','intercourse'),
  phrase('oral','sex'),
  phrase('anal','sex'),
  phrase('group','sex'),
  phrase('sex','video'),
  phrase('sex','act'),
  phrase('sex','acts'),
  phrase('blow','job'),
  phrase('hand','job'),
  phrase('gang','bang'),
];

// —— 词级类：可逐词替换（用分词器）或全局替换（回退）
const EN_WORD_PATTERNS_BASE = [
  wb('porn(?:o|ography|hub)?'),
  wb('nsfw'),
  wb('hentai'),
  wb('xxx'),
  wb('fellatio'),
  wb('cumshot'),
  wb('rape(?:d|s|r)?'),
  wb('incest'),
  wb('genital(?:s)?'),
  wb('penis'),
  wb('vagina'),
  wb('nipple(?:s)?'),
];

// 严格模式追加
const EN_WORD_PATTERNS_STRICT_EXTRA = [
  wb('boob(?:s)?'),
  wb('breast(?:s)?'),
];

// ========================= 中/日黑名单（CJK 直接整串替换） =========================
const CJK_PATTERNS_BASE = [
  /色情|A片|AV片|裸照|裸体|性虐|强奸|强暴|鸡巴|阴道|阴茎|阴唇|乳头|乳房|乳交|口交|肛交|做爱|性交|自慰|卖淫|嫖娼|援交/iu,
  /エロ|セックス|わいせつ|ポルノ|ヌード|レイプ|近親相姦|児童ポルノ|アダルト|風俗|援交|痴漢|変態|凌辱/iu,
];
const CJK_PATTERNS_STRICT_EXTRA = [
  // /乳房/iu,
  // /ヌード/iu,
];

// ========================= 汇总黑名单（用于“是否命中”的快速判断） =========================
const SEX_BANNED_PATTERNS = (() => {
  const EN_WORD = STRICT ? EN_WORD_PATTERNS_BASE.concat(EN_WORD_PATTERNS_STRICT_EXTRA) : EN_WORD_PATTERNS_BASE;
  const CJK_ALL = STRICT ? CJK_PATTERNS_BASE.concat(CJK_PATTERNS_STRICT_EXTRA) : CJK_PATTERNS_BASE;
  return [...EN_PHRASE_PATTERNS, ...EN_WORD, ...CJK_ALL];
})();

// ========================= 分词优先：Intl.Segmenter（词级替换，最少误杀） =========================
const segmenter =
  (typeof Intl !== 'undefined' && Intl.Segmenter)
    ? new Intl.Segmenter('en', { granularity: 'word' })
    : null;

function containsSafeAllowed(text) {
  return SAFE_ALLOWLIST.some(re => re.test(text));
}

// —— 修正版：先“整段替换短语类”，再“词级替换词类” ——
// 这样 `have sex` 等短语就会被替换
function sanitizeWithNotice(input, { replace = '*', onHit } = {}) {
  let out = input || '';
  if (!out) return out;

  if (containsSafeAllowed(out)) return out;

  // 1) 先处理“英文短语类”——对整段字符串做全局替换
  const EN_PHRASES = EN_PHRASE_PATTERNS;
  for (const re of EN_PHRASES) {
    if (re.test(out)) onHit?.('PHRASE', re);
    out = out.replace(re, '*'); // 如需等长遮盖改成 m => '*'.repeat(m.length)
  }

  // 2) 再处理“英文词级类”
  const EN_WORDS = STRICT
    ? EN_WORD_PATTERNS_BASE.concat(EN_WORD_PATTERNS_STRICT_EXTRA)
    : EN_WORD_PATTERNS_BASE;

  if (segmenter) {
    const parts = [];
    for (const seg of segmenter.segment(out)) {
      const { segment, isWordLike } = seg;
      if (!isWordLike) { parts.push(segment); continue; }
      let s = segment;
      for (const re of EN_WORDS) {
        if (re.test(segment)) { onHit?.(segment, re); s = '*'; break; }
      }
      parts.push(s);
    }
    out = parts.join('');
  } else {
    // 回退：没有分词器就直接全局替换（仍使用 Unicode 边界）
    for (const re of EN_WORDS) out = out.replace(re, '*');
  }

  // 3) 最后处理 CJK —— 整串替换（CJK 无空格分词）
  const CJK_ALL = STRICT ? CJK_PATTERNS_BASE.concat(CJK_PATTERNS_STRICT_EXTRA) : CJK_PATTERNS_BASE;
  for (const re of CJK_ALL) out = out.replace(re, '*');

  return out;
}

// ========================= 你的 sanitizePrompt（调用保持不变） =========================
let __lastWarnAt = 0;

function sanitizePrompt(input) {
  let clipped = (input || '').slice(0, 1500);

  const shouldWarn = (() => {
    if (containsSafeAllowed(clipped)) return false;
    return SEX_BANNED_PATTERNS.some((re) => re.test(clipped));
  })();

  const out = sanitizeWithNotice(clipped, {
    replace: '*',
    onHit: () => {}, // 真正的提示放到统一节流
  });

  if (shouldWarn) {
    const now = Date.now();
    if (now - __lastWarnAt > 2500) {
      __lastWarnAt = now;
      message.warning(t ? t('公共良俗违反的词语不要输入。') : '公共良俗违反的词语不要输入。');
    }
  }
  return out;
}

// [REF-KEYWORDS CHECK] —— 有参考图时，prompt 必须包含下列任意关键词
const promptHasReferenceKeyword = (txt) => {
  const s = (txt || '').toLowerCase();
  const patterns = [
    /参考图/,        // 简中
    /参考圖/,        // 繁中（以防）
    /参考図/,        // 日文
    /参考画像/,      // 日文
    /参考イメージ/,      // 日文
    /reference image/i,
    /reference picture/i,
  ];
  return patterns.some((re) => re.test(s));
};

const Draw = () => {
  const imgEditorRef = useRef(null);
  const maskRef = useRef(null);
  const maskData = useRef(null);
  const baseImgRef = useRef(null);
  const {
    allClassify,
    tickets,
    get_tickets,
    set_result_imgs,
    start_img,
    set_start_img,
    result_single_img,
    set_result_single_img,
    set_function_page,
    check_history_data,
  } = useModel('global');
  const { search } = useLocation();
  const searchParams = new URLSearchParams(search);
  const img = searchParams.get('img');
  const { setShowRechargeModal, userInfo } = useModel('loginModel');
  const {
    show_start_tab,
    set_show_start_tab,
    open,
    setOpen,
    promptTxt,
    setPromptTxt,
    style_img,
    set_style_img,
    upload_img,
    set_upload_img,
    upload_show_img,
    set_upload_show_img,
    task_id,
    set_task_id,
    queue_num,
    set_queue_num,
    interval,
    setInterval,
    has_start,
    set_has_start,
    classifyId3,
    set_classifyId3,
    classifyId2,
    set_classifyId2,
    classifyId2_index,
    set_classifyId2_index,
    view,
    set_view,
    ignoreWordAndImage,
    set_ignoreWordAndImage,
  } = useModel('architecturalRenderModel');
  // [BASE RESET] —— 统一清空底图 & 来源
  const clearBaseImage = () => {
    set_upload_img('');                 // 清空底图 URL
    setBaseUploadSource('none');        // 同步来源为 none
    setTemplateSize('Auto');            // UI 恢复到 Auto（不触发上传）
  };

  const [lock, set_lock] = useState(1); //画像拡大倍率の設定
  const [cnStrength, set_cnStrength] = useState(0.8); //topPの設定
  const [cfg, set_cfg] = useState(0.8); //Temprature cfgの設定
  // 高阶设置开关：勾选后显示 TopP / Temperature 两行
  const [highLevelEnabled, setHighLevelEnabled] = useState(false);

  const [number, setNumber] = useState(45);
  // 显示时长：不放大/放大各档
  useEffect(() => {
    setNumber(getBaseSeconds(lock));
  }, [lock]);

  // 基准时长：由 lock 映射
  const getBaseSeconds = (lockVal) => {
    const n = Math.round((Number(lockVal) || 0) * 2) / 2; // 规整到 0.5 步进
    if (n === 1)   return 50;  // 不放大
    if (n === 2)   return 100; // 放大
    if (n === 2.5) return 110; // 放大
    if (n === 3)   return 120; // 放大
    return 45;                 // 兜底
  };

  const [num_interval, set_num_interval] = useState(undefined);

  const [scale, set_scale] = useState(1); //Workflow実行種類の設定
  const [ratio, set_ratio] = useState('#E10000'); // 線の色み設定
  const handleStrokeColorChange = (hex) => {
    set_ratio(hex);
  };
  // useEffect(() => {
  //   console.log('selected color is::::', ratio);
  // }, [ratio]);
  const [ckpt, set_ckpt] = useState('Auto'); //templateSizeを用いてckptで画像比率の設定で使用

  // [TEMPLATE SELECT STATE] —— 新增：尺寸下拉的受控值
  const [templateSize, setTemplateSize] = useState('Auto'); //画像比率の設定で使用
  // [NEW] —— Gemini 最小补边策略得到的“名义比”占位；默认 Auto
  const [last_img_ratio, set_last_img_ratio] = useState('Auto');

  // [BASE SOURCE FLAG] —— 'template' | 'local' | 'none'
  const [baseUploadSource, setBaseUploadSource] = useState('none');

  // 功能907：剩余次数（null=未设置/不限；number=剩余次数；undefined=尚未拉取）
  const [featureRemain907, setFeatureRemain907] = useState(undefined);

  // 统一成功判定（与你其它页面风格一致，兼容 0/'0'/code=0）
  const ok = (res) =>
    (res?.error && (res.error.errorCode === 0 || res.error.errorCode === '0')) ||
    res?.code === 0;

  // 便捷判断：是否由尺寸下拉模板触发的 base 图
  const isTemplateBase = baseUploadSource === 'template';

  // [COS TEMPLATE MAP] —— 新增：预置尺寸与 COS 透明模板 URL（按你 COS 实际路径改）
  const TEMPLATE_OPTIONS = [
    { label: '1024 x 1024 (1:1)', value: '1:1', url: 'https://blue-user-1304000175.cos.ap-tokyo.myqcloud.com/templates_base/tg1024x1024.png' },
    { label: '1184 x 864 (4:3)', value: '4:3', url: 'https://blue-user-1304000175.cos.ap-tokyo.myqcloud.com/templates_base/tg1184x864.png' },
    { label: '1248 x 832 (3:2)', value: '3:2', url: 'https://blue-user-1304000175.cos.ap-tokyo.myqcloud.com/templates_base/tg1248x832.png' },
    { label: '1344 x 768 (16:9)', value: '16:9', url: 'https://blue-user-1304000175.cos.ap-tokyo.myqcloud.com/templates_base/tg1344x768.png' },
    { label: '864 x 1184 (3:4)', value: '3:4', url: 'https://blue-user-1304000175.cos.ap-tokyo.myqcloud.com/templates_base/tg864x1184.png' },
    { label: '832 x 1248 (2:3)', value: '2:3', url: 'https://blue-user-1304000175.cos.ap-tokyo.myqcloud.com/templates_base/tg832x1248.png' },
    { label: '768 x 1344 (9:16)', value: '9:16', url: 'https://blue-user-1304000175.cos.ap-tokyo.myqcloud.com/templates_base/tg768x1344.png' },
    { label: '1152 x 896 (5:4)', value: '5:4', url: 'https://blue-user-1304000175.cos.ap-tokyo.myqcloud.com/templates_base/tg1152x896.png' },
    { label: '896 x 1152 (4:5)', value: '4:5', url: 'https://blue-user-1304000175.cos.ap-tokyo.myqcloud.com/templates_base/tg896x1152.png' },
    { label: '1536 x 672 (21:9)', value: '21:9', url: 'https://blue-user-1304000175.cos.ap-tokyo.myqcloud.com/templates_base/tg1536x672.png' },
  ];

  // ==================== GEMINI STD (与节点 _STD_SIZES 完全一致) ====================
  // 节点的 _STD_SIZES：("1024x1024 (~1:1)",1024,1024) ... 共10个（含竖向）
  // 参考：节点源码 _STD_SIZES 列表。我们附带一个简洁的名义比，便于直接输出 '16:9' 等。
  const GEMINI_STD_SIZES = [
    { label: '1024x1024 (~1:1)',  w: 1024, h: 1024, ratio: '1:1' },
    { label: '1184x864 (~4:3)',   w: 1184, h: 864,  ratio: '4:3' },
    { label: '1248x832 (3:2)',    w: 1248, h: 832,  ratio: '3:2' },
    { label: '1344x768 (~16:9)',  w: 1344, h: 768,  ratio: '16:9' },
    { label: '864x1184 (~3:4)',   w: 864,  h: 1184, ratio: '3:4' },
    { label: '832x1248 (2:3)',    w: 832,  h: 1248, ratio: '2:3' },
    { label: '768x1344 (~9:16)',  w: 768,  h: 1344, ratio: '9:16' },
    { label: '1152x896 (~5:4)',   w: 1152, h: 896,  ratio: '5:4' },
    { label: '896x1152 (~4:5)',   w: 896,  h: 1152, ratio: '4:5' },
    { label: '1536x672 (~21:9)',  w: 1536, h: 672,  ratio: '21:9' },
  ];

  // =============== 工具函数（严格复刻节点的最小补边 + divN 整除思路） ===============
  const gcd = (a,b) => { a=Math.abs(a); b=Math.abs(b); while(b){ const t=a%b; a=b; b=t; } return a||1; };
  const lcm = (a,b) => Math.abs(a*b)/gcd(a,b);
  const ceilDiv = (a,b) => Math.floor((a + b - 1) / b);

  // 求满足：tw=p*k >= W, th=q*k >= H，且 tw%N==0 且 th%N==0 的最小 (tw,th)
  const minimalCanvasDivN = (W,H, p,q, N=8) => {
    // k 必须让 p*k 与 q*k 都是 N 的倍数
    const needMulP = N / gcd(p, N);
    const needMulQ = N / gcd(q, N);
    const needMul  = lcm(needMulP, needMulQ);  // k 必须是 needMul 的倍数
    // 先求能覆盖原图的 k0，再提升到 needMul 的倍数
    const k0 = Math.max(ceilDiv(W, p), ceilDiv(H, q));
    const k  = ceilDiv(k0, needMul) * needMul;
    return { tw: p * k, th: q * k };
  };

  // 评估一个标准尺寸（与节点 _eval_one 一致）：返回评分与各边补边等
  const evalOne = (W,H, stdW, stdH, N=8, label='') => {
    const g = gcd(stdW, stdH);
    const p = stdW / g, q = stdH / g;                  // 精确比例 p:q
    const { tw, th } = minimalCanvasDivN(W, H, p, q, N);
    const pl = Math.max(0, Math.floor((tw - W) / 2));
    const pr = Math.max(0, tw - W - pl);
    const pt = Math.max(0, Math.floor((th - H) / 2));
    const pb = Math.max(0, th - H - pt);
    const area_add = (tw * th) - (W * H);
    const max_side_pad = Math.max(pl + pr, pt + pb);
    const side = (pl+pr>0 && pt+pb>0) ? 'both' : ((pl+pr>0) ? 'width' : ((pt+pb>0) ? 'height' : 'none'));
    const score = [area_add, max_side_pad];            // 与节点相同的排序主次
    return { label, stdW, stdH, p, q, tw, th, pl, pr, pt, pb, side, score };
  };

  // 主函数：在 10 个标准里选“最小补边”（与节点 auto_min_padding 相同）
  const chooseGeminiByMinPadding = (W,H, multipleOf=8) => {
    let best = null;
    for (const s of GEMINI_STD_SIZES) {
      const cand = evalOne(W, H, s.w, s.h, multipleOf, s.label);
      cand.ratio = s.ratio; // 附上名义比（例如 '16:9'）
      if (!best) best = cand;
      else {
        // 与节点相同：按 (area_add, max_side_pad) 的字典序比较
        const [a1,b1] = cand.score;
        const [a2,b2] = best.score;
        if (a1 < a2 || (a1 === a2 && b1 < b2)) best = cand;
      }
    }
    return best; // 返回最优方案（含 ratio）
  };

  // —— 尺寸读取用 ——
  // .right-content 容器
  const rightContentRef = useRef(null);
  // .right-content .left 区域
  const leftPaneRef = useRef(null);
  // [NEW] —— 记住“最终用于上传的底图尺寸”（放大后 or 原图）
  const lastBaseDimsRef = useRef({ w: 0, h: 0 });
  // [NEW] —— 记录最近一次用于比率推定的底图 src，避免重复重算
  const lastRatioSourceRef = useRef('');


  // 读到的尺寸（供程序使用）
  const [rightContentHeight, setRightContentHeight] = useState(0);
  const [leftWidth, setLeftWidth] = useState(0);

  const [functiontype, setfunctiontype] = useState(907);
  // 监听 right-content 与 left 面板尺寸变化，并保存 height/width
  useEffect(() => {
    const rc = rightContentRef.current;
    const left = leftPaneRef.current;
    setfunctiontype(907);
    if (!rc || !left) return;
    //console.log('right-content height:::: =', left.getBoundingClientRect().height);
    const update = () => {
    const rect = left.getBoundingClientRect(); // 获取left元素尺寸
    const ajustdim = rect.height > 900 ? 210 : 180; // 根据高度判断ajustdim
      // getBoundingClientRect()：含小数，包含 padding+border（不含 margin）
      setRightContentHeight(left.getBoundingClientRect().height - ajustdim);
      setLeftWidth(left.getBoundingClientRect().width);
    };

    // 初次读取（等一帧保证布局完成）
    let rafId = requestAnimationFrame(update);

    const handleResize = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };

    // 优先用 ResizeObserver，兼容则退回 window.resize
    let ro;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(handleResize);
      ro.observe(left);
    } else {
      window.addEventListener('resize', handleResize);
    }

    // 清理
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(rafId);
    };
  }, []); // 只需挂载时建立监听
  
  useEffect(() => {
    get_tickets();
    if (!userInfo?.userId) {
      message.info(t('请先登录'));
      location.href = '/list';
      return;
    }

    if (img) {
      set_upload_img(img);
    }
    // 追加：拉取功能907的剩余次数
    (async () => {
      try {
        //console.log('userInfo.userId：：', userInfo.userId);
        const res = await getFeatureRemain({ userId: userInfo.userId, classifyId: 907 });
        if (ok(res)) {
          setFeatureRemain907(res.data); // 可能是 null（表示未设置/不限）
        }
      } catch {}
    })();

  }, []);

  useEffect(() => {
    //console.log('check_history_data', check_history_data);
    if (img) {
      set_upload_img(img);
      return;
    }
    if (check_history_data?.promptId) {
      set_upload_img(check_history_data.image);
      setPromptTxt(check_history_data.text);
      set_lock(check_history_data.lock ?? 1);
      set_cnStrength(check_history_data.cnStrength ?? 0.8);
      set_cfg(check_history_data.cfg ?? 0.8);
      //setTemplateSize(check_history_data.ckpt ?? 'Auto');
      if (check_history_data.ckpt && check_history_data.ckpt !== 'Auto') {
        set_last_img_ratio(check_history_data.ckpt);
      }



      if (check_history_data.ipadapterImgage) {
        set_style_img(check_history_data.ipadapterImgage.replace('https://', ''));

      }
      if (check_history_data.mask) {
        maskData.current = 'https://' + check_history_data.mask;
      }
    }
  }, [allClassify, check_history_data, img]);

  // [NEW] —— 兜底：页面已有底图但比率仍为 Auto 时，按“最小补边 + div8”的节点算法重算一次
  useEffect(() => {
    if (!upload_img) return;
    if (last_img_ratio !== 'Auto') return;
    if (lastRatioSourceRef.current === upload_img) return;

    const src = upload_img.startsWith('http') ? upload_img : `https://${upload_img}`;
    const probe = new Image();
    probe.crossOrigin = 'anonymous'; // 尽量拿到尺寸（某些跨域也能拿到 naturalWidth/Height）
    probe.src = src;
    probe.onload = () => {
      const w = probe.naturalWidth;
      const h = probe.naturalHeight;
      if (w && h) {
        try {
          const best = chooseGeminiByMinPadding(w, h, 8);
          lastBaseDimsRef.current = { w, h };              // 让 start_task 的兜底也有尺寸可用
          set_last_img_ratio(best?.ratio || 'Auto');
          lastRatioSourceRef.current = upload_img;         // 记住算过的来源，避免重复
          // message.success(t('推定された比率：') + (best?.ratio || 'Auto'));
          // console.log('[Gemini最小補辺:history/URL兜底] ratio=%s (%s) canvas=%dx%d add=%d',
          //   best?.ratio, best?.label, best?.tw, best?.th, best?.score?.[0]);
        } catch (e) {
          // 忽略异常，不影响用户继续操作
        }
      }
    };
    probe.onerror = () => {};
  }, [upload_img, last_img_ratio]);


  const clear = useInterval(async () => {
    const res = await getTaskByTaskId({ taskId: task_id });
    if (res.data?.resultImg && res.data?.status == 1 && res.error.errorCode == 0) {
      // 运行完成
      const img_arr = res.data?.resultImg.split(';');
      set_function_page(1);
      // set_upload_img('');
      clearBaseImage();
      set_upload_show_img('');
      set_start_img(`${upload_img}`);

      if (img_arr.length == 1) {
        set_result_single_img(img_arr[0]);
        history.push('/done2?id=' + task_id);
      } else {
        set_result_imgs(img_arr);
        history.push('/done2?id=' + task_id);
      }
      setNumber((res.data.queueNum + 1) * getBaseSeconds(lock));
      set_num_interval(undefined);
      setInterval(undefined);
      set_has_start(false);
      return;
    }
    if (res.data.status == 2) {
      message.error(t('流程失败，请联系客服'));
      setInterval(undefined);
      setNumber((res.data.queueNum + 1) * getBaseSeconds(lock));
      set_num_interval(undefined);
      return;
    }
  }, interval);

  // [TEMPLATE SELECT HANDLER] —— 新增：选择尺寸后，抓取 COS 模板并走 base 上传链
  const handleTemplateSelect = async (val) => {
    const opt = TEMPLATE_OPTIONS.find(o => o.value === val);
    if (!opt) return;
    try {
      const res = await fetch(opt.url, { cache: 'no-store' });
      if (!res.ok) throw new Error('fetch failed');
      const blob = await res.blob();
      const file = new File([blob], `template_${val}.png`, { type: blob.type || 'image/png', lastModified: Date.now() });

      // 标记：来自模板
      setBaseUploadSource('template');

      // 关键：来源标记传入 customRequest，仍然走你现有的 type=2 链
      await customRequest({ file, __fromTemplate: true }, 2);

      // 这里**不要**再 setTemplateSize(undefined)，保持选中的值
    } catch (e) {
      message.error(t('模板获取失败，请稍后重试'));
    }
  };

  const clear2 = useInterval(async () => {
    if (number > 0) {
      setNumber(number - 1);
    }
  }, num_interval);

  const onChangecfg = (newValue) => {
    set_cfg(newValue);
  };

  const promptContent = (
    <div className="popContainer">
      {t('提示词（点击自动写入输入框）')}
      <Tabs defaultActiveKey="1" tabPosition={'top'} style={{ height: 220 }}>
        {arch_prompt.map((v, i) => {
          const id = String(i);
          return (
            <TabPane tab={`${v.category.zh}`} key={id}>
              <div className={'subPrompt'}>
                {v.subcategories.map((t) => {
                  return (
                    <Tag
                      key={t.en}
                      color="success"
                      style={{
                        fontSize: 18,
                        marginBottom: 8,
                        padding: '2px 12px',
                        cursor: 'pointer',
                      }}
                      onClick={() => {
                        if (promptTxt) {
                          const txt = promptTxt + `,${t.en}`;
                          setPromptTxt(txt);
                        } else {
                          setPromptTxt(`${t.en}`);
                        }
                      }}
                    >{`${t.en}`}</Tag>
                  );
                })}
              </div>
            </TabPane>
          );
        })}
      </Tabs>
    </div>
  );
  // [SCALE DECIDE] —— 统一计算 scale；含“prompt 必填”与“参考关键词”约束
  const decideScale = () => {
    const hasBase   = !!upload_img;               // 是否已有底图
    const hasStyle  = !!style_img;                // 是否有参考图
    const isTemplate = templateSize !== 'Auto';   // 是否模板尺寸模式

    // 底图都没有就不开始（沿用你的既有校验策略）
    if (!hasBase) return null;

    // ★ 所有模式：prompt 必须非空
    const hasPrompt = !!(promptTxt && promptTxt.trim());
    if (!hasPrompt) {
      message.info(t('プロンプト欄にあなたの言葉（指示内容）を入力してください'));
      return null;
    }

    // ★ 有参考图时（1/2/5/6），prompt 必须包含参考图关键词
    if (hasStyle && !promptHasReferenceKeyword(promptTxt)) {
      message.info(
        t('参考キーワードを含めてください：') +
        '「参考図 / 参考画像 / 参考イメージ / reference image / reference picture / 参考图」'
      );
      return null;
    }

    //return 9;

    // ===== 分流到 scale =====
    if (!isTemplate) {
      // 本地（templateSize === 'Auto'）
      if (hasStyle) {
        return lock !== 1 ? 1 : 2;  // 参考图：缩放/不缩放
      } else {
        return lock !== 1 ? 3 : 4;  // 无参考图：缩放/不缩放
      }
    } else {
      // 模板（templateSize !== 'Auto'）
      if (hasStyle) {
        return lock !== 1 ? 5 : 6;  // 参考图：缩放/不缩放
      } else {
        return lock !== 1 ? 7 : 8;  // 无参考图：缩放/不缩放
      }
    }
  };

  const customRequest = (option, type) => {
      //console.log(option);
      // console.log('right-content height =', rightContentHeight, 'left width =', leftWidth);
      
      // 分离处理：类型1为风格参考图，保持原有逻辑不变
      if (type === 1) {
        const key = `${new Date().getTime()}_${option.file.size}_.${option.file.name.split('.').pop()}`;
        message.loading({
          type: 'loading',
          content: t('图片上传中...'),
          duration: 0,
        });
        COS.uploadFile(
          {
            Bucket: 'blue-user-1304000175' /* 填入您自己的存储桶，必须字段 */,
            Region: 'ap-tokyo' /* 存储桶所在地域，例如ap-beijing，必须字段 */,
            Key: key /* 存储在桶里的对象键（例如1.jpg，a/b/test.txt），必须字段 */,
            Body: option.file /* 必须，上传文件对象，可以是input[type="file"]标签选择本地文件后得到的file对象 */,
          },
          (err, data) => {
            message.destroy();
            if (!data?.Location) {
              message.error(t('图片上传失败'));
              return;
            }
            set_style_img(data?.Location);
            set_classifyId3(-1);
          },
        );
        return; // 结束执行
      }

      // 分离处理：类型2为渲染底图，增加预处理逻辑
      if (type === 2) {

        // [BASE SOURCE WRITE] —— 未携带模板标记则视为“本地”
        if (!option.__fromTemplate) {
          setBaseUploadSource('local');
          // 只要是本地上传，就强制把尺寸选择恢复为 'Auto'
          if (templateSize !== 'Auto') setTemplateSize('Auto');
        }

        const originalFile = option.file;
        const img = new Image();
        img.src = URL.createObjectURL(originalFile);

        img.onload = () => {
          URL.revokeObjectURL(img.src); // 释放内存

          const w = img.naturalWidth;
          const h = img.naturalHeight;
          const longEdge = Math.max(w, h);

          // 定义一个统一的上传函数，接收一个File对象
          const doUpload = (fileToUpload) => {
            const key = `${new Date().getTime()}_${fileToUpload.size}_.${fileToUpload.name.split('.').pop()}`;
            message.loading({
              type: 'loading',
              content: t('图片上传中...'),
              duration: 0,
            });

            COS.uploadFile(
              {
                Bucket: 'blue-user-1304000175',
                Region: 'ap-tokyo',
                Key: key,
                Body: fileToUpload,
              },
              (err, data) => {
                message.destroy();
                if (!data?.Location) {
                  message.error(t('图片上传失败'));
                  return;
                }
                // === 上传成功：来源落盘（以 option.__fromTemplate 为准） ===
                setBaseUploadSource(option.__fromTemplate ? 'template' : 'local');
                // 更新底图相关的状态
                maskData.current = '';
                set_upload_img(`${data?.Location}`);
                const reader = new FileReader();
                reader.onload = function (event) {
                  set_upload_show_img(event.target.result);
                };
                reader.readAsDataURL(fileToUpload);
              },
            );
          };

          // 判断是否需要放大
          if (!option.__fromTemplate && longEdge > 0 && longEdge < 1088) {
            // 计算放大后的新尺寸
            const scale = 1344 / longEdge;
            const newW = Math.round(w * scale);
            const newH = Math.round(h * scale);

            const canvas = document.createElement('canvas');
            canvas.width = newW;
            canvas.height = newH;
            const ctx = canvas.getContext('2d');

            if (ctx) {
              // 设置高质量的图片缩放
              ctx.imageSmoothingEnabled = true;
              ctx.imageSmoothingQuality = 'high';
              ctx.drawImage(img, 0, 0, newW, newH);

            // [NEW] —— 用“放大后的最终尺寸”走最小补边逻辑，得到与节点一致的名义比
            try {
              const best = chooseGeminiByMinPadding(newW, newH, 8); // multiple_of=8
              lastBaseDimsRef.current = { w: newW, h: newH }; // [NEW]
              set_last_img_ratio(best?.ratio || 'Auto');
              // message.success(t('推定された比率：') + (best?.ratio || 'Auto'));
              // console.log('[Gemini最小補辺] ratio=%s (%s) canvas=%dx%d add=%d',
              //             best?.ratio, best?.label, best?.tw, best?.th, best?.score?.[0]);
            } catch (e) {}

              // 将Canvas内容转为File对象
              canvas.toBlob(
                (blob) => {
                  if (blob) {
                    const upscaledFile = new File([blob], originalFile.name, {
                      type: originalFile.type,
                      lastModified: Date.now(),
                    });
                    doUpload(upscaledFile); // 上传放大后的文件
                  } else {
                    message.error(t('图片优化失败，将上传原图'));
                    doUpload(originalFile); // 如果转换失败，上传原图
                  }
                },
                originalFile.type,
                1,
              );
            } else {
              message.error(t('无法进行图片优化，将上传原图'));
              doUpload(originalFile); // 如果Canvas上下文不存在，上传原图
            }
          } else {
            // [NEW] —— 用“原图尺寸”走最小补边逻辑
            try {
              const best = chooseGeminiByMinPadding(w, h, 8);
              lastBaseDimsRef.current = { w, h }; // [NEW]
              set_last_img_ratio(best?.ratio || 'Auto');
              // message.success(t('推定された比率：') + (best?.ratio || 'Auto'));
              // console.log('[Gemini最小補辺] ratio=%s (%s) canvas=%dx%d add=%d',
              //             best?.ratio, best?.label, best?.tw, best?.th, best?.score?.[0]);
            } catch (e) {}

            // 如果图片尺寸达标，直接上传原图
            doUpload(originalFile);
          }
        };

        img.onerror = () => {
          URL.revokeObjectURL(img.src);
          message.error(t('图片文件加载失败，请重新选择'));
        };
      }
  };
  useEffect(() => {
    localStorage.removeItem('gpuId');
  }, []);

  const { run: start_task } = useDebounceFn(
    async (num) => {
      if (!userInfo?.userId) {
        message.info(t('请先登录'));
        return;
      }
      if (!tickets || tickets == 0) {
        message.info(t('今日次数已用完'));
        setShowRechargeModal(true);
        return;
      }
      if (!tickets || tickets <= 3) {
        message.info(t('有償ユーザーのみ使用できます'));
        setShowRechargeModal(true);
        return;
      }
      // 有配置时(非 null)，剩余<=0 直接拦截并提示充值
      if (featureRemain907 !== undefined && featureRemain907 !== null && featureRemain907 <= 0) {
        setShowRechargeModal(true);
        message.warning('该功能次数不足，请充值后再试');
        return;
      }

      if (has_start) {
        message.info(t('正在渲染中'));
        return;
      }
      if (!upload_img) {
        message.info(
        t('请上传图片') +
        '。　もしくは生成する画像のサイズを設定してください'
      );
        return;
      }
      const nextScale = decideScale();
      if (nextScale == null) return;      // 被规则拦下（prompt 为空或缺少关键词等）
      set_scale(nextScale);

      // [NEW] —— 兜底：若此刻 last_img_ratio 仍为 'Auto'，用已记录的最终尺寸同步重算一次
      if (last_img_ratio === 'Auto' && lastBaseDimsRef.current?.w > 0 && lastBaseDimsRef.current?.h > 0) {
        try {
          const best = chooseGeminiByMinPadding(lastBaseDimsRef.current.w, lastBaseDimsRef.current.h, 8);
          if (best?.ratio) {
            set_last_img_ratio(best.ratio);
          }
        } catch (e) {}
      }

      set_has_start(true);
      const params = {
        num,
        lock: lock, //拡大倍率
        ckpt: last_img_ratio, //画像比率 templateSize default:'Auto'
        cnStrength: cnStrength, //TopP  defalut:0.95 低い場合参考画像の反映は強くなる
        cfg: cfg, //温度 cfg temperature defalut:0.8
        ratio: ratio, //指示線の色
        scale: nextScale, //実行Workflowの種類 1:image2+zoom 2:image2 3:image1+zoom 4:image1 5:text+zoom 6:text 7: text+image1+zoom 8:text+image1
        image: baseImgRef.current.includes('http')
          ? baseImgRef.current
          : `https://${baseImgRef.current}`,
        maskUrl: maskRef.current.includes('http') ? maskRef.current : `https://${maskRef.current}`,
        classifyId1: allClassify[27]?.id,
        classifyWord1: allClassify[27]?.name,
        text: strPromptedit(promptTxt),
      };
      if (localStorage.getItem('gpuId')) {
        params.gpuId = localStorage.getItem('gpuId');
      }
      if (maskData.current) {
        params.mask = maskData.current;
      }
      if (style_img) {
        params.ipadapterImgage = `https://${style_img}`;
      }
      message.loading({
        type: 'loading',
        content: t('开始设置，请稍等...'),
        duration: 0, 
      });
      //  console.log('paramas::::', params);

      const res = await startTask(params);
      message.destroy();
      if (res.error.errorCode == 0 && res.data?.taskId != null) {
        setNumber((res.data.queueNum + 1) * getBaseSeconds(lock));
        set_num_interval(1000);
        set_queue_num(res.data.queueNum);
        set_task_id(res.data.taskId);
        get_tickets();
        setInterval(3000);
        // 可选：发起成功后刷新一次功能907剩余次数
        try {
          const r2 = await getFeatureRemain({ userId: userInfo.userId, classifyId: 907 });
          if (ok(r2)) setFeatureRemain907(r2.data);
        } catch {}
      } else {
        set_has_start(false);
        if (res.error.errorCode == 1) {
          message.error(res.error.errorMsg);
          return;
        }
        if (res.data?.taskId == null) {
          if (res.error.errorMsg == '未登录') {
            message.error(t('账号已在其他地方登录'));
            const res = await logout();
            setTimeout(() => {
              window.location.reload();
            }, 2000);
          } else {
            message.error(t('任务发起失败，taskId为null'));
          }
        } else {
          message.error(res.error.errorMsg);
        }
      }
      //console.log('res', res);
    },
    {
      wait: 500,
    },
  );

  return (
    <>
      <Header />
      <div className="designeditpro">
        <div className="draw-left">
          <div
            className="draw-back"
            onClick={() => {
              if (window.history.length == 1) {
                location.href = '/list';
              } else {
                history.back();
              }
            }}
          >
            <ArrowLeftOutlined style={{ marginRight: 12, cursor: 'pointer' }} />
            <span>{t('デザイン・編集Pro')}</span>
          </div>
          <div className="style">
            <div className="style-item">
              {!style_img ? (
                <Upload
                  name="image"
                  multiple={false}
                  maxCount={1}
                  showUploadList={false}
                  // beforeUpload={(file) => validateImageFile(file, t, message)}
                  beforeUpload={(file) => preprocessImageFile(file, t, message, false)}

                  customRequest={(option) => customRequest(option, 1)}
                >
                  <div className="item-wrapper">
                    <div className="plus">+</div>
                    <div className="plus-label">{t('参考画像をアップロードしてください')}</div>
                  </div>
                </Upload>
              ) : (
                <Popover
                trigger={['hover','click']}
                  content={
                    <img
                      width={500}
                      src={`//${style_img}`}
                      alt=""
                      style={{ display: 'block', maxWidth: '90vw', maxHeight: '80vh', objectFit: 'contain' }}
                    />
                  }
                  placement="right"
                  overlayStyle={{ padding: 0 }}
                >
                  <div className="style-item" onClick={() => set_classifyId3(-1)}>
                    <div className="item-wrapper">
                      <img src={`//${style_img}`} className="picture" />
                      <div
                          className="del"
                          onMouseDown={(e) => e.stopPropagation()}
                          onTouchStart={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            set_style_img('');
                          }}
                         >
                        <img src={'/imgs/del.png'} className="del-icon" />
                      </div>
                    </div>
                    <div className="label">{t('我的参考图')}</div>
                  </div>
                </Popover>
              )}
            </div>
             <div className="label">　</div>
          </div>

          <div className="tips">
            <div className="tip-title">
              <div className="label">{t('プロンプト（必須）：')}</div>
              {/* <Popover
                trigger="click"
                placement="right"
                visible={open}
                content={promptContent}
                onVisibleChange={() => setOpen(!open)}
              >
                <div className="btn">
                  {t(`提示词库 `)}&gt;<div className="btn_line"></div>
                </div>
              </Popover> */}
            </div>
            <div className="tip-content">
              {/* <Select
                defaultValue="兼顾提示词和风格"
                style={{
                  width: 180,
                  height: 40,
                }}
                value={ignoreWordAndImage}
                onChange={(e) => set_ignoreWordAndImage(e)}
                options={[
                  // {
                  //   value: false,
                  //   label: '兼顾提示词和风格',
                  // },
                  {
                    value: false,
                    label: '风格为主',
                  },
                  {
                    value: true,
                    label: '提示词为主',
                  },
                ]}
              />
              <div className="line" /> */}
              <div className="content">
                <textarea
                  style={{
                    backgroundColor: '#1d1d1d',
                    border: 0,
                    borderRadius: 6,
                    padding: 12,
                    width: '100%',
                    height: 235,
                  }}
                  value={promptTxt}
                  onChange={(e) => setPromptTxt(sanitizePrompt(e.target.value))}
                  maxLength={1500}
                  placeholder={t('あなたの言葉（自然言語）で指示を入力ください。例：赤枠線内の壁だけを参考画像の素材に変更し、その他は一切変更しない。')}
                />
              </div>
            </div>
          </div>
          <div style={{ height: 12 }} />
          <div className="tips">
            {/* 顶部一行：左侧 Label，右侧勾选框 */}
            <div
              className="tip-title"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
            >
              <div className="label">{t('ハイレベル設定：')}</div>
              <Checkbox
                checked={highLevelEnabled}
                onChange={(e) => setHighLevelEnabled(e.target.checked)}
              >
                <span
                  className="label"
                  style={{ color: '#eaeaea', fontSize: 14, lineHeight: '22px' }}
                >
                  {t('有効化')}
                </span>
              </Checkbox>

            </div>

            {/* 仅在勾选后显示两行设置 */}
            {highLevelEnabled && (
              <div className="hl-panel" style={{ marginTop: 8 }}>
                {/* Row 1: TopP */}
                <div className="hl-row" style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  {/* 问号（保持你既有的 Tooltip + img 用法） */}
                  <Tooltip
                    title={
                      <div>
                        役割：候補の中から“安全圏”だけ選んで生成する度合い。<br/>
                        小さくすると（例：0.5）→ 無難で安定。既存レイアウトや材質指示を外しにくい。<br/>
                        大きくすると（例：0.9–1.0）→ 発想が広がる。色味・質感の揺れや意外な要素が出やすい。<br/>
                        用途の目安：厳密な差し替え・部分修正は小さめ、デザイン案の探索は大きめ。通常はデフォルト値0.8で良いです。
                      </div>
                    }
                  >
                    <img src="/imgs/wenhao.png" className="icon" />
                  </Tooltip>

                  {/* 标签与“ハイレベル設定：”一致的样式 */}
                  <div
                    className="label"
                    style={{ width: 90, color: '#eaeaea', fontSize: 14, lineHeight: '22px' }}
                  >
                    {t('Top-p：')}
                  </div>

                  <div className="slide" style={{ flex: 1 }}>
                    <Slider
                      min={0}
                      max={1}
                      step={0.05}
                      value={cnStrength}
                      onChange={set_cnStrength}                     
                    />
                  </div>
                </div>

                {/* Row 2: Temperature */}
                <div className="hl-row" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Tooltip 
                    title={
                      <div>
                        {t('役割：出力の“振れ幅”を強く/弱くするつまみ。')}<br/>
                        {t('低いほど（例：0.2–0.4）→ 落ち着いた出力。同じ指示で似た結果、色や形がブレにくい。')}<br/>
                        {t('高いほど（例：0.8–1.0）→ 変化が大きい。配色・素材表現・家具配置の試行が増える。')}<br/>
                        {t('用途の目安：正確な置き換え・トーン合わせは低め、雰囲気提案・スタイル検討は高め。')}
                      </div>
                    }
                  >
                    <img src={'/imgs/wenhao.png'} className="icon" />
                  </Tooltip>

                  {/* 与“ハイレベル設定：”一致的样式 */}
                  <div
                    className="label"
                    style={{ width: 90, color: '#eaeaea', fontSize: 14, lineHeight: '22px' }}
                  >
                    {t('temperature：')}
                  </div>

                  <div className="slide" style={{ flex: 1 }}>
                    <Slider
                      min={0}
                      max={1}
                      step={0.05}
                      value={cfg}
                      onChange={onChangecfg}                     
                    />
                  </div>
                </div>
                {/* Quick Recommend (クイック推奨) —— 跟随 highLevelEnabled，仅在勾选后显示 */}
                <div className="hl-row" style={{ display: 'block', marginTop: 12 }}>
                  {/* 标题：沿用“ハイレベル設定：”同款文字样式 */}
                  <div
                    className="label"
                    style={{ color: '#eaeaea', fontSize: 14, lineHeight: '22px', marginBottom: 6 }}
                  >
                    {t('クイック推奨：')}
                  </div>

                  {/* 内容卡片：便于阅读的轻底色块 */}
                  <div
                    style={{
                      background: '#1d1d1d',
                      borderRadius: 8,
                      padding: '8px 12px',
                    }}
                  >
                  <div className="label" style={{ color: '#eaeaea', fontSize: 14, lineHeight: '22px', whiteSpace: 'pre-line' }}>
                    {t('部分差し替え/トレース重視：\nTop-p 0.6–0.8｜Temp 0.2–0.4')}
                  </div>
                  <div className="label" style={{ color: '#eaeaea', fontSize: 14, lineHeight: '22px', whiteSpace: 'pre-line' }}>
                    {t('雰囲気・スタイル探索：\nTop-p 0.9｜Temp 0.7–0.9')}
                  </div>
                  <div className="label" style={{ color: '#eaeaea', fontSize: 14, lineHeight: '22px', whiteSpace: 'pre-line' }}>
                    {t('迷ったら：\nTop-p 0.8｜Temp 0.5（バランス型）')}
                  </div>

                  </div>
                </div>

              </div>
            )}
          </div>        
        </div>
        <div className="draw-right">
          <div className="right-content" ref={rightContentRef}>
            <div className="left" ref={leftPaneRef}>
              {upload_show_img || upload_img ? (
                <div className="pic-container">
                  <ImgEditor
                    ref={imgEditorRef}
                    initMask={maskData.current}
                    upload_show_img={upload_show_img}
                    upload_img={upload_img}
                    rightContentHeight={rightContentHeight}
                    leftWidth={leftWidth}
                    functiontype={functiontype}
                    onStrokeColorChange={handleStrokeColorChange}
                  />
                  {has_start ? (
                    <div className="cover">
                      <img src={'/imgs/icon_zzxrz.png'} className="cover-icon" />
                      <div className="title">{t('正在渲染中')}</div>
                      {Number(number) === 0 ? (
                          // ★ 超时：用与「タスクを実行中」相同的白字样式
                          <div className="queue">{t('画像が急いで向かっています。少々お待ちください。')}</div>
                        ) : Number(queue_num) <= 1 ? (
                          <div className="queue">{`タスクを実行中、約${number}秒で完了予定`}</div>
                        ) : (
                          <div className="queue">{`（${t('前方')}${
                            Number(queue_num) > 0 ? Number(queue_num) - 1 : 0
                          }${t('人排队，预计')}${number}${t('秒完成')}）`}</div>
                        )}
                      <div className="draw-tip">
                        {t('每次渲染结果都是随机的哦')}
                      </div>
                      <div className="draw-tip">
                        {t('若渲染不满意，可多试几次')}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="pic-container">
                  <Dragger
                    name="image"
                    multiple={false}
                    maxCount={1}
                    showUploadList={false}

                    // beforeUpload={(file) => validateImageFile(file, t, message)}
                    beforeUpload={(file) => preprocessImageFile(file, t, message, false)}

                    customRequest={(option) => customRequest(option, 2)}
                  >
                    <div className="pic-container-inner">
                      <img src={'/imgs/icon_tpsc.png'} className="icon-draw" />
                      <div className="label">{t('拖拽底图到这里，或者点击上传')}</div>
                    </div>
                  </Dragger>
                </div>
              )}

              {/* [TEMPLATE SELECT UI START] —— 新增：预置透明模板尺寸下拉；选择后自动作为“底图上传” */}
              <div className="bottom-draw">
                <div className="left-wrapper">
                   <Tooltip title={t('あなたの言葉（自然言語）のみで画像を生成する場合、生成する画像のサイズを必ず設定してください。')}>
                    <img src={'/imgs/wenhao.png'} className="icon" />
                  </Tooltip>
                <div className="label">{t('テキストで画像生成サイズ設定：')}</div>
                <div className="select">
                  <Select
                    allowClear
                    placeholder={t('画像サイズ設定')}
                    value={templateSize}
                    onChange={(v) => {
                      if (!v) {
                        // 清空选择 => 恢复到 Auto，且说明当前没有使用模板作为 base
                        setTemplateSize('Auto');
                        setBaseUploadSource('none');
                        return;
                      }
                      setTemplateSize(v);
                      // 选择后自动上传 COS 模板（见 2.2）
                      handleTemplateSelect(v);
                    }}
                    style={{ width: 140 }}
                    disabled={has_start}
                    options={[{ label: t('画像サイズ設定'), value: 'Auto' },
                      ...TEMPLATE_OPTIONS.map(o => ({ label: o.label, value: o.value }))]}
                    suffixIcon={<DownOutlined />}
                  />
                </div>
              {/* [TEMPLATE SELECT UI END] */}

                  <Tooltip title={t('生成する画像の解像度を設定する。通常はデフォルト値で良いです。その以外設定すると、生成時間が3倍以上かかります')}>
                    <img src={'/imgs/wenhao.png'} className="icon" style={{ marginLeft: 20 }} />
                  </Tooltip>
                  <div className="label">{t('生成画像解像度設定：')}</div>
                  <div className="select">
                    <Select
                      defaultValue={1}
                      style={{
                        width: 120,
                      }}
                      value={lock}
                      onChange={(e) => set_lock(e)}
                      options={[
                      {
                        value: 1,
                        label: t('デフォルト'),
                      },
                      {
                        value: 2,
                        label: t('普通'),
                      },
                      {
                        value: 2.5,
                        label: t('中'),
                      },
                      {
                        value: 3,
                        label: t('高'),
                      },
                      ]}
                    />
                  </div>
                </div>
                <div className="right-wrapper">
                  <ActionRightTickets_Small />
                  <Upload
                    name="image"
                    multiple={false}
                    maxCount={1}
                    disabled={has_start}
                    showUploadList={false}

                    // beforeUpload={(file) => validateImageFile(file, t, message)}
                    beforeUpload={(file) => preprocessImageFile(file, t, message, false)}

                    customRequest={(option) => customRequest(option, 2)}
                  >
                    <div className="btn1">{t('上传图片')}</div>
                  </Upload>
                  <div
                    className={`btn2 ${has_start ? 'active_btn2' : ''}`}
                    style={{
                      position: 'relative',
                      // 出现“剩余”提示时给下面内容留出空间，避免压住虚线框
                      paddingBottom: featureRemain907 !== undefined ? 26 : 0,
                    }}
                    onMouseLeave={() => set_show_start_tab(false)}
                    onMouseEnter={() => {
                      set_show_start_tab(true);
                    }}
                    onClick={() => {
                      if (has_start) {
                        message.info(t('正在渲染中'));
                        return;
                      }
                      if (upload_img) {
                        imgEditorRef.current?.prepare((mask, maskDataStr, baseImg) => {
                          maskRef.current = mask;
                          maskData.current = maskDataStr;
                          baseImgRef.current = baseImg;
                          start_task(1);
                        });
                      } else {
                        message.info(t('请上传图片') + '。　もしくは生成する画像のサイズを設定してください');
                      }
                    }}
                  >
                    <img src={'/imgs/iconvip.png'} className="vip-icon" />
                    {t('开始渲染')}
                    {/* 新增：紧贴按钮下方的“剩余N次”白字提示（绝对定位） */}
                    {featureRemain907 !== undefined && (
                      <div
                        style={{
                          position: 'absolute',
                          top: '100%',         // 紧挨着按钮底部
                          marginTop: 6,        // 与按钮间距
                          left: '50%',
                          transform: 'translateX(-50%)',
                          color: '#fff',
                          fontSize: 14,
                          lineHeight: 1,
                          whiteSpace: 'nowrap',
                          zIndex: 3,           // 保证在虚线框之上
                        }}
                      >
                        {featureRemain907 === null ? 'プレミアムユーザー限定' : `残${featureRemain907}回`}
                      </div>
                    )}
                    {/* {show_start_tab ? (
                      <div className="continue_down">
                        <div
                          onClick={() =>
                            imgEditorRef.current?.prepare((mask, maskDataStr, baseImg) => {
                              maskRef.current = mask;
                              maskData.current = maskDataStr;
                              baseImgRef.current = baseImg;
                              start_task(1);
                            })
                          }
                        >
                          {t('生成1张')}
                        </div>
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            if (userInfo?.type != 1 && userInfo?.type != 2) {
                              setShowRechargeModal(true);
                              return;
                            }
                            imgEditorRef.current?.prepare((mask, maskDataStr, baseImg) => {
                              maskRef.current = mask;
                              maskData.current = maskDataStr;
                              baseImgRef.current = baseImg;
                              start_task(2);
                            });
                          }}
                        >
                          {t('生成2张')}
                          <img src="/imgs/iconvip.png" />
                        </div>
                        <div
                          onClick={(e) => {
                            e.stopPropagation();
                            if (userInfo?.type != 1 && userInfo?.type != 2) {
                              setShowRechargeModal(true);
                              return;
                            }
                            imgEditorRef.current?.prepare((mask, maskDataStr, baseImg) => {
                              maskRef.current = mask;
                              maskData.current = maskDataStr;
                              baseImgRef.current = baseImg;
                              start_task(3);
                            });
                          }}
                        >
                          {t('生成3张')}
                          <img src="/imgs/iconvip.png" />
                        </div>
                      </div>
                    ) : null} */}

                  </div>
                </div>
              </div>
            </div>
            <div className="right">
              <ActionRightTickets />
              <div className="bottom">
                <div className="title1">{t('效果展示：')}</div>
                <div className="title2">
                  {t('AIが画像の内容とあなたの言葉（自然言語）を高度に理解し、デザインの生成や編集を自動で行います。')}
                </div>
                <div className="content">
                  <div className="pic-item">
                    <img
                      src={
                        'https://blue-1304000175.cos.ap-tokyo.myqcloud.com/Eva%e7%9b%b8%e5%85%b3%2feva_imgs%2fweb%2fai%e8%af%a6%e6%83%85%e9%a1%b5%e5%8f%b3%e4%be%a7%2f%e9%80%9a%e7%94%a8AI%2fdesigneditpro%2fturnonlight.gif'
                      }
                      className="picture"
                    />
                    <div className="name">{t('室内の照明をオンにしてください')}</div>
                  </div>
                  <div className="pic-item">
                    <img
                      src={
                        'https://blue-1304000175.cos.ap-tokyo.myqcloud.com/Eva%e7%9b%b8%e5%85%b3%2feva_imgs%2fweb%2fai%e8%af%a6%e6%83%85%e9%a1%b5%e5%8f%b3%e4%be%a7%2f%e9%80%9a%e7%94%a8AI%2fdesigneditpro%2fmeterialchang.gif'
                      }
                      className="picture"
                    />
                    <div className="name">{t('外壁素材を赤いレンガ、大理石へ変更')}</div>
                  </div>
                  <div className="pic-item">
                    <img
                      src={
                        'https://blue-1304000175.cos.ap-tokyo.myqcloud.com/Eva%e7%9b%b8%e5%85%b3%2feva_imgs%2fweb%2fai%e8%af%a6%e6%83%85%e9%a1%b5%e5%8f%b3%e4%be%a7%2f%e9%80%9a%e7%94%a8AI%2fdesigneditpro%2fplantoreal.gif'
                      }
                      className="picture"
                    />
                    <div className="name">{t('間取図を変更')}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Draw;
