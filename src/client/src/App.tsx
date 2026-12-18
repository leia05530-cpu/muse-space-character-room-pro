import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();

type State = ApiResponse<typeof api, "getState">;
type Outfit = {
  hair: string; hairStyle: string; top: string; bottom: string;
  bottomStyle: string; hat: string; accessory: string;
};
type Weather = {
  city: string; area: string; tempC: number; feelsC: number; humidity: number;
  windKmph: number; desc: string; code: string;
  days: Array<{ date: string; maxC: number; minC: number; desc: string }>;
};

const DEFAULT_OUTFIT: Outfit = {
  hair: "#6b4a3a", hairStyle: "long", top: "#f6b8c9", bottom: "#e5537a",
  bottomStyle: "skirt", hat: "bow", accessory: "none",
};

function parseOutfit(json: string): Outfit {
  try {
    const o = JSON.parse(json) as Partial<Outfit>;
    return { ...DEFAULT_OUTFIT, ...o };
  } catch { return DEFAULT_OUTFIT; }
}
function parseWeather(json: string): Weather | null {
  try { return json ? (JSON.parse(json) as Weather) : null; } catch { return null; }
}
function parseDecor(json: string): string[] {
  try { const d = JSON.parse(json) as unknown; return Array.isArray(d) ? d.filter((x): x is string => typeof x === "string") : []; }
  catch { return []; }
}

const pad = (n: number) => String(n).padStart(2, "0");
function todayStr(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function fmtDate(s: string) {
  const d = new Date(`${s}T00:00:00`);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}
function timeAgo(ts: number) {
  const diff = Date.now() - ts;
  if (diff < 60_000) return "刚刚";
  if (diff < 3600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86400_000) return `${Math.floor(diff / 3600_000)} 小时前`;
  const d = new Date(ts);
  return `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
const WEEK = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function speechFor(hour: number, nick: string, weatherDesc: string): string {
  const who = nick ? `${nick}，` : "";
  if (hour < 5) return `${who}这么晚还没睡？快去休息，我陪你一起关灯。`;
  if (hour < 9) return `早上好${nick ? `，${nick}` : ""}！新的一天开始啦，先吃早餐再出门哦。`;
  if (hour < 12) return weatherDesc.includes("雨") ? "外面在下雨，出门记得带伞。" : "上午的光线真好，适合把事情一件件做完。";
  if (hour < 14) return "中午啦，午饭吃了吗？吃饱了才有力气。";
  if (hour < 18) return "下午有点困的话，就起来走走、喝杯水吧。";
  if (hour < 22) return `晚上好${nick ? `，${nick}` : ""}。今天过得怎么样？记一笔日记吧。`;
  return "夜深了，今天辛苦啦。早点休息，明天见。";
}

/* ---------- 角色 SVG（内置图形，可换装） ---------- */
function Character({ outfit, size = 190 }: { outfit: Outfit; size?: number }) {
  const { hair, hairStyle, top, bottom, bottomStyle, hat, accessory } = outfit;
  const skin = "#ffe3d0";
  return (
    <svg width={size} height={size * 1.25} viewBox="0 0 200 250" role="img" aria-label="房间角色">
      {/* 长发后层 */}
      {hairStyle === "long" && <path d="M45 60 Q40 160 52 195 L148 195 Q160 160 155 60 Q100 25 45 60Z" fill={hair} />}
      {hairStyle === "twin" && (
        <>
          <ellipse cx="38" cy="105" rx="17" ry="52" fill={hair} />
          <ellipse cx="162" cy="105" rx="17" ry="52" fill={hair} />
          <circle cx="48" cy="58" r="8" fill="#e5537a" />
          <circle cx="152" cy="58" r="8" fill="#e5537a" />
        </>
      )}
      {hairStyle === "ponytail" && <path d="M138 42 Q175 70 168 150 Q160 175 148 160 Q150 95 128 60Z" fill={hair} />}
      {/* 腿与鞋 */}
      <rect x="82" y="196" width="13" height="34" rx="6" fill={skin} />
      <rect x="105" y="196" width="13" height="34" rx="6" fill={skin} />
      <ellipse cx="86" cy="234" rx="13" ry="7" fill="#3d2c35" />
      <ellipse cx="114" cy="234" rx="13" ry="7" fill="#3d2c35" />
      {/* 下装 */}
      {bottomStyle === "skirt" ? (
        <path d="M68 150 L132 150 L146 202 Q100 214 54 202Z" fill={bottom} />
      ) : (
        <>
          <rect x="70" y="148" width="27" height="56" rx="8" fill={bottom} />
          <rect x="103" y="148" width="27" height="56" rx="8" fill={bottom} />
        </>
      )}
      {/* 上衣与手臂 */}
      <path d="M64 108 Q100 96 136 108 L140 156 Q100 166 60 156Z" fill={top} />
      <path d="M64 112 Q44 140 50 168" stroke={skin} strokeWidth="13" strokeLinecap="round" fill="none" />
      <path d="M136 112 Q156 140 150 168" stroke={skin} strokeWidth="13" strokeLinecap="round" fill="none" />
      <circle cx="100" cy="132" r="7" fill="#ffffff" opacity="0.75" />
      {/* 头 */}
      <circle cx="100" cy="72" r="42" fill={skin} />
      {/* 刘海 */}
      <path d="M58 72 Q56 28 100 28 Q144 28 142 72 Q128 48 112 56 Q100 44 86 56 Q70 48 58 72Z" fill={hair} />
      {hairStyle === "short" && <path d="M56 60 Q52 105 66 112 L70 78Z M144 60 Q148 105 134 112 L130 78Z" fill={hair} />}
      {/* 脸 */}
      <circle cx="84" cy="78" r="4.5" fill="#3d2c35" />
      <circle cx="116" cy="78" r="4.5" fill="#3d2c35" />
      <circle cx="85.5" cy="76.5" r="1.6" fill="#fff" />
      <circle cx="117.5" cy="76.5" r="1.6" fill="#fff" />
      <path d="M93 92 Q100 98 107 92" stroke="#c2607c" strokeWidth="3" strokeLinecap="round" fill="none" />
      <ellipse cx="72" cy="90" rx="8" ry="5" fill="#f6a8bc" opacity="0.8" />
      <ellipse cx="128" cy="90" rx="8" ry="5" fill="#f6a8bc" opacity="0.8" />
      {/* 帽子/发饰 */}
      {hat === "bow" && (
        <g transform="translate(128 34)">
          <path d="M0 0 L-20 -11 L-20 11Z" fill="#e5537a" />
          <path d="M0 0 L20 -11 L20 11Z" fill="#e5537a" />
          <circle r="6" fill="#c73e63" />
        </g>
      )}
      {hat === "cap" && (
        <g>
          <path d="M60 52 Q100 14 140 52Z" fill="#3aa88f" />
          <ellipse cx="142" cy="54" rx="22" ry="6" fill="#2c8570" />
        </g>
      )}
      {hat === "cat" && (
        <g fill={hair}>
          <path d="M64 44 L58 14 L88 30Z" />
          <path d="M136 44 L142 14 L112 30Z" />
          <path d="M67 38 L64 22 L80 30Z" fill="#f6a8bc" />
          <path d="M133 38 L136 22 L120 30Z" fill="#f6a8bc" />
        </g>
      )}
      {hat === "straw" && (
        <g>
          <ellipse cx="100" cy="44" rx="62" ry="12" fill="#f2d492" />
          <path d="M72 44 Q76 16 100 16 Q124 16 128 44Z" fill="#f6dfa8" />
          <rect x="72" y="36" width="56" height="8" fill="#e5537a" />
        </g>
      )}
      {/* 配饰 */}
      {accessory === "glasses" && (
        <g stroke="#3d2c35" strokeWidth="3" fill="none">
          <circle cx="84" cy="78" r="14" />
          <circle cx="116" cy="78" r="14" />
          <path d="M98 78 L102 78" />
        </g>
      )}
      {accessory === "bag" && (
        <g>
          <path d="M138 118 Q162 140 158 168" stroke="#a9744f" strokeWidth="5" fill="none" />
          <rect x="140" y="162" width="38" height="32" rx="8" fill="#d99a63" />
          <rect x="140" y="162" width="38" height="12" rx="6" fill="#b97e4c" />
        </g>
      )}
      {accessory === "scarf" && (
        <g>
          <rect x="72" y="104" width="56" height="16" rx="8" fill="#e5537a" />
          <rect x="112" y="114" width="16" height="36" rx="6" fill="#c73e63" />
        </g>
      )}
      {accessory === "flower" && (
        <g transform="translate(62 52)">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="0" cy="-9" rx="6" ry="9" fill="#f6b8c9" transform={`rotate(${a})`} />
          ))}
          <circle r="5" fill="#f2b544" />
        </g>
      )}
    </svg>
  );
}

function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const colors = ["#e5537a", "#3aa88f", "#f2b544", "#7a6fd0", "#4a90c4", "#e07850"];
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % colors.length;
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white"
      style={{ width: size, height: size, background: colors[h], fontSize: size * 0.42 }}
      aria-hidden="true"
    >
      {name.slice(0, 1) || "?"}
    </span>
  );
}

function Bar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <span className="w-10 shrink-0 text-[var(--dim)]">{label}</span>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[var(--surface2)]">
        <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
      </div>
      <span className="w-8 text-right tabular-nums">{value}</span>
    </div>
  );
}

/* ---------- 房间主页 ---------- */
function RoomTab({ state, go}: { state: State; go: (t: Tab) => void}) {
const p = state.profile;
const queryClient = useQueryClient();
const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"]});
const [now, setNow] = useState(new Date());
useEffect(() => {
const t = setInterval(() => setNow(new Date()), 1000);
return () => clearInterval(t);
}, []);
const [notice, setNotice] = useState("");
const [manual, setManual] = useState("");
const [nick, setNick] = useState(p.nickname);
const [charName, setCharName] = useState(p.charName);
const [city, setCity] = useState(p.city);
useEffect(() => { setNick(p.nickname); setCharName(p.charName); setCity(p.city);}, [p.nickname, p.charName, p.city]);

const weather = parseWeather(p.weatherCacheJson);
const outfit = parseOutfit(p.outfitJson);
const decor = parseDecor(p.decorJson);
const hour = now.getHours();
const night = hour >= 19 || hour < 6;
const charDisplay = p.charName || "小暖";
const today = todayStr(now);
const todaySchedule = state.diary.filter((d) => d.date === today && d.kind === "schedule");
const todayExpense = state.ledger.filter((l) => l.date === today && l.kind === "expense").reduce((s, l) => s + l.amount, 0);
const checkedToday = state.checkins.includes(today);

const weatherMut = useMutation({
mutationFn: (c: string) => api.getWeather({ city: c}),
onSuccess: (r) => { setNotice(r.message); invalidate();},
onError: () => setNotice("天气查询失败，可手动填写"),
});
const triedWeather = useRef("");
useEffect(() => {
if (p.city &&!p.manualWeather && Date.now() - p.weatherAt > 3600_000 && triedWeather.current!== p.city) {
triedWeather.current = p.city;
weatherMut.mutate(p.city);
}
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [p.city, p.weatherAt, p.manualWeather]);

const saveProfile = useMutation({
mutationFn: () => api.saveProfile({ nickname: nick.trim(), charName: charName.trim(), city: city.trim()}),
onSuccess: () => { invalidate(); if (!city.trim()) { setNotice("资料已保存；没填城市，天气先不更新"); return; } setNotice("资料已保存"); weatherMut.mutate(city.trim()); },
onError: (e) => setNotice(e instanceof Error? e.message: "保存失败"),
});
const manualMut = useMutation({
mutationFn: (text: string) => api.setManualWeather({ text}),
onSuccess: () => { setManual(""); setNotice("手动天气已保存"); invalidate();},
onError: () => setNotice("保存失败，请重试"),
});
const checkinMut = useMutation({
mutationFn: () => api.checkin({ date: today}),
onSuccess: (r) => { setNotice(r.message); invalidate();},
onError: () => setNotice("打卡失败，请重试"),
});
const samplesMut = useMutation({
mutationFn: () => api.loadSamples({ today}),
onSuccess: () => { setNotice("示例数据已载入，带标注，可一键清空"); invalidate();},
onError: () => setNotice("载入示例失败"),
});
const clearMut = useMutation({
mutationFn: () => api.clearSamples({}),
onSuccess: () => { setNotice("示例已清空，你自己的记录不受影响"); invalidate();},
onError: () => setNotice("清空失败，请重试"),
});

const sky = night
? "linear-gradient(180deg,#2b3358 0%,#4a4470 55%,#7a5f7e 100%)"
: hour < 9
? "linear-gradient(180deg,#ffd9a8 0%,#ffe9c9 55%,#fff3dd 100%)"
: hour >= 17
? "linear-gradient(180deg,#f6a88a 0%,#f9c9a8 55%,#fde3c8 100%)"
: "linear-gradient(180deg,#a8d8f0 0%,#cdeaf8 55%,#eaf7fd 100%)";

return (
<div className="space-y-4">
{/* 房间场景 */}
<section className="overflow-hidden rounded-[28px] border border-[var(--border)] shadow-sm" aria-label="角色房间">
<div className="relative px-4 pt-4" style={{ background: sky}}>
<div className="flex items-start justify-between gap-3">
<div className={night? "text-white": "text-[#4a3527]"}>
<div className="font-display text-5xl font-black tabular-nums leading-none">
{pad(hour)}:{pad(now.getMinutes())}
<span className="text-2xl align-top">:{pad(now.getSeconds())}</span>
</div>
<div className="mt-1.5 text-sm font-medium">
{now.getFullYear()}年{now.getMonth() + 1}月{now.getDate()}日 · {WEEK[now.getDay()]}
</div>
<div className="mt-1 text-sm">
{p.manualWeather
? <>✎ {p.manualWeather}</>
: weather
? <>{p.city || weather.city} · {weather.desc} {weather.tempC}°C（体感 {weather.feelsC}°）</>
: p.city? `${p.city} · 天气查询中…`: "在下方填城市，就能看到天气"}
</div>
{weather &&!p.manualWeather && weather.days.length > 0 && (
<div className="mt-1 text-xs opacity-80">
{weather.days.map((d) => `${fmtDate(d.date)} ${d.desc} ${d.minC}~${d.maxC}°`).join("　")}
</div>
)}
</div>
<div className="text-4xl" aria-hidden="true">{night? "🌙": weather?.desc.includes("雨")? "🌧️": weather?.desc.includes("雪")? "❄️": "☀️"}</div>
</div>

{/* 气泡语 */}
<div className="relative z-10 mx-auto mt-3 max-w-sm rounded-2xl bg-white/92 px-4 py-2.5 text-center text-sm text-[#3d2c35] shadow">
{speechFor(hour, p.nickname, weather?.desc?? p.manualWeather)}
<span className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 bg-white/92" aria-hidden="true" />
</div>

{/* 房间地面与家具 */}
<div className="relative mt-1 flex items-end justify-center">
<div className="absolute bottom-3 left-1 text-3xl" aria-hidden="true">🪴</div>
<div className="absolute bottom-3 left-12 hidden text-3xl sm:block" aria-hidden="true">📚</div>
<div className="anim-bob relative z-10">
<Character outfit={outfit} size={168} />
</div>
<div className="absolute bottom-3 right-1 text-3xl" aria-hidden="true">🛋️</div>
<div className="absolute bottom-3 right-14 hidden text-2xl sm:block" aria-hidden="true">🐱</div>
</div>
<div className="h-4 rounded-t-[50%] bg-[#e8c39a]/70" aria-hidden="true" />
</div>
<div className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-[var(--surface)] px-4 py-3 text-sm">
<span className="font-display text-lg font-bold">{charDisplay}的房间</span>
<span>🪙 {p.coins}</span>
<span>💗 好感 {p.affection}</span>
<span>Lv.{Math.floor(p.exp / 60) + 1}</span>
{decor.length > 0 && <span className="text-[var(--dim)]">装饰：{decor.join("、")}</span>}
<span className="ml-auto flex gap-2">
<button type="button" onClick={() => go("wardrobe")} className="rounded-full bg-[var(--accent-soft)] px-3.5 py-1.5 font-medium text-[var(--accent)]">换装</button>
<button type="button" onClick={() => go("gacha")} className="rounded-full bg-[var(--accent)] px-3.5 py-1.5 font-medium text-[var(--on-accent)]">陪她玩</button>
</span>
</div>
</section>

{notice && <p role="status" className="rounded-xl bg-[var(--accent-soft)] px-4 py-2.5 text-sm">{notice}</p>}

{/* 今日概览 */}
<section className="grid grid-cols-3 gap-3" aria-label="今日概览">
<button type="button" onClick={() => go("diary")} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left">
<div className="text-2xl font-bold tabular-nums">{todaySchedule.filter((s) => s.done).length}/{todaySchedule.length}</div>
<div className="text-xs text-[var(--dim)]">今日日程完成</div>
</button>
<button type="button" onClick={() => go("ledger")} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left">
<div className="text-2xl font-bold tabular-nums">¥{todayExpense.toFixed(todayExpense % 1? 1: 0)}</div>
<div className="text-xs text-[var(--dim)]">今日支出</div>
</button>
<button type="button" disabled={checkedToday || checkinMut.isPending} onClick={() => checkinMut.mutate()}
className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-left disabled:opacity-70">
<div className="text-2xl font-bold">{checkedToday? "✓": "打卡"}</div>
<div className="text-xs text-[var(--dim)]">{checkedToday? "今日已打卡": "点我打卡 +10 金币"}</div>
</button>
</section>

{/* 状态 */}
<section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="角色状态">
<h2 className="font-display mb-3 text-base font-bold">{charDisplay}的状态</h2>
<div className="space-y-2">
<Bar label="饱腹" value={p.hunger} color="var(--butter)" />
<Bar label="心情" value={p.mood} color="var(--accent)" />
<Bar label="精力" value={p.energy} color="var(--mint)" />
</div>
</section>

{/* 天气手动 + 资料 */}
<section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="天气与资料">
<h2 className="font-display mb-3 text-base font-bold">天气</h2>
<div className="flex flex-wrap gap-2">
<button type="button" disabled={!p.city || weatherMut.isPending} onClick={() => weatherMut.mutate(p.city)}
className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--on-accent)] disabled:opacity-50">
{weatherMut.isPending? "查询中…": `刷新${p.city || ""}天气`}
</button>
<input {...FIELDS.setManualWeather.text} aria-label="手动天气" value={manual} onChange={(e) => setManual(e.target.value)}
placeholder="手动填，如：晴 18°"
className="min-w-40 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-sm" />
<button type="button" disabled={!manual.trim() || manualMut.isPending} onClick={() => manualMut.mutate(manual.trim())}
className="rounded-full border border-[var(--border)] px-4 py-2 text-sm disabled:opacity-50">保存手动天气</button>
{p.manualWeather && (
<button type="button" onClick={() => manualMut.mutate("")} className="rounded-full border border-[var(--border)] px-4 py-2 text-sm">改回自动</button>
)}
</div>

<h2 className="font-display mb-3 mt-6 text-base font-bold">我的资料</h2>
<div className="grid gap-3 sm:grid-cols-3">
<label className="text-sm">你的昵称
<input {...FIELDS.saveProfile.nickname} aria-label="你的昵称" value={nick} onChange={(e) => setNick(e.target.value)} placeholder="例如：小林"
className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2" />
</label>
<label className="text-sm">角色名
<input {...FIELDS.saveProfile.charName} aria-label="角色名" value={charName} onChange={(e) => setCharName(e.target.value)} placeholder="例如：小暖"
className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2" />
</label>
<label className="text-sm">所在城市
<input {...FIELDS.saveProfile.city} aria-label="所在城市" value={city} onChange={(e) => setCity(e.target.value)} placeholder="例如：上海"
className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2" />
</label>
</div>
<div className="mt-4 flex flex-wrap gap-2">
<button type="button" disabled={saveProfile.isPending} onClick={() => saveProfile.mutate()}
className="rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-medium text-[var(--on-accent)] disabled:opacity-50">保存资料</button>
<button type="button" disabled={samplesMut.isPending} onClick={() => samplesMut.mutate()}
className="rounded-full border border-[var(--border)] px-4 py-2 text-sm">载入示例数据</button>
<button type="button" disabled={clearMut.isPending} onClick={() => clearMut.mutate()}
className="rounded-full border border-[var(--border)] px-4 py-2 text-sm text-[var(--accent)]">一键清空示例</button>
</div>
<p className="mt-3 text-xs text-[var(--dim)]">示例数据都带标注，清空只删示例，不影响你自己的记录。数据只存在你自己的空间里。</p>
</section>
</div>
);
}

/* ---------- 私人 SNS ---------- */
const MOODS = ["开心", "平静", "兴奋", "疲惫", "低落"];
function PostsTab({ state}: { state: State}) {
const queryClient = useQueryClient();
const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"]});
const [content, setContent] = useState("");
const [mood, setMood] = useState("开心");
const [error, setError] = useState("");
const [commentDraft, setCommentDraft] = useState<Record<number, string>>({});
const charDisplay = state.profile.charName || "小暖";

const add = useMutation({
mutationFn: () => api.addPost({ content: content.trim(), mood}),
onSuccess: () => { setContent(""); setError(""); invalidate();},
onError: (e) => setError(e instanceof Error? e.message: "发布失败"),
});
const charPost = useMutation({
mutationFn: () => api.charPost({}),
onSuccess: invalidate,
onError: () => setError("角色暂时没想好说什么，再试一次"),
});
const like = useMutation({ mutationFn: (id: number) => api.likePost({ id}), onSuccess: invalidate, onError: () => setError("点赞失败")});
const comment = useMutation({
mutationFn: (postId: number) => api.addComment({ postId, content: (commentDraft[postId]?? "").trim()}),
onSuccess: (_r, postId) => { setCommentDraft((d) => ({...d, [postId]: ""})); invalidate();},
onError: () => setError("评论失败"),
});
const del = useMutation({ mutationFn: (id: number) => api.deletePost({ id}), onSuccess: invalidate, onError: () => setError("删除失败")});

return (
<div className="space-y-4">
<p className="rounded-xl bg-[var(--accent-soft)] px-4 py-2.5 text-sm">
这是只属于你的虚构私人 SNS：{charDisplay}和好友小满、阿澈、团团都是陪伴角色，不是真人。
</p>
<section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="发动态">
<label className="text-sm font-medium" htmlFor="post-content">发一条动态</label>
<textarea {...FIELDS.addPost.content} id="post-content" value={content} onChange={(e) => setContent(e.target.value)} rows={3}
placeholder="这一刻想记录什么？"
className="mt-2 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2" />
<div className="mt-3 flex flex-wrap items-center gap-2">
<span className="text-sm text-[var(--dim)]">心情</span>
{MOODS.map((m) => (
<button key={m} type="button" aria-pressed={mood === m} onClick={() => setMood(m)}
className={`rounded-full px-3.5 py-1.5 text-sm ${mood === m? "bg-[var(--accent)] text-[var(--on-accent)]": "border border-[var(--border)]"}`}>{m}</button>
))}
<span className="ml-auto flex gap-2">
<button type="button" disabled={charPost.isPending} onClick={() => charPost.mutate()}
className="rounded-full border border-[var(--border)] px-4 py-2 text-sm">让{charDisplay}发一条</button>
<button type="button" disabled={add.isPending}
onClick={() => { if (!content.trim()) { setError("先写点什么再发布"); return;} add.mutate();}}
className="rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-medium text-[var(--on-accent)] disabled:opacity-50">发布</button>
</span>
</div>
{error && <p role="alert" className="mt-2 text-sm text-[var(--accent)]">{error}</p>}
</section>

{state.posts.length === 0 && (
<p className="rounded-2xl border border-dashed border-[var(--border)] px-4 py-10 text-center text-sm text-[var(--dim)]">
还没有动态。发第一条，看看{charDisplay}和好友们怎么回应你。
</p>
)}
{state.posts.map((post) => (
<article key={post.id} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
<div className="flex items-center gap-3">
<Avatar name={post.author} />
<div className="min-w-0">
<div className="font-medium">{post.author}{post.isSample && <span className="ml-2 rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs text-[var(--dim)]">示例</span>}</div>
<div className="text-xs text-[var(--dim)]">{timeAgo(post.createdAt)}{post.mood? ` · 心情${post.mood}`: ""}</div>
</div>
<button type="button" aria-label={`删除动态：${post.content.slice(0, 20)}`} onClick={() => del.mutate(post.id)}
className="ml-auto rounded-full px-3 py-1.5 text-sm text-[var(--dim)]">删除</button>
</div>
<p className="mt-3 whitespace-pre-wrap leading-relaxed">{post.content}</p>
<button type="button" aria-pressed={post.liked} onClick={() => like.mutate(post.id)}
className={`mt-3 rounded-full px-4 py-1.5 text-sm ${post.liked? "bg-[var(--accent)] text-[var(--on-accent)]": "bg-[var(--accent-soft)] text-[var(--accent)]"}`}>
{post.liked? "♥": "♡"} {post.likes}
</button>
{post.comments.length > 0 && (
<ul className="mt-3 space-y-2 rounded-xl bg-[var(--bg)] px-3 py-2.5 text-sm">
{post.comments.map((c) => (
<li key={c.id} className="flex gap-2">
<Avatar name={c.author} size={24} />
<span><b>{c.author}</b>：{c.content}</span>
</li>
))}
</ul>
)}
<form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!(commentDraft[post.id] ?? "").trim()) { setError("先写评论内容再发送"); return; } comment.mutate(post.id);}}>
<input {...FIELDS.addComment.content} aria-label={`评论动态：${post.content.slice(0, 20)}`} value={commentDraft[post.id]?? ""}
onChange={(e) => setCommentDraft((d) => ({...d, [post.id]: e.target.value}))} placeholder="写评论…"
className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-sm" />
<button type="submit" className="shrink-0 rounded-full border border-[var(--border)] px-4 py-2 text-sm">评论</button>
</form>
</article>
))}
</div>
);
}

/* ---------- 日记 · 日程 · 体重 ---------- */
function DiaryTab({ state }: { state: State }) {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const [date, setDate] = useState(todayStr());
  const [diaryText, setDiaryText] = useState("");
  const [scheduleText, setScheduleText] = useState("");
  const [weightText, setWeightText] = useState("");
  const [error, setError] = useState("");

  const add = useMutation({
    mutationFn: (args: { kind: "diary" | "schedule" | "weight"; content: string; weight: number | null }) =>
      api.addDiary({ date, ...args }),
    onSuccess: () => { setDiaryText(""); setScheduleText(""); setWeightText(""); setError(""); invalidate(); },
    onError: (e) => setError(e instanceof Error ? e.message : "保存失败"),
  });
  const toggle = useMutation({ mutationFn: (id: number) => api.toggleSchedule({ id }), onSuccess: invalidate, onError: () => setError("操作失败") });
  const del = useMutation({ mutationFn: (id: number) => api.deleteDiary({ id }), onSuccess: invalidate, onError: () => setError("删除失败") });

  const dayEntries = state.diary.filter((d) => d.date === date);
  const weights = [...state.diary].filter((d) => d.kind === "weight" && d.weight != null)
    .sort((a, b) => a.date.localeCompare(b.date)).slice(-14);
  const wMin = weights.length ? Math.min(...weights.map((w) => w.weight!)) : 0;
  const wMax = weights.length ? Math.max(...weights.map((w) => w.weight!)) : 1;
  const points = weights.map((w, i) => {
    const x = weights.length === 1 ? 150 : 10 + (i * 280) / (weights.length - 1);
    const y = 70 - ((w.weight! - wMin) / Math.max(0.5, wMax - wMin)) * 55;
    return `${x},${y}`;
  }).join(" ");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm font-medium">日期
          <input type="date" aria-label="选择日期" value={date} onChange={(e) => setDate(e.target.value)}
            className="ml-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2" />
        </label>
        <button type="button" onClick={() => setDate(todayStr())} className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-sm">回到今天</button>
        {error && <p role="alert" className="text-sm text-[var(--accent)]">{error}</p>}
      </div>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="写日记">
        <h2 className="font-display text-base font-bold">📔 {fmtDate(date)}日记</h2>
        {dayEntries.filter((d) => d.kind === "diary").map((d) => (
          <div key={d.id} className="mt-3 rounded-xl bg-[var(--bg)] px-3 py-2.5">
            <p className="whitespace-pre-wrap leading-relaxed">{d.content}</p>
            <button type="button" aria-label="删除这篇日记" onClick={() => del.mutate(d.id)} className="mt-1 text-sm text-[var(--dim)]">删除</button>
          </div>
        ))}
        <textarea {...FIELDS.addDiary.content} aria-label="日记内容" value={diaryText} onChange={(e) => setDiaryText(e.target.value)} rows={3}
          placeholder="今天发生了什么？心情怎么样？"
          className="mt-3 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2" />
        <button type="button" disabled={add.isPending}
          onClick={() => { if (!diaryText.trim()) { setError("先写点日记内容"); return; } add.mutate({ kind: "diary", content: diaryText.trim(), weight: null }); }}
          className="mt-2 rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-medium text-[var(--on-accent)] disabled:opacity-50">保存日记</button>
      </section>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="日程">
        <h2 className="font-display text-base font-bold">🗓️ {fmtDate(date)}日程</h2>
        <ul className="mt-2 space-y-1">
          {dayEntries.filter((d) => d.kind === "schedule").map((d) => (
            <li key={d.id} className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-[var(--bg)]">
              <label className="flex flex-1 cursor-pointer items-center gap-2.5">
                <input type="checkbox" checked={d.done} onChange={() => toggle.mutate(d.id)} className="h-5 w-5 accent-[#e5537a]" />
                <span className={d.done ? "text-[var(--dim)] line-through" : ""}>{d.content}</span>
              </label>
              <button type="button" aria-label={`删除日程：${d.content}`} onClick={() => del.mutate(d.id)} className="rounded-full px-2.5 py-1 text-sm text-[var(--dim)]">删除</button>
            </li>
          ))}
          {dayEntries.filter((d) => d.kind === "schedule").length === 0 && <li className="py-2 text-sm text-[var(--dim)]">这天还没有安排。</li>}
        </ul>
        <form className="mt-2 flex gap-2" onSubmit={(e) => {
          e.preventDefault();
          if (!scheduleText.trim()) { setError("先写日程内容"); return; }
          add.mutate({ kind: "schedule", content: scheduleText.trim(), weight: null });
        }}>
          <input {...FIELDS.addDiary.content} aria-label="新日程" value={scheduleText} onChange={(e) => setScheduleText(e.target.value)}
            placeholder="加一条安排，如：19:00 健身"
            className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-sm" />
          <button type="submit" className="shrink-0 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--on-accent)]">添加</button>
        </form>
      </section>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="体重">
        <h2 className="font-display text-base font-bold">⚖️ 体重记录</h2>
        {weights.length > 0 ? (
          <>
            <svg viewBox="0 0 300 85" className="mt-2 w-full" role="img" aria-label={`最近 ${weights.length} 次体重走势`}>
              <polyline points={points} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" />
              {weights.map((w, i) => {
                const [x = 0, y = 0] = (points.split(" ")[i] ?? "0,0").split(",").map(Number);
                return <circle key={w.id} cx={x} cy={y} r="3.5" fill="var(--accent)" />;
              })}
            </svg>
            <div className="flex justify-between text-xs text-[var(--dim)]">
              <span>{fmtDate(weights[0]!.date)} {weights[0]!.weight} kg</span>
              <span>最新 {weights[weights.length - 1]!.weight} kg</span>
            </div>
          </>
        ) : <p className="mt-2 text-sm text-[var(--dim)]">还没有体重记录，记下第一次吧。</p>}
        <form className="mt-3 flex gap-2" onSubmit={(e) => {
          e.preventDefault();
          const w = Number(weightText);
          if (!w || w < 20 || w > 400) { setError("填一个合理的体重（kg）"); return; }
          add.mutate({ kind: "weight", content: "", weight: w });
        }}>
          <input {...FIELDS.addDiary.weight} aria-label="体重公斤" value={weightText}
            onChange={(e) => setWeightText(e.target.value)} placeholder={`${fmtDate(date)}体重 kg`}
            className="min-w-0 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-sm" />
          <button type="submit" className="shrink-0 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--on-accent)]">记录</button>
        </form>
        <ul className="mt-3 space-y-1 text-sm">
          {[...weights].reverse().slice(0, 5).map((w) => (
            <li key={w.id} className="flex items-center gap-3">
              <span className="text-[var(--dim)]">{w.date}</span><span className="tabular-nums">{w.weight} kg</span>
              {w.isSample && <span className="rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs text-[var(--dim)]">示例</span>}
              <button type="button" aria-label={`删除 ${w.date} 体重记录`} onClick={() => del.mutate(w.id)} className="ml-auto text-[var(--dim)]">删除</button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* ---------- 家计簿 ---------- */
const EXPENSE_CATS = ["餐饮", "交通", "购物", "居住", "娱乐", "医疗", "学习", "其他"];
const INCOME_CATS = ["工资", "兼职", "理财", "红包", "其他"];
function LedgerTab({ state }: { state: State }) {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"] });
  const [month, setMonth] = useState(todayStr().slice(0, 7));
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [category, setCategory] = useState("餐饮");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayStr());
  const [error, setError] = useState("");

  const add = useMutation({
    mutationFn: () => api.addLedger({ date, kind, category, amount: Number(amount), note: note.trim() }),
    onSuccess: () => { setAmount(""); setNote(""); setError(""); invalidate(); },
    onError: (e) => setError(e instanceof Error ? e.message : "记账失败"),
  });
  const del = useMutation({ mutationFn: (id: number) => api.deleteLedger({ id }), onSuccess: invalidate, onError: () => setError("删除失败") });

  const monthRows = state.ledger.filter((l) => l.date.startsWith(month));
  const income = monthRows.filter((l) => l.kind === "income").reduce((s, l) => s + l.amount, 0);
  const expense = monthRows.filter((l) => l.kind === "expense").reduce((s, l) => s + l.amount, 0);
  const byCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of monthRows) if (l.kind === "expense") map.set(l.category, (map.get(l.category) ?? 0) + l.amount);
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [monthRows]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <label className="text-sm font-medium">月份
          <input type="month" aria-label="选择月份" value={month} onChange={(e) => setMonth(e.target.value)}
            className="ml-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2" />
        </label>
      </div>
      <section className="grid grid-cols-3 gap-3" aria-label="本月汇总">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="text-xl font-bold tabular-nums text-[var(--mint)]">¥{income.toFixed(0)}</div>
          <div className="text-xs text-[var(--dim)]">本月收入</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="text-xl font-bold tabular-nums text-[var(--accent)]">¥{expense.toFixed(0)}</div>
          <div className="text-xs text-[var(--dim)]">本月支出</div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="text-xl font-bold tabular-nums">¥{(income - expense).toFixed(0)}</div>
          <div className="text-xs text-[var(--dim)]">结余</div>
        </div>
      </section>

      {byCat.length > 0 && (
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="支出分类">
          <h2 className="font-display mb-3 text-base font-bold">支出去哪了</h2>
          <div className="space-y-2">
            {byCat.map(([cat, sum]) => (
              <Bar key={cat} label={cat} value={expense ? Math.round((sum / expense) * 100) : 0} color="var(--accent)" />
            ))}
          </div>
          <p className="mt-2 text-xs text-[var(--dim)]">{byCat.map(([c, s]) => `${c} ¥${s.toFixed(0)}`).join(" · ")}</p>
        </section>
      )}

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="记一笔">
        <h2 className="font-display text-base font-bold">记一笔</h2>
        <div className="mt-3 flex gap-2" role="group" aria-label="收入或支出">
          {(["expense", "income"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={kind === k}
              onClick={() => { setKind(k); setCategory(k === "expense" ? "餐饮" : "工资"); }}
              className={`rounded-full px-5 py-2 text-sm font-medium ${kind === k ? "bg-[var(--accent)] text-[var(--on-accent)]" : "border border-[var(--border)]"}`}>
              {k === "expense" ? "支出" : "收入"}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="分类">
          {(kind === "expense" ? EXPENSE_CATS : INCOME_CATS).map((c) => (
            <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)}
              className={`rounded-full px-3.5 py-1.5 text-sm ${category === c ? "bg-[var(--accent-soft)] font-medium text-[var(--accent)]" : "border border-[var(--border)]"}`}>{c}</button>
          ))}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="text-sm">金额（元）
            <input {...FIELDS.addLedger.amount} aria-label="金额" value={amount} onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00" className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2" />
          </label>
          <label className="text-sm">日期
            <input aria-label="记账日期" type="date" value={date} onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2" />
          </label>
        </div>
        <input {...FIELDS.addLedger.note} aria-label="备注" value={note} onChange={(e) => setNote(e.target.value)}
          placeholder="备注（可选），如：和朋友吃火锅"
          className="mt-3 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm" />
        {error && <p role="alert" className="mt-2 text-sm text-[var(--accent)]">{error}</p>}
        <button type="button" disabled={add.isPending}
          onClick={() => {
            const a = Number(amount);
            if (!a || a <= 0) { setError("先填一个大于 0 的金额"); return; }
            add.mutate();
          }}
          className="mt-3 rounded-full bg-[var(--accent)] px-6 py-2 text-sm font-medium text-[var(--on-accent)] disabled:opacity-50">
          记下这笔{kind === "expense" ? "支出" : "收入"}
        </button>
      </section>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="流水">
        <h2 className="font-display mb-2 text-base font-bold">{month} 流水</h2>
        {monthRows.length === 0 && <p className="py-4 text-center text-sm text-[var(--dim)]">这个月还没有流水，记第一笔吧。</p>}
        <ul className="divide-y divide-[var(--border)]">
          {monthRows.map((l) => (
            <li key={l.id} className="flex items-center gap-3 py-2.5">
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm ${l.kind === "income" ? "bg-[var(--mint)]/15 text-[var(--mint)]" : "bg-[var(--accent-soft)] text-[var(--accent)]"}`} aria-hidden="true">
                {l.category.slice(0, 1)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate">{l.category}{l.note ? ` · ${l.note}` : ""}{l.isSample && <span className="ml-2 rounded-full bg-[var(--surface2)] px-2 py-0.5 text-xs text-[var(--dim)]">示例</span>}</div>
                <div className="text-xs text-[var(--dim)]">{l.date}</div>
              </div>
              <span className={`font-medium tabular-nums ${l.kind === "income" ? "text-[var(--mint)]" : ""}`}>
                {l.kind === "income" ? "+" : "-"}¥{l.amount.toFixed(2)}
              </span>
              <button type="button" aria-label={`删除流水：${l.category} ${l.amount}元`} onClick={() => del.mutate(l.id)} className="rounded-full px-2 py-1 text-sm text-[var(--dim)]">删除</button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* ---------- 日历 ---------- */
function CalendarTab({ state }: { state: State }) {
  const now = new Date();
  const [ym, setYm] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const [selected, setSelected] = useState(todayStr());
  const first = new Date(ym.y, ym.m, 1);
  const daysInMonth = new Date(ym.y, ym.m + 1, 0).getDate();
  const startBlank = first.getDay();
  const cells: Array<string | null> = [
    ...Array.from({ length: startBlank }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${ym.y}-${pad(ym.m + 1)}-${pad(i + 1)}`),
  ];
  const marks = (date: string) => ({
    diary: state.diary.some((d) => d.date === date && d.kind === "diary"),
    schedule: state.diary.some((d) => d.date === date && d.kind === "schedule"),
    weight: state.diary.some((d) => d.date === date && d.kind === "weight"),
    spend: state.ledger.some((l) => l.date === date && l.kind === "expense"),
    checkin: state.checkins.includes(date),
  });
  const move = (delta: number) => {
    const d = new Date(ym.y, ym.m + delta, 1);
    setYm({ y: d.getFullYear(), m: d.getMonth() });
  };
  const selDiary = state.diary.filter((d) => d.date === selected);
  const selLedger = state.ledger.filter((l) => l.date === selected);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="月历">
        <div className="mb-3 flex items-center justify-between">
          <button type="button" aria-label="上个月" onClick={() => move(-1)} className="rounded-full border border-[var(--border)] px-4 py-1.5">←</button>
          <h2 className="font-display text-lg font-bold">{ym.y}年{ym.m + 1}月</h2>
          <button type="button" aria-label="下个月" onClick={() => move(1)} className="rounded-full border border-[var(--border)] px-4 py-1.5">→</button>
        </div>
        <div className="grid grid-cols-7 text-center text-xs text-[var(--dim)]">
          {WEEK.map((w) => <div key={w} className="py-1">{w.slice(1)}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((date, i) => {
            if (!date) return <div key={`b${i}`} />;
            const mk = marks(date);
            const isToday = date === todayStr();
            const isSel = date === selected;
            return (
              <button key={date} type="button" aria-label={`${fmtDate(date)}${isToday ? "（今天）" : ""}`} aria-pressed={isSel}
                onClick={() => setSelected(date)}
                className={`flex min-h-14 flex-col items-center rounded-xl px-0.5 py-1.5 ${isSel ? "bg-[var(--accent)] text-[var(--on-accent)]" : isToday ? "bg-[var(--accent-soft)]" : "hover:bg-[var(--bg)]"}`}>
                <span className="text-sm font-medium tabular-nums">{Number(date.slice(8))}</span>
                <span className="mt-0.5 flex gap-0.5 text-[9px] leading-none" aria-hidden="true">
                  {mk.diary && <span>📔</span>}
                  {mk.schedule && <span>🗓️</span>}
                  {mk.weight && <span>⚖️</span>}
                  {mk.spend && <span>💸</span>}
                  {mk.checkin && <span>✓</span>}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-[var(--dim)]">📔日记 🗓️日程 ⚖️体重 💸支出 ✓打卡，点任意一天看详情。</p>
      </section>

      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="当天详情">
        <h2 className="font-display mb-2 text-base font-bold">{selected} {WEEK[new Date(`${selected}T00:00:00`).getDay()]}</h2>
        {selDiary.length === 0 && selLedger.length === 0 && !state.checkins.includes(selected) && (
          <p className="py-3 text-sm text-[var(--dim)]">这天还没有记录。去日记或家计簿页记一笔吧。</p>
        )}
        <ul className="space-y-2 text-sm">
          {state.checkins.includes(selected) && <li>✓ 已打卡</li>}
          {selDiary.map((d) => (
            <li key={d.id}>
              {d.kind === "diary" && <>📔 {d.content}</>}
              {d.kind === "schedule" && <>🗓️ {d.done ? "✓ " : ""}{d.content}</>}
              {d.kind === "weight" && <>⚖️ 体重 {d.weight} kg</>}
            </li>
          ))}
          {selLedger.map((l) => (
            <li key={l.id}>{l.kind === "income" ? "💰" : "💸"} {l.category}{l.note ? ` · ${l.note}` : ""} {l.kind === "income" ? "+" : "-"}¥{l.amount.toFixed(2)}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/* ---------- 衣柜换装 ---------- */
const HAIR_COLORS = ["#6b4a3a", "#3a3a4a", "#b5533c", "#d9a441", "#e58bb1", "#7a6fd0", "#3aa88f", "#c9c9d4"];
const CLOTH_COLORS = ["#f6b8c9", "#e5537a", "#f2b544", "#bfe8d8", "#3aa88f", "#a8c8f0", "#7a6fd0", "#f0e0cc", "#3d2c35", "#ffffff"];
const HAIR_STYLES: Array<[string, string]> = [["long", "长发"], ["short", "短发"], ["twin", "双马尾"], ["ponytail", "高马尾"]];
const BOTTOM_STYLES: Array<[string, string]> = [["skirt", "裙子"], ["pants", "裤子"]];
const HATS: Array<[string, string]> = [["none", "无"], ["bow", "蝴蝶结"], ["cat", "猫耳"], ["cap", "棒球帽"], ["straw", "草帽"]];
const ACCESSORIES: Array<[string, string]> = [["none", "无"], ["glasses", "眼镜"], ["bag", "小包"], ["scarf", "围巾"], ["flower", "花朵"]];

function Swatches({ label, colors, value, onPick}: { label: string; colors: string[]; value: string; onPick: (c: string) => void}) {
return (
<div>
<div className="mb-1.5 text-sm font-medium">{label}</div>
<div className="flex flex-wrap gap-2">
{colors.map((c) => (
<button key={c} type="button" aria-label={`${label} ${c}`} aria-pressed={value === c} onClick={() => onPick(c)}
className={`h-9 w-9 rounded-full border ${value === c? "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface)]": "border-[var(--border)]"}`}
style={{ background: c}} />
))}
</div>
</div>
);
}
function ChoiceRow({ label, options, value, onPick}: { label: string; options: Array<[string, string]>; value: string; onPick: (v: string) => void}) {
return (
<div>
<div className="mb-1.5 text-sm font-medium">{label}</div>
<div className="flex flex-wrap gap-2">
{options.map(([v, name]) => (
<button key={v} type="button" aria-pressed={value === v} onClick={() => onPick(v)}
className={`rounded-full px-3.5 py-1.5 text-sm ${value === v? "bg-[var(--accent)] text-[var(--on-accent)]": "border border-[var(--border)]"}`}>{name}</button>
))}
</div>
</div>
);
}

function WardrobeTab({ state}: { state: State}) {
const queryClient = useQueryClient();
const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"]});
const [draft, setDraft] = useState<Outfit>(() => parseOutfit(state.profile.outfitJson));
const [name, setName] = useState("");
const [notice, setNotice] = useState("");
const set = (patch: Partial<Outfit>) => setDraft((d) => ({...d,...patch}));

const wear = useMutation({
mutationFn: (outfit: Outfit) => api.setOutfit({ outfit}),
onSuccess: () => { setNotice("已穿上，回到房间就能看到新造型"); invalidate();},
onError: () => setNotice("换装失败，请重试"),
});
const save = useMutation({
mutationFn: () => api.saveOutfit({ name: name.trim(), outfit: draft}),
onSuccess: () => { setName(""); setNotice("造型已收藏进衣柜"); invalidate();},
onError: (e) => setNotice(e instanceof Error? e.message: "收藏失败"),
});
const del = useMutation({ mutationFn: (id: number) => api.deleteOutfit({ id}), onSuccess: invalidate, onError: () => setNotice("删除失败")});
const random = () => {
const pickC = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)]!;
const pickO = (arr: Array<[string, string]>) => arr[Math.floor(Math.random() * arr.length)]![0];
setDraft({
hair: pickC(HAIR_COLORS), hairStyle: pickO(HAIR_STYLES),
top: pickC(CLOTH_COLORS), bottom: pickC(CLOTH_COLORS),
bottomStyle: pickO(BOTTOM_STYLES), hat: pickO(HATS), accessory: pickO(ACCESSORIES),
});
};

return (
<div className="space-y-4">
<section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="试衣间">
<div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
<div className="shrink-0 rounded-3xl bg-[var(--accent-soft)] px-8 py-4">
<Character outfit={draft} size={150} />
</div>
<div className="w-full space-y-4">
<ChoiceRow label="发型" options={HAIR_STYLES} value={draft.hairStyle} onPick={(v) => set({ hairStyle: v})} />
<Swatches label="发色" colors={HAIR_COLORS} value={draft.hair} onPick={(c) => set({ hair: c})} />
<Swatches label="上衣" colors={CLOTH_COLORS} value={draft.top} onPick={(c) => set({ top: c})} />
<ChoiceRow label="下装款式" options={BOTTOM_STYLES} value={draft.bottomStyle} onPick={(v) => set({ bottomStyle: v})} />
<Swatches label="下装颜色" colors={CLOTH_COLORS} value={draft.bottom} onPick={(c) => set({ bottom: c})} />
<ChoiceRow label="帽子 / 发饰" options={HATS} value={draft.hat} onPick={(v) => set({ hat: v})} />
<ChoiceRow label="配饰" options={ACCESSORIES} value={draft.accessory} onPick={(v) => set({ accessory: v})} />
</div>
</div>
<div className="mt-4 flex flex-wrap gap-2">
<button type="button" disabled={wear.isPending} onClick={() => wear.mutate(draft)}
className="rounded-full bg-[var(--accent)] px-6 py-2 text-sm font-medium text-[var(--on-accent)] disabled:opacity-50">穿上这套</button>
<button type="button" onClick={random} className="rounded-full border border-[var(--border)] px-4 py-2 text-sm">🎲 随机搭配</button>
<input {...FIELDS.saveOutfit.name} aria-label="造型名" value={name} onChange={(e) => setName(e.target.value)}
placeholder="给这套起个名，如：粉裙日常"
className="min-w-44 flex-1 rounded-full border border-[var(--border)] bg-[var(--bg)] px-4 py-2 text-sm" />
<button type="button" disabled={save.isPending}
onClick={() => { if (!name.trim()) { setNotice("先给造型起个名字再收藏"); return;} save.mutate();}}
className="rounded-full border border-[var(--border)] px-4 py-2 text-sm">收藏造型</button>
</div>
{notice && <p role="status" className="mt-3 text-sm text-[var(--accent)]">{notice}</p>}
</section>

<section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="衣柜收藏">
<h2 className="font-display mb-3 text-base font-bold">衣柜 · 造型收藏（{state.outfits.length}）</h2>
{state.outfits.length === 0 && <p className="py-4 text-center text-sm text-[var(--dim)]">衣柜还空着，搭配一套收藏起来吧。</p>}
<div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
{state.outfits.map((o) => {
const outfit = parseOutfit(o.outfitJson);
return (
<div key={o.id} className="rounded-2xl bg-[var(--bg)] p-3 text-center">
<div className="flex justify-center"><Character outfit={outfit} size={84} /></div>
<div className="mt-1 truncate text-sm font-medium">{o.name}</div>
<div className="mt-2 flex justify-center gap-2">
<button type="button" aria-label={`穿上造型 ${o.name}`}
onClick={() => { setDraft(outfit); wear.mutate(outfit);}}
className="rounded-full bg-[var(--accent)] px-3.5 py-1 text-sm text-[var(--on-accent)]">穿上</button>
<button type="button" aria-label={`删除造型 ${o.name}`} onClick={() => del.mutate(o.id)}
className="rounded-full border border-[var(--border)] px-3 py-1 text-sm text-[var(--dim)]">删除</button>
</div>
</div>
);
})}
</div>
</section>
</div>
);
}

/* ---------- 扭蛋 · 打卡 · 养成 ---------- */
function GachaTab({ state}: { state: State}) {
const queryClient = useQueryClient();
const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"]});
const p = state.profile;
const today = todayStr();
const [spinning, setSpinning] = useState(false);
const [result, setResult] = useState<{ prize: string; rarity: string} | null>(null);
const [notice, setNotice] = useState("");
const charDisplay = p.charName || "小暖";
const freeToday = p.lastGachaDate!== today;
const checkedToday = state.checkins.includes(today);

const streak = useMemo(() => {
const set = new Set(state.checkins);
let n = 0;
const d = new Date();
if (!set.has(todayStr(d))) d.setDate(d.getDate() - 1);
while (set.has(todayStr(d))) { n++; d.setDate(d.getDate() - 1);}
return n;
}, [state.checkins]);

const draw = useMutation({
mutationFn: () => api.gachaDraw({ date: today}),
onSuccess: (r) => {
setSpinning(false);
if (r.ok) { setResult({ prize: r.prize, rarity: r.rarity}); setNotice(r.message);}
else { setResult(null); setNotice(r.message);}
invalidate();
},
onError: () => { setSpinning(false); setNotice("扭蛋机卡住了，再试一次");},
});
const checkin = useMutation({
mutationFn: () => api.checkin({ date: today}),
onSuccess: (r) => { setNotice(r.message); invalidate();},
onError: () => setNotice("打卡失败"),
});
const care = useMutation({
mutationFn: (action: "feed" | "play" | "rest" | "chat") => api.care({ action}),
onSuccess: (r) => { setNotice(r.message); invalidate();},
onError: () => setNotice("操作失败，请重试"),
});

const level = Math.floor(p.exp / 60) + 1;
const expInLevel = p.exp % 60;

return (
<div className="space-y-4">
<section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="养成">
<div className="flex items-center gap-4">
<div className="shrink-0 rounded-3xl bg-[var(--accent-soft)] px-4 py-2">
<Character outfit={parseOutfit(p.outfitJson)} size={84} />
</div>
<div className="min-w-0 flex-1">
<div className="font-display text-lg font-bold">{charDisplay} <span className="text-sm text-[var(--accent)]">Lv.{level}</span></div>
<div className="mt-1 text-sm text-[var(--dim)]">💗 好感 {p.affection} · 🪙 金币 {p.coins} · 🔥 连续打卡 {streak} 天</div>
<div className="mt-2">
<Bar label="经验" value={Math.round((expInLevel / 60) * 100)} color="var(--mint)" />
</div>
</div>
</div>
<div className="mt-4 space-y-2">
<Bar label="饱腹" value={p.hunger} color="var(--butter)" />
<Bar label="心情" value={p.mood} color="var(--accent)" />
<Bar label="精力" value={p.energy} color="var(--mint)" />
</div>
<div className="mt-4 grid grid-cols-4 gap-2">
{([["feed", "🍰 喂食", "5金币"], ["play", "🎮 玩耍", "耗精力"], ["rest", "🛏️ 休息", "回精力"], ["chat", "💬 聊天", "升心情"]] as const).map(([action, label, sub]) => (
<button key={action} type="button" disabled={care.isPending} onClick={() => care.mutate(action)}
className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] px-1 py-2.5 text-sm font-medium disabled:opacity-50">
{label}<span className="block text-xs font-normal text-[var(--dim)]">{sub}</span>
</button>
))}
</div>
<button type="button" disabled={checkedToday || checkin.isPending} onClick={() => checkin.mutate()}
className="mt-3 w-full rounded-full bg-[var(--mint)] py-2.5 font-medium text-white disabled:opacity-60">
{checkedToday? `✓ 今日已打卡 · 连续 ${streak} 天`: "今日打卡（金币 +10）"}
</button>
</section>

<section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-center" aria-label="扭蛋机">
<h2 className="font-display text-base font-bold">扭蛋机</h2>
<p className="mt-1 text-sm text-[var(--dim)]">{freeToday? "今日首抽免费": "每次 10 金币"} · 奖品有金币、好感与房间装饰</p>
<svg viewBox="0 0 200 230" className="mx-auto mt-2 w-44" role="img" aria-label="扭蛋机">
<circle cx="100" cy="78" r="62" fill="#fdeef2" stroke="#e5537a" strokeWidth="4" />
{[[70, 60, "#f6b8c9"], [105, 48, "#a8c8f0"], [130, 78, "#bfe8d8"], [82, 95, "#f2d492"], [118, 105, "#d9c8f0"], [58, 88, "#f9c9a8"]].map(([cx, cy, fill], i) => (
<g key={i} className={spinning? "anim-shake": ""} style={{ transformOrigin: `${cx}px ${cy}px`}}>
<circle cx={cx as number} cy={cy as number} r="17" fill={fill as string} />
<path d={`M${(cx as number) - 17} ${cy} Q${cx} ${(cy as number) + 8} ${(cx as number) + 17} ${cy}`} stroke="#ffffff" strokeWidth="3" fill="none" />
</g>
))}
<rect x="58" y="138" width="84" height="78" rx="14" fill="#e5537a" />
<circle cx="100" cy="162" r="15" fill="#ffffff" />
<rect x="96" y="150" width="8" height="24" rx="4" fill="#c73e63" className={spinning? "anim-shake": ""} style={{ transformOrigin: "100px 162px"}} />
<rect x="76" y="186" width="48" height="22" rx="8" fill="#3d2c35" />
</svg>
{result && (
<div className="anim-pop mx-auto mt-1 max-w-sm rounded-2xl bg-[var(--accent-soft)] px-4 py-3" role="status">
<div className="text-xs font-medium text-[var(--accent)]">{result.rarity}奖品</div>
<div className="font-display text-lg font-bold">{result.prize}</div>
</div>
)}
<button type="button" disabled={spinning || draw.isPending}
onClick={() => { setSpinning(true); setResult(null); setTimeout(() => draw.mutate(), 650);}}
className="mt-3 rounded-full bg-[var(--accent)] px-8 py-2.5 font-medium text-[var(--on-accent)] disabled:opacity-50">
{spinning? "扭蛋中…": freeToday? "免费扭一次": "扭一次（10 金币）"}
</button>
{notice && <p role="status" className="mt-3 text-sm text-[var(--dim)]">{notice}</p>}
</section>

<section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4" aria-label="扭蛋记录">
<h2 className="font-display mb-2 text-base font-bold">扭蛋收藏记录</h2>
{state.gacha.length === 0 && <p className="py-3 text-center text-sm text-[var(--dim)]">还没扭过蛋，试试手气吧。</p>}
<ul className="space-y-1.5 text-sm">
{state.gacha.slice(0, 20).map((g) => (
<li key={g.id} className="flex items-center gap-2">
<span className={`rounded-full px-2 py-0.5 text-xs ${g.rarity === "传说"? "bg-[var(--butter)] text-[#5a3d00]": g.rarity === "稀有"? "bg-[var(--accent-soft)] text-[var(--accent)]": "bg-[var(--surface2)] text-[var(--dim)]"}`}>{g.rarity}</span>
<span className="flex-1">{g.prize}</span>
<span className="text-xs text-[var(--dim)]">{g.date}</span>
</li>
))}
</ul>
{parseDecor(p.decorJson).length > 0 && (
<p className="mt-3 text-sm text-[var(--dim)]">已解锁房间装饰：{parseDecor(p.decorJson).join("、")}（显示在房间页）</p>
)}
</section>
</div>
);
}

/* ---------- 主框架 ---------- */
type Tab = "room" | "posts" | "diary" | "ledger" | "calendar" | "wardrobe" | "gacha";
const TABS: Array<{ id: Tab; label: string; icon: string}> = [
{ id: "room", label: "房间", icon: "🏠"},
{ id: "posts", label: "动态", icon: "💬"},
{ id: "diary", label: "日记", icon: "📔"},
{ id: "ledger", label: "家计簿", icon: "🧾"},
{ id: "calendar", label: "日历", icon: "🗓️"},
{ id: "wardrobe", label: "衣柜", icon: "👗"},
{ id: "gacha", label: "扭蛋", icon: "🥚"},
];

function Onboarding({ onDone}: { onDone: () => void}) {
const queryClient = useQueryClient();
const [nickname, setNickname] = useState("");
const [charName, setCharName] = useState("");
const [city, setCity] = useState("");
const [error, setError] = useState("");
const invalidate = () => queryClient.invalidateQueries({ queryKey: ["state"]});

const save = useMutation({
mutationFn: async (withSamples: boolean) => {
await api.saveProfile({ nickname: nickname.trim(), charName: charName.trim(), city: city.trim()});
if (withSamples) await api.loadSamples({ today: todayStr()});
if (!city.trim()) { setError("没填城市，先跳过天气，之后可在房间页补"); } else { await api.getWeather({ city: city.trim() }); }
},
onSuccess: () => { invalidate(); onDone();},
onError: (e) => setError(e instanceof Error? e.message: "保存失败，请重试"),
});
const skip = useMutation({
mutationFn: () => api.skipOnboarding({}),
onSuccess: () => { invalidate(); onDone();},
onError: () => setError("操作失败，请重试"),
});

return (
<div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 px-3 pt-3 pb-safe sm:items-center sm:pb-3" role="dialog" aria-modal="true" aria-label="欢迎来到全能角色房间">
<div className="max-h-[calc(100dvh-6.5rem)] w-full max-w-md overflow-y-auto rounded-[28px] bg-[var(--surface)] p-5 sm:max-h-[92vh] sm:p-6 text-[var(--text)] shadow-xl">
<div className="flex justify-center"><Character outfit={DEFAULT_OUTFIT} size={80} /></div>
<p className="mt-2 text-center text-sm text-[var(--dim)]">欢迎来到</p>
<h2 className="font-display text-center text-2xl font-black">全能角色房间</h2>
<p className="mt-2 text-center text-sm leading-relaxed text-[var(--dim)]">
一个陪伴角色的房间，加上你的生活主页：私人动态、日记日程体重、家计簿、日历、衣柜换装、扭蛋打卡。先花半分钟填你的信息，之后随时能在房间页改。
</p>
<div className="mt-4 space-y-3">
<label className="block text-sm font-medium">你的昵称
<input {...FIELDS.saveProfile.nickname} aria-label="你的昵称" value={nickname} onChange={(e) => setNickname(e.target.value)}
placeholder="例如：小林" className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 font-normal" />
</label>
<label className="block text-sm font-medium">陪伴角色名
<input {...FIELDS.saveProfile.charName} aria-label="陪伴角色名" value={charName} onChange={(e) => setCharName(e.target.value)}
placeholder="例如：小暖" className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 font-normal" />
</label>
<label className="block text-sm font-medium">所在城市（看天气用）
<input {...FIELDS.saveProfile.city} aria-label="所在城市" value={city} onChange={(e) => setCity(e.target.value)}
placeholder="例如：上海" className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2.5 font-normal" />
</label>
</div>
{error && <p role="alert" className="mt-3 text-sm text-[var(--accent)]">{error}</p>}
<div className="mt-5 flex flex-wrap gap-2">
<button type="button" disabled={save.isPending} onClick={() => save.mutate(false)}
className="rounded-full bg-[var(--accent)] px-6 py-2.5 font-medium text-[var(--on-accent)] disabled:opacity-50">保存并开始</button>
<button type="button" disabled={save.isPending} onClick={() => save.mutate(true)}
className="rounded-full border border-[var(--border)] px-4 py-2.5">载入示例数据看看</button>
<button type="button" disabled={skip.isPending} onClick={() => skip.mutate()}
className="rounded-full px-4 py-2.5 text-[var(--dim)]">先逛逛，跳过</button>
</div>
<p className="mt-3 text-xs leading-relaxed text-[var(--dim)]">
示例数据都带标注，看懂用法后可在房间页一键清空，不影响你自己的记录。你的数据只存在你自己的空间里。
</p>
</div>
</div>
);
}

export function App() {
const [tab, setTab] = useState<Tab>("room");
const [showOnboarding, setShowOnboarding] = useState(false);
const stateQuery = useQuery({ queryKey: ["state"], queryFn: () => api.getState({})});
const state = stateQuery.data;

useEffect(() => {
if (state &&!state.profile.onboarded) setShowOnboarding(true);
}, [state]);

return (
<div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
<SafeAreaTopScrim backgroundColor="var(--bg)" />
<div className="mx-auto flex w-full max-w-6xl">
{/* 桌面侧栏 */}
<nav className="sticky top-0 hidden h-screen w-52 shrink-0 flex-col gap-1 px-4 pt-safe pb-6 md:flex" aria-label="主导航">
<div className="font-display px-2 pb-4 pt-6 text-xl font-black leading-snug">全能<br />角色房间</div>
{TABS.map((t) => (
<button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => setTab(t.id)}
className={`rounded-2xl px-4 py-2.5 text-left font-medium ${tab === t.id? "bg-[var(--accent)] text-[var(--on-accent)]": "hover:bg-[var(--surface2)]"}`}>
<span aria-hidden="true">{t.icon}</span> {t.label}
</button>
))}
<p className="mt-auto px-2 text-xs leading-relaxed text-[var(--dim)]">角色陪伴 + 生活主页，数据只存你自己的空间。</p>
</nav>

<main className="min-w-0 flex-1 px-4 pb-28 pt-4 md:pb-10 md:pt-6">
{stateQuery.isPending && <p className="py-16 text-center text-[var(--dim)]">正在打开房间…</p>}
{stateQuery.error && (
<div className="py-16 text-center">
<p className="text-[var(--accent)]">房间没打开：{stateQuery.error instanceof Error? stateQuery.error.message: "未知错误"}</p>
<button type="button" onClick={() => stateQuery.refetch()} className="mt-4 rounded-full bg-[var(--accent)] px-6 py-2 text-[var(--on-accent)]">重试</button>
</div>
)}
{state && (
<>
{tab === "room" && <RoomTab state={state} go={setTab} />}
{tab === "posts" && <PostsTab state={state} />}
{tab === "diary" && <DiaryTab state={state} />}
{tab === "ledger" && <LedgerTab state={state} />}
{tab === "calendar" && <CalendarTab state={state} />}
{tab === "wardrobe" && <WardrobeTab state={state} />}
{tab === "gacha" && <GachaTab state={state} />}
</>
)}
</main>
</div>

{/* 手机底部导航 */}
<nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--border)] bg-[var(--surface)]/95 pb-safe backdrop-blur md:hidden" aria-label="主导航">
<div className="grid grid-cols-7">
{TABS.map((t) => (
<button key={t.id} type="button" aria-pressed={tab === t.id} aria-label={t.label} onClick={() => setTab(t.id)}
className={`flex min-h-14 flex-col items-center justify-center gap-0.5 py-1.5 text-[11px] ${tab === t.id? "font-bold text-[var(--accent)]": "text-[var(--dim)]"}`}>
<span className="text-lg leading-none" aria-hidden="true">{t.icon}</span>
{t.label}
</button>
))}
</div>
</nav>

{showOnboarding && state &&!state.profile.onboarded && (
<Onboarding onDone={() => setShowOnboarding(false)} />
)}
</div>
);
}
