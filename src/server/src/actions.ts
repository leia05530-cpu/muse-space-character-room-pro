import { defineAction, z, type ActionsModule, type Ctx } from "@hatch/space-sdk";
import { asc, desc, eq } from "drizzle-orm";
import * as schema from "./schema";

const ok = z.object({ ok: z.literal(true)});
type Ok = z.infer<typeof ok>;
const done = (): Ok => ({ ok: true});

const outfitSchema = z.object({
hair: z.string().max(20),
hairStyle: z.string().max(20),
top: z.string().max(20),
bottom: z.string().max(20),
bottomStyle: z.string().max(20),
hat: z.string().max(20),
accessory: z.string().max(20),
});

async function ensureProfile(ctx: Ctx) {
const db = ctx.db<typeof schema>();
const rows = await db.select().from(schema.profile).where(eq(schema.profile.id, 1));
if (rows[0]) return rows[0];
const [row] = await db.insert(schema.profile).values({ id: 1, updatedAt: Date.now()}).returning();
if (!row) throw new Error("初始化失败，请重试");
return row;
}

async function patchProfile(ctx: Ctx, patch: Partial<typeof schema.profile.$inferInsert>) {
const db = ctx.db<typeof schema>();
await ensureProfile(ctx);
await db.update(schema.profile).set({...patch, updatedAt: Date.now()}).where(eq(schema.profile.id, 1));
ctx.invalidateQueries();
}

const FRIENDS = ["小满", "阿澈", "团团"];
const REACTIONS: Record<string, string[]> = {
开心: ["看到你开心我也开心！", "今天状态不错嘛，继续保持", "这条值得点赞收藏"],
平静: ["慢慢来，日子就是这样一点点过好的", "安静的日常最治愈了", "嗯，我在听"],
疲惫: ["辛苦啦，早点休息", "给你递一杯热茶", "今天已经很努力了"],
兴奋: ["哇！快展开讲讲", "这也太棒了吧", "隔着屏幕都感受到你的兴奋了"],
低落: ["抱抱你，明天会好一点的", "不开心也可以发出来，我们都在", "先吃点好吃的，再慢慢说"],
default: ["记下了，今天的你也很好", "路过点个赞", "这就是生活呀"],
};

function pick<T>(arr: readonly T[]): T {
return arr[Math.floor(Math.random() * arr.length)]?? arr[0]!;
}

const weatherCodeZh: Record<string, string> = {
"113": "晴", "116": "多云", "119": "阴", "122": "阴天", "143": "薄雾", "176": "零星小雨",
"179": "零星小雪", "182": "雨夹雪", "185": "冻毛毛雨", "200": "雷阵雨", "227": "吹雪",
"230": "暴风雪", "248": "雾", "260": "冻雾", "263": "毛毛雨", "266": "小毛毛雨",
"281": "冻毛毛雨", "284": "大冻毛毛雨", "293": "小雨", "296": "小雨", "299": "中雨",
"302": "中雨", "305": "大雨", "308": "大雨", "311": "冻雨", "314": "大冻雨",
"317": "雨夹雪", "320": "小雪", "323": "小雪", "326": "小雪", "329": "中雪",
"332": "中雪", "335": "大雪", "338": "大雪", "350": "冰粒", "353": "阵雨",
"356": "大阵雨", "359": "暴雨", "362": "雨夹雪阵雨", "365": "雨夹雪阵雨",
"368": "阵雪", "371": "大阵雪", "374": "冰粒阵雨", "377": "冰粒阵雨",
"386": "雷阵雨", "389": "暴雨雷电", "392": "雷阵雪", "395": "大雪雷电",
};

export const Actions = {
getState: defineAction({
description: "读取角色房间全部数据：资料、动态、日记日程体重、家计簿、造型、扭蛋与打卡记录。",
request: z.object({}),
response: z.object({
profile: z.object({
nickname: z.string(), charName: z.string(), city: z.string(), onboarded: z.boolean(),
outfitJson: z.string(), manualWeather: z.string(), weatherCacheJson: z.string(), weatherAt: z.number(),
coins: z.number(), affection: z.number(), exp: z.number(),
hunger: z.number(), mood: z.number(), energy: z.number(),
decorJson: z.string(), lastGachaDate: z.string(),
}),
posts: z.array(z.object({
id: z.number(), author: z.string(), content: z.string(), mood: z.string(),
likes: z.number(), liked: z.boolean(), isSample: z.boolean(), createdAt: z.number(),
comments: z.array(z.object({ id: z.number(), author: z.string(), content: z.string()})),
})),
diary: z.array(z.object({
id: z.number(), date: z.string(), kind: z.string(), content: z.string(),
weight: z.number().nullable(), done: z.boolean(), isSample: z.boolean(),
})),
ledger: z.array(z.object({
id: z.number(), date: z.string(), kind: z.string(), category: z.string(),
amount: z.number(), note: z.string(), isSample: z.boolean(),
})),
outfits: z.array(z.object({ id: z.number(), name: z.string(), outfitJson: z.string(), isSample: z.boolean()})),
gacha: z.array(z.object({ id: z.number(), date: z.string(), prize: z.string(), rarity: z.string(), isSample: z.boolean()})),
checkins: z.array(z.string()),
}),
async handler(ctx) {
const db = ctx.db<typeof schema>();
const p = await ensureProfile(ctx);
const [postRows, commentRows, diaryRows, ledgerRows, outfitRows, gachaRows, checkinRows] = await Promise.all([
db.select().from(schema.posts).orderBy(desc(schema.posts.id)).limit(200),
db.select().from(schema.comments).orderBy(asc(schema.comments.id)).limit(1000),
db.select().from(schema.diaryEntries).orderBy(desc(schema.diaryEntries.date), desc(schema.diaryEntries.id)).limit(1000),
db.select().from(schema.ledger).orderBy(desc(schema.ledger.date), desc(schema.ledger.id)).limit(1000),
db.select().from(schema.outfits).orderBy(desc(schema.outfits.id)).limit(100),
db.select().from(schema.gachaLog).orderBy(desc(schema.gachaLog.id)).limit(100),
db.select().from(schema.checkins).orderBy(desc(schema.checkins.date)).limit(400),
]);
return {
profile: {
nickname: p.nickname, charName: p.charName, city: p.city, onboarded: p.onboarded === 1,
outfitJson: p.outfitJson, manualWeather: p.manualWeather,
weatherCacheJson: p.weatherCacheJson, weatherAt: p.weatherAt,
coins: p.coins, affection: p.affection, exp: p.exp,
hunger: p.hunger, mood: p.mood, energy: p.energy,
decorJson: p.decorJson, lastGachaDate: p.lastGachaDate,
},
posts: postRows.map((r) => ({
id: r.id, author: r.author, content: r.content, mood: r.mood,
likes: r.likes, liked: r.liked === 1, isSample: r.isSample === 1, createdAt: r.createdAt,
comments: commentRows.filter((c) => c.postId === r.id).map((c) => ({ id: c.id, author: c.author, content: c.content})),
})),
diary: diaryRows.map((r) => ({
id: r.id, date: r.date, kind: r.kind, content: r.content,
weight: r.weight, done: r.done === 1, isSample: r.isSample === 1,
})),
ledger: ledgerRows.map((r) => ({
id: r.id, date: r.date, kind: r.kind, category: r.category,
amount: r.amount, note: r.note, isSample: r.isSample === 1,
})),
outfits: outfitRows.map((r) => ({ id: r.id, name: r.name, outfitJson: r.outfitJson, isSample: r.isSample === 1})),
gacha: gachaRows.map((r) => ({ id: r.id, date: r.date, prize: r.prize, rarity: r.rarity, isSample: r.isSample === 1})),
checkins: checkinRows.map((r) => r.date),
};
},
}),

saveProfile: defineAction({
description: "保存昵称、角色名与城市（首次引导或之后修改）。",
request: z.object({
nickname: z.string().trim().max(30),
charName: z.string().trim().max(30),
city: z.string().trim().max(40),
}),
response: ok,
async handler(ctx, args): Promise<Ok> {
await patchProfile(ctx, { nickname: args.nickname, charName: args.charName, city: args.city, onboarded: 1});
return done();
},
}),

skipOnboarding: defineAction({
description: "跳过首次引导，之后可在房间页补填资料。",
request: z.object({}),
response: ok,
async handler(ctx): Promise<Ok> {
await patchProfile(ctx, { onboarded: 1});
return done();
},
}),

getWeather: defineAction({
description: "按城市从公开接口查询当前天气与三日预报并缓存，失败时返回错误说明。",
request: z.object({ city: z.string().trim().min(1).max(40)}),
response: z.object({ ok: z.boolean(), message: z.string()}),
async handler(ctx, args) {
try {
const res = await fetch(`https://wttr.in/${encodeURIComponent(args.city)}?format=j1`, {
headers: { "User-Agent": "curl/8.0"},
});
if (!res.ok) throw new Error(`天气接口返回 ${res.status}`);
const data = (await res.json()) as {
current_condition?: Array<Record<string, string>>;
weather?: Array<{ date: string; maxtempC: string; mintempC: string; hourly?: Array<Record<string, string>>}>;
nearest_area?: Array<{ areaName?: Array<{ value: string}>; region?: Array<{ value: string}>}>;
};
const cur = data.current_condition?.[0];
if (!cur) throw new Error("没有查到这个城市的天气");
const cache = {
city: args.city,
area: data.nearest_area?.[0]?.areaName?.[0]?.value?? "",
tempC: Number(cur.temp_C?? 0),
feelsC: Number(cur.FeelsLikeC?? 0),
humidity: Number(cur.humidity?? 0),
windKmph: Number(cur.windspeedKmph?? 0),
desc: weatherCodeZh[cur.weatherCode?? ""]?? "多云",
code: cur.weatherCode?? "",
days: (data.weather?? []).slice(0, 3).map((d) => ({
date: d.date, maxC: Number(d.maxtempC), minC: Number(d.mintempC),
desc: weatherCodeZh[d.hourly?.[4]?.weatherCode?? ""]?? "",
})),
};
await patchProfile(ctx, { weatherCacheJson: JSON.stringify(cache), weatherAt: Date.now(), manualWeather: ""});
return { ok: true, message: `已更新${args.city}天气`};
} catch (e) {
return { ok: false, message: e instanceof Error? e.message: "天气查询失败，可手动填写"};
}
},
}),

setManualWeather: defineAction({
description: "手动填写天气文字，覆盖自动查询结果。",
request: z.object({ text: z.string().trim().max(60)}),
response: ok,
async handler(ctx, args): Promise<Ok> {
await patchProfile(ctx, { manualWeather: args.text});
return done();
},
}),

addPost: defineAction({
description: "发布一条私人动态，虚构好友会按心情点赞评论。",
request: z.object({ content: z.string().trim().min(1).max(500), mood: z.string().max(10)}),
response: ok,
async handler(ctx, args): Promise<Ok> {
const db = ctx.db<typeof schema>();
const p = await ensureProfile(ctx);
const me = p.nickname || "我";
const [post] = await db.insert(schema.posts).values({
author: me, content: args.content, mood: args.mood,
likes: 1 + Math.floor(Math.random() * 3), createdAt: Date.now(),
}).returning();
if (!post) throw new Error("发布失败，请重试");
const pool = REACTIONS[args.mood]?? REACTIONS.default!;
const commenters = [p.charName || "小暖",...[...FRIENDS].sort(() => Math.random() - 0.5).slice(0, 2)];
const now = Date.now();
await db.insert(schema.comments).values(commenters.map((author, i) => ({
postId: post.id, author, content: pool[i % pool.length]?? pool[0]!, createdAt: now + i,
})));
ctx.invalidateQueries();
return done();
},
}),

charPost: defineAction({
description: "让房间角色发一条日常动态。",
request: z.object({}),
response: ok,
async handler(ctx): Promise<Ok> {
const db = ctx.db<typeof schema>();
const p = await ensureProfile(ctx);
const lines = [
"今天把窗边的绿植浇了水，叶子亮亮的，心情也跟着亮起来。",
"在房间里发现一本没看完的书，决定今晚继续读下去。",
"试了新搭配，站在镜子前转了三圈，还不错吧？",
"下午的光线特别好，适合发呆，也适合想你。",
"把书桌收拾干净了，新的计划也可以开始了。",
"刚才听见楼下有卖烤红薯的，冬天真的来了。",
];
await db.insert(schema.posts).values({
author: p.charName || "小暖", content: pick(lines), mood: "平静",
likes: Math.floor(Math.random() * 4), createdAt: Date.now(),
});
ctx.invalidateQueries();
return done();
},
}),

likePost: defineAction({
description: "给动态点赞或取消点赞。",
request: z.object({ id: z.number().int()}),
response: ok,
async handler(ctx, args): Promise<Ok> {
const db = ctx.db<typeof schema>();
const [row] = await db.select().from(schema.posts).where(eq(schema.posts.id, args.id));
if (!row) throw new Error("这条动态不存在了");
const liked = row.liked === 1? 0: 1;
await db.update(schema.posts)
.set({ liked, likes: Math.max(0, row.likes + (liked? 1: -1))})
.where(eq(schema.posts.id, args.id));
ctx.invalidateQueries();
return done();
},
}),

addComment: defineAction({
description: "给动态写一条评论。",
request: z.object({ postId: z.number().int(), content: z.string().trim().min(1).max(200)}),
response: ok,
async handler(ctx, args): Promise<Ok> {
const db = ctx.db<typeof schema>();
const p = await ensureProfile(ctx);
await db.insert(schema.comments).values({
postId: args.postId, author: p.nickname || "我", content: args.content, createdAt: Date.now(),
});
ctx.invalidateQueries();
return done();
},
}),

deletePost: defineAction({
description: "删除一条动态及其评论。",
request: z.object({ id: z.number().int()}),
response: ok,
async handler(ctx, args): Promise<Ok> {
const db = ctx.db<typeof schema>();
await db.batch([
db.delete(schema.comments).where(eq(schema.comments.postId, args.id)),
db.delete(schema.posts).where(eq(schema.posts.id, args.id)),
]);
ctx.invalidateQueries();
return done();
},
}),

addDiary: defineAction({
description: "新增日记、日程或体重记录。",
request: z.object({
date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
kind: z.enum(["diary", "schedule", "weight"]),
content: z.string().trim().max(1000),
weight: z.number().min(20).max(400).nullable(),
}),
response: ok,
async handler(ctx, args): Promise<Ok> {
const db = ctx.db<typeof schema>();
if (args.kind!== "weight" &&!args.content) throw new Error("先写点内容再保存");
if (args.kind === "weight" && args.weight == null) throw new Error("先填体重数字");
await db.insert(schema.diaryEntries).values({
date: args.date, kind: args.kind, content: args.content, weight: args.weight, createdAt: Date.now(),
});
ctx.invalidateQueries();
return done();
},
}),

toggleSchedule: defineAction({
description: "勾选或取消一条日程的完成状态。",
request: z.object({ id: z.number().int()}),
response: ok,
async handler(ctx, args): Promise<Ok> {
const db = ctx.db<typeof schema>();
const [row] = await db.select().from(schema.diaryEntries).where(eq(schema.diaryEntries.id, args.id));
if (!row) throw new Error("这条记录不存在了");
await db.update(schema.diaryEntries).set({ done: row.done === 1? 0: 1}).where(eq(schema.diaryEntries.id, args.id));
ctx.invalidateQueries();
return done();
},
}),

deleteDiary: defineAction({
description: "删除一条日记、日程或体重记录。",
request: z.object({ id: z.number().int()}),
response: ok,
async handler(ctx, args): Promise<Ok> {
const db = ctx.db<typeof schema>();
await db.delete(schema.diaryEntries).where(eq(schema.diaryEntries.id, args.id));
ctx.invalidateQueries();
return done();
},
}),

addLedger: defineAction({
description: "记一笔收入或支出到家计簿。",
request: z.object({
date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
kind: z.enum(["income", "expense"]),
category: z.string().trim().min(1).max(20),
amount: z.number().positive().max(10000000),
note: z.string().trim().max(100),
}),
response: ok,
async handler(ctx, args): Promise<Ok> {
const db = ctx.db<typeof schema>();
await db.insert(schema.ledger).values({...args, createdAt: Date.now()});
ctx.invalidateQueries();
return done();
},
}),

deleteLedger: defineAction({
description: "删除一笔家计簿流水。",
request: z.object({ id: z.number().int()}),
response: ok,
async handler(ctx, args): Promise<Ok> {
const db = ctx.db<typeof schema>();
await db.delete(schema.ledger).where(eq(schema.ledger.id, args.id));
ctx.invalidateQueries();
return done();
},
}),

setOutfit: defineAction({
description: "把当前搭配穿到房间角色身上并保存。",
request: z.object({ outfit: outfitSchema}),
response: ok,
async handler(ctx, args): Promise<Ok> {
await patchProfile(ctx, { outfitJson: JSON.stringify(args.outfit)});
return done();
},
}),

saveOutfit: defineAction({
description: "把一套搭配收藏进衣柜。",
request: z.object({ name: z.string().trim().min(1).max(30), outfit: outfitSchema}),
response: ok,
async handler(ctx, args): Promise<Ok> {
const db = ctx.db<typeof schema>();
await db.insert(schema.outfits).values({
name: args.name, outfitJson: JSON.stringify(args.outfit), createdAt: Date.now(),
});
ctx.invalidateQueries();
return done();
},
}),

deleteOutfit: defineAction({
description: "删除衣柜里收藏的一套造型。",
request: z.object({ id: z.number().int()}),
response: ok,
async handler(ctx, args): Promise<Ok> {
const db = ctx.db<typeof schema>();
await db.delete(schema.outfits).where(eq(schema.outfits.id, args.id));
ctx.invalidateQueries();
return done();
},
}),

checkin: defineAction({
description: "今日打卡，获得金币并记录连续天数。",
request: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}),
response: z.object({ ok: z.boolean(), message: z.string(), coins: z.number()}),
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
const p = await ensureProfile(ctx);
const existing = await db.select().from(schema.checkins).where(eq(schema.checkins.date, args.date));
if (existing[0]) return { ok: false, message: "今天已经打过卡啦", coins: 0};
await db.insert(schema.checkins).values({ date: args.date, createdAt: Date.now()});
await patchProfile(ctx, { coins: p.coins + 10, affection: p.affection + 1});
return { ok: true, message: "打卡成功，金币 +10", coins: 10};
},
}),

gachaDraw: defineAction({
description: "扭一次蛋：每天首抽免费，之后每次 10 金币，奖品含金币、房间装饰与好感。",
request: z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}),
response: z.object({ ok: z.boolean(), message: z.string(), prize: z.string(), rarity: z.string()}),
async handler(ctx, args) {
const db = ctx.db<typeof schema>();
const p = await ensureProfile(ctx);
const free = p.lastGachaDate!== args.date;
if (!free && p.coins < 10) return { ok: false, message: "金币不够啦，先去打卡或陪角色玩一会儿", prize: "", rarity: ""};
const decors = ["星星灯串", "小盆栽", "猫咪抱枕", "彩虹地毯", "月亮壁灯", "花瓶郁金香", "复古收音机", "云朵坐垫"];
const roll = Math.random();
let prize = ""; let rarity = "普通";
let coins = p.coins - (free? 0: 10);
let affection = p.affection;
let decor: string[] = [];
try { decor = JSON.parse(p.decorJson) as string[];} catch { decor = [];}
if (roll < 0.45) {
const gain = 5 + Math.floor(Math.random() * 16);
coins += gain; prize = `金币 ×${gain}`;
} else if (roll < 0.75) {
affection += 3; prize = "好感 +3 · 角色对你笑了一下";
} else if (roll < 0.95) {
const d = pick(decors); rarity = "稀有";
if (!decor.includes(d)) decor.push(d);
prize = `房间装饰「${d}」`;
} else {
const d = pick(decors); rarity = "传说";
if (!decor.includes(d)) decor.push(d);
coins += 30; affection += 8;
prize = `传说装饰「${d}」+ 金币 ×30`;
}
await db.insert(schema.gachaLog).values({ date: args.date, prize, rarity, createdAt: Date.now()});
await patchProfile(ctx, { coins, affection, decorJson: JSON.stringify(decor), lastGachaDate: args.date});
return { ok: true, message: free? "今日首抽免费": "消耗 10 金币", prize, rarity};
},
}),

care: defineAction({
description: "陪伴角色：喂食、玩耍、休息或聊天，提升状态、好感与经验。",
request: z.object({ action: z.enum(["feed", "play", "rest", "chat"])}),
response: z.object({ ok: z.boolean(), message: z.string()}),
async handler(ctx, args) {
const p = await ensureProfile(ctx);
const clamp = (n: number) => Math.max(0, Math.min(100, n));
let { coins, hunger, mood, energy} = p;
let message = "";
if (args.action === "feed") {
if (coins < 5) return { ok: false, message: "金币不够买点心啦（需要 5）"};
coins -= 5; hunger = clamp(hunger + 25); mood = clamp(mood + 5);
message = "喂了小点心，吃得眼睛都眯起来了";
} else if (args.action === "play") {
if (energy < 15) return { ok: false, message: "角色累啦，先让她休息一下"};
energy = clamp(energy - 15); mood = clamp(mood + 20); hunger = clamp(hunger - 5);
message = "一起玩了会儿小游戏，笑声满屋子";
} else if (args.action === "rest") {
energy = clamp(energy + 35); hunger = clamp(hunger - 5);
message = "盖好小毯子，休息了一会儿，精神多了";
} else {
mood = clamp(mood + 10);
message = pick(["聊了聊今天的事，她说有你在就很安心", "她给你讲了个小笑话，自己先笑出声", "安安静静待了一会儿，也是一种陪伴"]);
}
await patchProfile(ctx, {
coins, hunger, mood, energy,
affection: p.affection + 2, exp: p.exp + 6,
});
return { ok: true, message};
},
}),

loadSamples: defineAction({
description: "载入带标注的演示数据，之后可一键清空。",
request: z.object({ today: z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}),
response: ok,
async handler(ctx, args): Promise<Ok> {
const db = ctx.db<typeof schema>();
const p = await ensureProfile(ctx);
const now = Date.now();
const day = (offset: number) => {
const d = new Date(`${args.today}T00:00:00`);
d.setDate(d.getDate() + offset);
return d.toISOString().slice(0, 10);
};
const me = p.nickname || "我";
const char = p.charName || "小暖";
const [sp] = await db.insert(schema.posts).values([
{ author: me, content: "今天把房间收拾了一遍，阳光照进来的时候觉得一切都刚刚好。", mood: "开心", likes: 5, isSample: 1, createdAt: now - 3600_000},
{ author: char, content: "新到的绿植长了新叶子，房间里多了一点春天的味道。", mood: "平静", likes: 8, isSample: 1, createdAt: now - 7200_000},
]).returning();
if (sp) {
await db.insert(schema.comments).values([
{ postId: sp.id, author: char, content: "收拾房间的人最了不起了，给你点赞", isSample: 1, createdAt: now - 3500_000},
{ postId: sp.id, author: "小满", content: "阳光好的日子适合发动态", isSample: 1, createdAt: now - 3400_000},
]);
}
await db.insert(schema.diaryEntries).values([
{ date: args.today, kind: "diary", content: "今天尝试了新的生活节奏：早起、散步、认真吃早餐。感觉不错，明天继续。", isSample: 1, createdAt: now},
{ date: args.today, kind: "schedule", content: "晚上整理衣柜，试穿新搭配", isSample: 1, createdAt: now},
{ date: day(1), kind: "schedule", content: "和朋友约了下午茶", isSample: 1, createdAt: now},
{ date: day(-2), kind: "weight", content: "", weight: 56.4, isSample: 1, createdAt: now},
{ date: day(-1), kind: "weight", content: "", weight: 56.1, isSample: 1, createdAt: now},
{ date: args.today, kind: "weight", content: "", weight: 55.9, isSample: 1, createdAt: now},
]);
await db.insert(schema.ledger).values([
{ date: args.today, kind: "expense", category: "餐饮", amount: 32, note: "午餐", isSample: 1, createdAt: now},
{ date: day(-1), kind: "expense", category: "交通", amount: 12, note: "地铁", isSample: 1, createdAt: now},
{ date: day(-3), kind: "income", category: "工资", amount: 8000, note: "本月工资", isSample: 1, createdAt: now},
{ date: day(-2), kind: "expense", category: "购物", amount: 159, note: "新裙子", isSample: 1, createdAt: now},
]);
await db.insert(schema.outfits).values([
{ name: "粉裙日常", outfitJson: JSON.stringify({ hair: "#6b4a3a", hairStyle: "long", top: "#f6b8c9", bottom: "#e5537a", bottomStyle: "skirt", hat: "bow", accessory: "bag"}), isSample: 1, createdAt: now},
{ name: "薄荷清爽", outfitJson: JSON.stringify({ hair: "#3a3a4a", hairStyle: "twin", top: "#bfe8d8", bottom: "#3aa88f", bottomStyle: "pants", hat: "none", accessory: "glasses"}), isSample: 1, createdAt: now},
]);
await db.insert(schema.gachaLog).values([
{ date: args.today, prize: "房间装饰「小盆栽」", rarity: "稀有", isSample: 1, createdAt: now},
]);
ctx.invalidateQueries();
return done();
},
}),

clearSamples: defineAction({
description: "一键清空所有带标注的数据，不影响用户自己的记录。",
request: z.object({}),
response: ok,
async handler(ctx): Promise<Ok> {
const db = ctx.db<typeof schema>();
await db.batch([
db.delete(schema.comments).where(eq(schema.comments.isSample, 1)),
db.delete(schema.posts).where(eq(schema.posts.isSample, 1)),
db.delete(schema.diaryEntries).where(eq(schema.diaryEntries.isSample, 1)),
db.delete(schema.ledger).where(eq(schema.ledger.isSample, 1)),
db.delete(schema.outfits).where(eq(schema.outfits.isSample, 1)),
db.delete(schema.gachaLog).where(eq(schema.gachaLog.isSample, 1)),
]);
ctx.invalidateQueries();
return done();
},
}),
} satisfies ActionsModule;
