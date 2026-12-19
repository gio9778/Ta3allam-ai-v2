# تعلّم AI (Ta3allam AI)

**مساعدك الذكي في المدرسة 🤖💙**

موقع عربي بسيط (RTL) لتلاميذ المرحلة الابتدائية، خاصة المستوى السادس، مرتبط بموقع **تعلّم** الرسمي.
يسأل التلميذ بالعربية، فيجيب **تعلّومة** من دروس الموقع الرسمي أولاً، ويشرح ويلخّص ويختبر ويعطي تمارين.

- مستودع هذا المشروع: <https://github.com/gio9778/Ta3allam-ai-v2>
- الموقع الرسمي: <https://github.com/gio9778/Ta3allam> — <https://ta3allam-five.vercel.app/#/>
- العنوان المتوقع على Vercel: <https://ta3allam-ai-v2.vercel.app/> (يُنشر من المستودع أعلاه؛ أضف المفتاح في Vercel)

## ما هو تعلّم AI؟

- واجهة عربية كاملة تشبه موقع تعلّم: نفس الألوان (أزرق/أسود/أبيض)، نفس الخطوط (Cairo + Tajawal)،
  نفس الهيدر والفوتر، وضع ليلي/نهاري، وشريط سفلي للهاتف.
- دردشة مع تعلّومة: اقتراحات جاهزة، اختيار مادة، سياق درس، بثّ تدريجي للإجابة، إعادة، نسخ، قراءة صوتية،
  وتبليغ عن إجابة خاطئة (ينسخ نصاً فقط، لا يرسل شيئاً).
- صفحة **دروس الموقع** للبحث عن درس (بنفس تطبيع البحث العربي في الموقع الرسمي) ثم «اسأل عن هذا الدرس».
- سجل محادثات محفوظ في هذا الجهاز فقط (localStorage) مع مسح محادثة واحدة أو الكل.
- صفحة **عن تعلّم AI** وفيها قسم «للآباء والمعلمين».

## الخصوصية والأمان

- لا حسابات، لا كوكيز، لا إعلانات، لا تحليلات، ولا سكربتات من طرف ثالث. المورد الخارجي الوحيد هو Google Fonts.
- الرسائل تُرسل إلى خدمة Google Gemini من الخادم فقط لإنشاء الجواب.
- المحادثات تُحفظ في متصفح التلميذ فقط. المستطيل تحت الكتابة يذكّر: «تعلّم AI قد يخطئ أحياناً، تأكد من معلمك.
  لا تكتب معلوماتك الشخصية 🔒».
- مخرجات النموذج تُهرَّب أولاً ثم تُعرض بـ Markdown-lite آمن. لا نستخدم `innerHTML` مع نص النموذج.
- مفتاح `GEMINI_API_KEY` يبقى في بيئة Vercel (أو `.env.local` غير المرفوع محلياً). لا يوجد في الكود ولا في المتصفح.
- للآباء والمعلمين: راقبوا الاستعمال، وذكّروا التلميذ بعدم كتابة معلومات شخصية، وتأكدوا من الإجابات مع المعلم.

## كيف يعمل؟ (المعمارية بالكلمات)

1. المتصفح يعرض موقعاً ثابتاً (`index.html` + `css/` + `js/`) بدون أي إطار عمل.
2. التلميذ يكتب سؤالاً. الواجهة ترسل `POST /api/chat` إلى دالة Vercel.
3. الدالة (`api/chat.js`) تتحقق من الطلب، الأصل (Origin)، معدل الاستعمال، ومفتاح الإيقاف.
4. `lib/retrieve.js` يبحث في دروس الموقع المستخرجة من المستودع الرسمي (BM25 عربي بسيط) ويعيد أفضل المقاطع
   والدرس المختار إن وُجد.
5. `lib/system-prompt.js` يضع قواعد التعلّم والأمان، ثم نص الدروس داخل كتلة بيانات محددة.
6. `lib/provider-gemini.js` هو الملف الوحيد الذي يعرف Gemini. يرسل الطلب مع إعدادات الأمان والبثّ.
7. الدالة تعيد SSE إلى المتصفح: `sources` ثم `delta` كثيرة ثم `done` (أو `error`). وإن لم يتوفر البثّ،
   هناك رد JSON عادي.

```
المتصفح (واجهة عربية ثابتة)
        │  POST /api/chat  (JSON أو SSE)
        ▼
api/chat.js  ──►  lib/rate-limit.js
        │
        ├──► lib/retrieve.js  ◄── server-data/lessons.js (مولَّد من المستودع الرسمي)
        ├──► lib/system-prompt.js
        └──► lib/provider-gemini.js  ──►  Google Gemini API
```

## هيكل المشروع

| المسار | الدور |
| --- | --- |
| `index.html` | هيكل الصفحة: الهيدر، الفوتر، شريط الهاتف. لا سكربتات داخلية. |
| `css/style.css` | منسوخ من الموقع الرسمي (التصميم والألوان والوضع الليلي). |
| `css/ai.css` | إضافات تعلّم AI فقط. |
| `js/` | `theme.js`, `util.js`, `markdown.js`, `history.js`, `api.js`, `chat.js`, `lessons-view.js`, `app.js`. |
| `api/chat.js` | دالة Vercel: التحقق، الأصل، الحدود، مفتاح الإيقاف، SSE، وضع الاختبار. |
| `lib/` | `provider-gemini.js`, `retrieve.js`, `system-prompt.js`, `rate-limit.js`. |
| `server-data/lessons.js` | نصوص الدروس المولَّدة (لا تُحرَّر يدوياً). |
| `knowledge/lessons-index.js` و `knowledge/meta.json` | فهرس الدروس العام وبيانات العدّ (مولَّدة). |
| `scripts/sync-lessons.js` | سكربت مزامنة الدروس من المستودع الرسمي. |
| `tools/` | `dev-server.js`, `test.js`, `check.js`, `secret-scan.js`. |
| `assets/` | الشعارات والخطوط (خطوط الموقع الرسمي + شعار تعلّم AI). |
| `.github/workflows/sync-lessons.yml` | مزامنة أسبوعية/يدوية للدروس مع اختبارات. |
| `vercel.json` | `maxDuration`، رؤوس أمان، CSP صارم، منع الكاش لـ `/api/*`. |

## متغيرات البيئة

انسخ `.env.example` إلى `.env.local` للتجربة المحلية (`.env.local` مستثنى من git). لا تضع أي قيمة حقيقية هنا.

| المتغير | مطلوب | الافتراضي | الوظيفة |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | نعم للوضع الحقيقي | — | مفتاح Gemini (Google AI Studio). على Vercel فقط، ومحلياً في `.env.local`. |
| `GEMINI_MODEL` | لا | `gemini-3.5-flash-lite` | اسم النموذج. النموذج الافتراضي سريع ومُجرَّب فعلياً. البديل الأقوى والأبطأ: `gemini-3.5-flash`. |
| `AI_ENABLED` | لا | `true` | مفتاح إيقاف. `false` يعرض رسالة صيانة لطيفة. |
| `ALLOWED_ORIGINS` | مستحسن | — | قائمة أصول مسموحة مفصولة بفواصل. روابط Vercel و localhost مسموحة أيضاً. لا نجمية. |
| `SITE_URL` | لا | `https://ta3allam-five.vercel.app/#/` | رابط الموقع الرسمي لروابط المصادر. |
| `RATE_PER_MINUTE` | لا | `8` | حد الطلبات في الدقيقة لكل IP. |
| `RATE_PER_DAY` | لا | `80` | حد الطلبات في اليوم لكل IP. |
| `DAILY_MAX_REQUESTS` | لا | `2000` | حد يومي عام لكل الموقع. |
| `UPSTASH_REDIS_REST_URL` | لا | — | حدود مشتركة بين نسخ الدالة (اختياري). |
| `UPSTASH_REDIS_REST_TOKEN` | لا | — | مع الرابط أعلاه. |
| `MOCK_AI` | لا | `0` | للاختبار المحلي فقط. `1` يعيد رداً عربياً تجريبياً بدون Gemini. |

**ملاحظة صريحة:** بدون Upstash، الحدود في الذاكرة فقط (best-effort)؛ كل نسخة من الدالة لها ذاكرتها.
لحدود موثوقة بين النسخ، استعمل Upstash Redis REST.

## تشغيل محلي واختبارات

يتطلب Node.js 20 أو أحدث. المزامنة تحتاج `pdftotext` من Poppler فقط (وليس التشغيل).

```bash
npm run dev       # http://127.0.0.1:3000/ — MOCK_AI=1 تلقائياً إذا لا يوجد مفتاح
npm run check     # node --check لكل ملفات JS + فحص الأسرار
npm test          # اختبارات Node بدون مكتبات، مع Gemini وهمي
```

- `tools/dev-server.js` يخدم الملفات الثابتة ويوجه `/api/chat` إلى الدالة، ويقرأ `.env.local`.
- `tools/secret-scan.js` يفشل إذا وُجد شيء يشبه مفتاح API أو رمزاً أو مفتاحاً خاصاً، أو إذا كان ملف `.env*`
  مرحّلاً في git.
- `npm test` يختبر: التحقق، الأصل، الحدود، الاسترجاع (لكل درس: البحث بعنوانه يجب أن يعيده ضمن أفضل 3)،
  تحليل SSE وتمريرها، الحجب، مفتاح الإيقاف، غياب المفتاح، وقواعد النظام الأساسية.

## تحديث الدروس من الموقع الرسمي

كل نصوص الدروس مولَّدة من المستودع الرسمي، ولا يوجد أي درس مكتوب يدوياً.

```bash
npm run sync
git add server-data/lessons.js knowledge/lessons-index.js knowledge/meta.json
git commit -m "Sync lessons"
git push
```

- السكربت يقرأ `data/lessons.js` من المستودع الرسمي، ويستخرج نص كل درس من `pdf/<id>.pdf` باستخدام
  `pdftotext -enc UTF-8`، وينظّف النص، ثم يكتب الملفات الثلاثة المولَّدة.
- ترتيب المصادر: مسار محلي (وسيط) → `.work/ta3allam-site` → استنساخ جزئي → ملفات raw من GitHub.
- بعد الدفع إلى `main`، تعيد Vercel النشر تلقائياً. الملفات المولَّدة مرفوعة في git، لذلك لا تحتاج Vercel
  إلى شبكة وقت البناء.
- يوجد أيضاً GitHub Action في `.github/workflows/sync-lessons.yml` يعمل كل يوم اثنين ويدوياً
  (`Actions → Sync lessons → Run workflow`)، يشغّل المزامنة والفحص، ويثبّت فقط إذا تغيّرت الملفات المولَّدة.
  كُتب بعناية لكن لم يُشغَّل محلياً.
- إن لم يوجد `pdftotext`: ثبّت Poppler (Windows: `winget install oschwartz10612.Poppler`،
  Ubuntu: `sudo apt-get install poppler-utils`).

## إيقاف المساعد بسرعة (مفتاح الإيقاف)

في Vercel: Project Settings → Environment Variables → اجعل `AI_ENABLED=false` → أعد النشر (Redeploy).
ستظهر للتلميذ رسالة لطيفة: «المساعد في صيانة قصيرة الآن 🔧 جرّب بعد قليل.» ولا يُستدعى Gemini.

## حدود الاستهلاك والتكلفة

- **Google:** راقب الاستعمال والحدود في Google AI Studio، وفي Google Cloud Billing → Quotas / Budgets
  إن استعملت حساب فوترة. يمكنك وضع سقف إنفاق أو حد يومي.
- **Vercel:** Vercel Dashboard → Settings → Usage / Spend Management لمراقبة الاستدعاءات ووضع حدود.
- حدود التطبيق نفسه: `RATE_PER_MINUTE`, `RATE_PER_DAY`, `DAILY_MAX_REQUESTS`، وحجم الطلب (20 KB)
  وطول الرسالة (800 حرف) وعدد الرسائل (8).
- `api/chat.js` يستعمل `maxDuration: 60` في `vercel.json`. إن كانت خطتك لا تسمح بـ 60 ثانية،
  أنقص القيمة إلى حد خطتك.

## How to deploy (English)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fgio9778%2FTa3allam-ai-v2&project-name=ta3allam-ai-v2&env=GEMINI_API_KEY,GEMINI_MODEL,AI_ENABLED,ALLOWED_ORIGINS)

One-click link: <https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fgio9778%2FTa3allam-ai-v2&project-name=ta3allam-ai-v2&env=GEMINI_API_KEY,GEMINI_MODEL,AI_ENABLED,ALLOWED_ORIGINS>

Fill the env fields: `GEMINI_API_KEY` = your key, `GEMINI_MODEL` = `gemini-3.5-flash-lite`, `AI_ENABLED` = `true`, `ALLOWED_ORIGINS` = `https://ta3allam-ai-v2.vercel.app`. If the project name is already taken in your account, Vercel will offer another name — use the **Visit** URL after deploying.

1. Go to <https://vercel.com> → **Add New…** → **Project**.
2. Import the GitHub repo **gio9778/Ta3allam-ai-v2** (branch `main`).
3. Framework Preset: **Other**. Leave Build Command and Output Directory empty (static root + `api/`).
4. Open **Environment Variables** and add:

   | Name | Value |
   | --- | --- |
   | `GEMINI_API_KEY` | your Gemini API key (adult owner only; never commit it) |
   | `GEMINI_MODEL` | `gemini-3.5-flash-lite` (optional; stronger+slower: `gemini-3.5-flash`) |
   | `AI_ENABLED` | `true` |
   | `ALLOWED_ORIGINS` | `https://ta3allam-ai-v2.vercel.app` (or your real Vercel URL) |
   | `SITE_URL` | `https://ta3allam-five.vercel.app/#/` |

   Optional: `RATE_PER_MINUTE`, `RATE_PER_DAY`, `DAILY_MAX_REQUESTS`,
   `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`.
   Do **not** set `MOCK_AI=1` in production.
5. Click **Deploy**. Vercel serves the static files and `api/chat.js` as a Node.js function (`node >= 20`).
6. After the first deploy, confirm the real URL. If it is not `https://ta3allam-ai-v2.vercel.app/`:
   - set `ALLOWED_ORIGINS` to the real URL in Vercel and redeploy;
   - update `AI_URL` in the official repo file `data/config.js` (one place), commit and push;
   - update `SITE_URL` if the official site address changed.

### Troubleshooting: "404 DEPLOYMENT_NOT_FOUND"

If `ta3allam-ai-v2.vercel.app` shows **404 DEPLOYMENT_NOT_FOUND**, Vercel has no deployment for that project name yet. Check in this order:

1. The GitHub repo `gio9778/Ta3allam-ai-v2` must contain the code (branch `main`). An empty repo cannot deploy.
2. In Vercel, the project must exist and have a successful **Production** deployment (Deployments tab → latest status **Ready**). A failed first deployment also shows this error.
3. The project **name** sets the URL: name `ta3allam-ai-v2` → `https://ta3allam-ai-v2.vercel.app/`. Any other name gives a different URL — open the project's **Visit** button to see the real one.
4. After a successful deploy, open `https://YOUR-URL/api/health` — it must return `"ok": true` and `"hasGeminiKey": true`. If `hasGeminiKey` is `false`, add `GEMINI_API_KEY` in Settings → Environment Variables and redeploy.

### How to get a Gemini API key (adult only)

1. An adult signs in at <https://aistudio.google.com/> with a Google account.
2. Open **Get API key** → create a key in a Google Cloud project (or let AI Studio create one).
3. Copy the key directly into Vercel → Environment Variables → `GEMINI_API_KEY` (and into `.env.local`
   locally if needed). Never paste it into chat, code, issues, screenshots or commits.
4. Read the current Gemini API terms and pricing before classroom use (see compliance note below).

### How to update lessons

Run `npm run sync` locally (needs Node 20 and `pdftotext`), then commit and push. Vercel redeploys on push.
Or run the **Sync lessons** GitHub Action manually. Generated files: `server-data/lessons.js`,
`knowledge/lessons-index.js`, `knowledge/meta.json`. Never edit them by hand.

### How to turn the AI off quickly

Set `AI_ENABLED=false` in Vercel and redeploy (or change it in Project Settings). The function returns a
friendly Arabic maintenance message and never calls Gemini.

### Where to set spending/quota limits

- Google AI Studio / Google Cloud billing: budgets, quotas and alerts for the Gemini API key.
- Vercel: Usage / Spend Management for function invocations and bandwidth.
- App-level: `RATE_PER_MINUTE`, `RATE_PER_DAY`, `DAILY_MAX_REQUESTS`.

## COMPLIANCE NOTE (for the adult owner)

> **Important:** Google's Gemini API terms have age and use rules. They require users to be 18 or older,
> and they do not allow API Clients that are directed at or likely to be accessed by anyone under 18.
> This project is made for primary school students (age 10–12), so the adult owner must read the current
> terms and decide whether this use is allowed. On the free quota, Google may use the content to improve
> its products. For a school use case, consider a paid billing account and/or another provider, and get
> appropriate consent from parents/school. The provider code is isolated in `lib/provider-gemini.js`,
> so another provider can be added by editing one file. This project does not give legal advice.

## الجزء B: التعديلات على الموقع الرسمي

التعديلات الصغيرة موجودة في مستودع الموقع الرسمي (نسخة العمل `.work/ta3allam-site`):

- شعار/بطاقة في الصفحة الرئيسية: «🤖 جرّب تعلّم AI — مساعدك الذكي في المدرسة» وزر «ابدأ الآن».
- رابط «تعلّم AI 🤖» في القائمة العلوية والفوتر.
- زر «🤖 اسأل تعلّم AI عن هذا الدرس» في صفحة كل درس، ورابطه `?lesson=<lessonId>`.
- رابط «لم تفهم الدرس؟ اسأل تعلّم AI 🤖» في نتيجة الألعاب والاختبارات عندما تكون النتيجة أقل من 60%.
  الألعاب والاختبارات لا تعرف رقم الدرس، لذلك تستعمل `?subject=<subjectId>`.
- **مكان العنوان الوحيد:** `data/config.js` → `AI_URL`. غيّره هناك فقط.
- لم تُغيَّر الدروس ولا ملفات PDF ولا بنوك الأسئلة. الروابط تفتح في نفس التبويب مع `rel="noopener"`.

## الاختبارات وما لم يُختبر

- `npm run check`: `node --check` لكل ملفات JS + فحص الأسرار.
- `npm test`: اختبارات الوحدة والتكامل مع Gemini وهمي (بدون شبكة).
- اختبار المتصفح المحلي: 360px و 1280px، الوضع النهاري والليلي، الدردشة، الدروس، الصفحة الرئيسية للموقع الرسمي.
- **لم يُختبر:** نشر Vercel حقيقي، اتصال Gemini حقيقي من هذه الشبكة (انتهت المهلة)، تشغيل GitHub Action،
  ولوحة مفاتيح الهاتف الحقيقية. اختبارات Gemini تستعمل mock فقط.

## تأكيد

**لا يوجد مفتاح API مخزَّن في أي من المستودعين، ولا يوجد أي محتوى درس مكتوب يدوياً.**

صُنع بـ 💙 بواسطة Rayane Belfatmi.
