/* Interface language (English / Arabic). Strings are written in English in the code and
   looked up here; anything without a translation is shown in English. Built-in clinical
   content (exercises, conditions, evidence) is in English. */
(function () {
  const PT = (window.PT = window.PT || {});
  const KEY = "pt.lang";
  const saved = localStorage.getItem(KEY);
  let lang = saved || ((navigator.language || "").toLowerCase().startsWith("ar") ? "ar" : "en");

  const AR = {
    // Navigation, header, footer, player
    "📚 Library": "📚 المكتبة",
    "🏋️ Exercises": "🏋️ التمارين",
    "🩺 Diagnosis": "🩺 التشخيص",
    "📋 My Programme": "📋 برنامجي",
    "⚙️ Settings": "⚙️ الإعدادات",
    "Educational tool — not a substitute for assessment by a qualified clinician. In an emergency call your local emergency number.": "أداة تعليمية — لا تغني عن التقييم من قبل مختص مؤهل. في حالات الطوارئ اتصل برقم الطوارئ المحلي.",
    "Audio player": "مشغل الصوت",
    "Ready": "جاهز",
    "Back": "رجوع",
    "Pause / resume": "إيقاف مؤقت / استئناف",
    "Skip": "تخطي",
    "Stop": "إيقاف",
    "Speed": "السرعة",
    "Close": "إغلاق",
    "Paused — ": "متوقف مؤقتاً — ",
    "Playing — ": "قيد التشغيل — ",
    "Cancel": "إلغاء",
    "OK": "موافق",

    // Library
    "Physical Therapy Library": "مكتبة العلاج الطبيعي",
    "Add any physiotherapy book or notes (PDF, text, Word-exported HTML or pasted text). Each chapter is explained with a summary, key points, plain-language term explanations, a quiz and audio narration — plus links to matching exercises and conditions.": "أضف أي كتاب أو ملاحظات في العلاج الطبيعي (PDF أو ملف نصي أو HTML مُصدَّر من Word أو نص تلصقه). يُشرح كل فصل بملخص ونقاط رئيسية وشرح مبسّط للمصطلحات واختبار قصير وقراءة صوتية، مع روابط للتمارين والحالات المرتبطة به.",
    "Search books…": "ابحث في الكتب…",
    "Add a book": "أضف كتاباً",
    "Drop a PDF / TXT / MD / HTML file here": "اسحب ملف PDF أو TXT أو MD أو HTML إلى هنا",
    "Upload file": "رفع ملف",
    "Paste text": "لصق نص",
    "{n} chapters": "عدد الفصول: {n}",
    "1 chapter": "فصل واحد",
    "{done}/{total} chapters studied": "تمت دراسة {done} من {total} فصول",
    "{done}/{total} studied": "المدروس {done}/{total}",
    "Starter": "كتاب تمهيدي",
    "Delete": "حذف",
    "Delete this book from your library?": "هل تريد حذف هذا الكتاب من مكتبتك؟",
    "Reading {name}…": "جارٍ قراءة {name}…",
    "Reading pages… {p}%": "جارٍ قراءة الصفحات… {p}%",
    "No readable text found. If this is a scanned PDF, run it through OCR first.": "لم يُعثر على نص قابل للقراءة. إذا كان ملف PDF ممسوحاً ضوئياً، فمرّره أولاً على أداة للتعرّف على النصوص (OCR).",
    "Paste book text": "لصق نص الكتاب",
    "Tip: lines starting with “Chapter 1”, “Part 2”, “Section 3”… are detected as chapters automatically.": "نصيحة: الأسطر التي تبدأ بـ «الفصل الأول» أو «الباب 2» أو «Chapter 1»… تُكتشف كفصول تلقائياً.",
    "Title": "العنوان",
    "Author (optional)": "المؤلف (اختياري)",
    "Paste chapter or book text here…": "الصق نص الفصل أو الكتاب هنا…",
    "Add to library": "أضف إلى المكتبة",
    "Please paste at least a paragraph of text.": "الرجاء لصق فقرة واحدة على الأقل.",
    "Pasted notes": "ملاحظات ملصقة",
    "Could not save the book permanently in this browser; it is available for this session only.": "تعذّر حفظ الكتاب بشكل دائم في هذا المتصفح؛ سيبقى متاحاً خلال هذه الجلسة فقط.",

    // Reader
    "Book not found.": "لم يُعثر على الكتاب.",
    "Back to library": "العودة إلى المكتبة",
    "← Library": "→ المكتبة",
    "Chapter {i} of {n} · tap to change": "الفصل {i} من {n} · اضغط للتغيير",
    "{w} words · ~{m} min read · summary ~{s} min listen": "{w} كلمة · قراءة ~{m} دقيقة · الاستماع للملخص ~{s} دقيقة",
    "🔊 Audio summary": "🔊 ملخص صوتي",
    "🔊 Key points": "🔊 النقاط الرئيسية",
    "🔊 Explain terms": "🔊 شرح المصطلحات",
    "🔊 Whole chapter": "🔊 الفصل كاملاً",
    "Summary": "الملخص",
    "Key points": "النقاط الرئيسية",
    "Explanation": "الشرح",
    "AI Tutor ✨": "المعلم الذكي ✨",
    "Quiz": "اختبار",
    "Exercises & Dx": "التمارين والتشخيص",
    "Full text": "النص الكامل",
    "← Previous": "→ السابق",
    "Next →": "التالي ←",
    "✓ Studied": "✓ تمت الدراسة",
    "Mark as studied": "تحديد كمدروس",
    "Not enough text to summarise.": "النص غير كافٍ للتلخيص.",
    "Main topics": "المواضيع الرئيسية",
    "Dotted words are technical terms — hover or tap for a plain-language meaning.": "الكلمات المنقّطة مصطلحات تقنية — مرّر المؤشر فوقها أو اضغط عليها لترى معناها المبسّط.",
    "No clear recommendation sentences detected — see the Summary tab.": "لم تُكتشف جمل توصيات واضحة — راجع تبويب الملخص.",
    "In plain words:": "بكلمات بسيطة:",
    "this chapter is mainly about {k}.": "يتناول هذا الفصل أساساً {k}.",
    "the topic above": "الموضوع المذكور أعلاه",
    " It relates to conditions such as {c}.": " ويرتبط بحالات مثل {c}.",
    " Exercises mentioned include {e}.": " ومن التمارين المذكورة {e}.",
    ", ": "، ",
    "Technical terms explained": "شرح المصطلحات التقنية",
    "No glossary terms found in this chapter.": "لا توجد مصطلحات من المسرد في هذا الفصل.",
    "Want a deeper, rewritten explanation? Use the <strong>AI Tutor</strong> tab.": "تريد شرحاً أعمق بصياغة جديدة؟ استخدم تبويب <strong>المعلم الذكي</strong>.",
    "Fill in the missing word(s), then check your answers.": "أكمل الكلمة أو الكلمات الناقصة، ثم تحقق من إجاباتك.",
    "Answer {i}": "الإجابة {i}",
    "Check answers": "تحقق من الإجابات",
    "Show answers": "اعرض الإجابات",
    "Not enough content to build a quiz for this chapter.": "المحتوى غير كافٍ لإنشاء اختبار لهذا الفصل.",
    "✓ Correct": "✓ صحيح",
    "Score: {s}/{n} — check again": "النتيجة: {s}/{n} — تحقق مجدداً",
    "Answer:": "الإجابة:",
    "Exercises from the library mentioned here": "تمارين من المكتبة مذكورة هنا",
    "No exercises from the library are named in this chapter.": "لا يذكر هذا الفصل تمارين من المكتبة.",
    "Browse all exercises →": "تصفّح كل التمارين ←",
    "Conditions discussed": "الحالات التي يناقشها الفصل",
    "Refer": "إحالة",
    "Key tests:": "الاختبارات الرئيسية:",
    "No conditions from the differential diagnosis database detected.": "لم تُكتشف حالات من قاعدة بيانات التشخيص التفريقي.",
    "🩺 Open differential diagnosis tool": "🩺 افتح أداة التشخيص التفريقي",

    // AI tutor
    "📖 Explain simply": "📖 شرح مبسّط",
    "🩺 Clinical application": "🩺 التطبيق السريري",
    "🙂 Patient-friendly": "🙂 بلغة المريض",
    "📝 Exam revision": "📝 مراجعة للامتحان",
    "🎧 Audio lesson": "🎧 درس صوتي",
    "The AI tutor rewrites and teaches any chapter in depth. Add your Claude API key in <a href=\"#/settings\">Settings</a> to enable it. Everything else in the app works offline without a key.": "يعيد المعلم الذكي صياغة أي فصل ويشرحه بعمق. أضف مفتاح Claude API في <a href=\"#/settings\">الإعدادات</a> لتفعيله. باقي التطبيق يعمل دون اتصال ومن غير مفتاح.",
    "Ask anything about this chapter…": "اسأل أي شيء عن هذا الفصل…",
    "Ask": "اسأل",
    "🔊 Listen": "🔊 استمع",
    "Thinking…": "جارٍ التفكير…",
    "Writing…": "جارٍ الكتابة…",
    "Done.": "تم.",
    "AI explanation": "شرح المعلم الذكي",
    "Audio lesson: ": "درس صوتي: ",
    "Add your Claude API key in Settings to use the AI tutor.": "أضف مفتاح Claude API في الإعدادات لاستخدام المعلم الذكي.",
    "Couldn't reach the Claude API from this page. If you're viewing the app inside a hosted preview, network calls are blocked there; open your own copy of the app (see README) to use the AI tutor.": "تعذّر الوصول إلى Claude API من هذه الصفحة. إذا كنت تفتح التطبيق داخل معاينة مستضافة فالاتصالات محجوبة هناك؛ افتح نسختك من التطبيق لاستخدام المعلم الذكي.",
    "Invalid API key. Check it in Settings.": "مفتاح API غير صالح. تحقق منه في الإعدادات.",
    "Rate limited — please wait a moment and try again.": "طلبات كثيرة — انتظر قليلاً ثم حاول مجدداً.",
    "The AI declined this request. Try a different chapter or question.": "رفض المعلم الذكي هذا الطلب. جرّب فصلاً أو سؤالاً آخر.",
    "*(Response was cut off — try a smaller section.)*": "*(انقطعت الإجابة — جرّب جزءاً أصغر.)*",

    // Exercises
    "Exercise Library": "مكتبة التمارين",
    "{n} exercises, each with its purpose, why it works, its evidence level and references, plus step-by-step instructions, cues, dosage and precautions. Tap one to see details, listen to the instructions, or add it to your home programme.": "{n} تمريناً، لكل منها الهدف وسبب فعاليته ومستوى الأدلة والمراجع، مع خطوات الأداء والتوجيهات والجرعة والاحتياطات. اضغط على أي تمرين لرؤية التفاصيل أو الاستماع إلى التعليمات أو إضافته إلى برنامجك المنزلي.",
    "Search exercises, muscles, equipment…": "ابحث عن تمارين أو عضلات أو أدوات…",
    "All body regions": "كل مناطق الجسم",
    "All types": "كل الأنواع",
    "Any evidence level": "أي مستوى من الأدلة",
    "How evidence levels are graded": "كيف تُصنَّف مستويات الأدلة",
    "Supported by systematic reviews, clinical practice guidelines or several randomised trials.": "مدعوم بمراجعات منهجية أو إرشادات ممارسة سريرية أو عدة تجارب عشوائية محكمة.",
    "Supported by trials or guidelines as part of a programme, or by consistent muscle-activation (EMG) research.": "مدعوم بتجارب أو إرشادات كجزء من برنامج علاجي، أو بأبحاث متسقة عن تنشيط العضلات (EMG).",
    "Low-quality evidence or expert consensus: reasonable to use, but not proven on its own.": "أدلة منخفضة الجودة أو إجماع الخبراء: استخدامه معقول لكنه غير مثبت وحده.",
    "Each exercise lists its key references. Evidence changes over time, so check current guidelines and tailor exercises to the individual.": "يذكر كل تمرين مراجعه الرئيسية. تتغير الأدلة مع الوقت، لذا راجع الإرشادات الحالية وكيّف التمارين حسب كل شخص.",
    "No exercises match.": "لا توجد تمارين مطابقة.",
    "{n} exercises": "عدد التمارين: {n}",
    "1 exercise": "تمرين واحد",
    "Purpose:": "الهدف:",
    "Evidence: {lvl}": "الأدلة: {lvl}",
    "Strength of evidence": "قوة الأدلة",
    "Strong": "قوية",
    "Moderate": "متوسطة",
    "Limited": "محدودة",
    "Beginner": "مبتدئ",
    "Intermediate": "متوسط",
    "Advanced": "متقدم",
    "Motor control": "التحكم الحركي",
    "Mobility": "الحركة والمرونة",
    "Stretch": "إطالة",
    "Neural mobility": "تحريك الأعصاب",
    "Strength": "تقوية",
    "Balance": "توازن",
    "Vestibular": "دهليزي",
    "Neck (Cervical)": "الرقبة (الفقرات العنقية)",
    "Shoulder": "الكتف",
    "Elbow, Wrist & Hand": "المرفق والرسغ واليد",
    "Upper Back (Thoracic)": "أعلى الظهر (الفقرات الصدرية)",
    "Low Back (Lumbar)": "أسفل الظهر (الفقرات القطنية)",
    "Hip & Pelvis": "الورك والحوض",
    "Knee": "الركبة",
    "Ankle & Foot": "الكاحل والقدم",
    "Balance & Whole Body": "التوازن والجسم كله",
    "🎯 Purpose:": "🎯 الهدف:",
    "💡 Why it works:": "💡 لماذا ينجح:",
    "Dosage:": "الجرعة:",
    "Equipment:": "الأدوات:",
    "Targets:": "العضلات المستهدفة:",
    "How to do it": "طريقة الأداء",
    "Coaching cues": "توجيهات الأداء",
    "Precautions:": "الاحتياطات:",
    "Commonly used for:": "يُستخدم عادةً في:",
    "📚 Evidence": "📚 الأدلة",
    "🔊 Listen to instructions": "🔊 استمع إلى التعليمات",
    "✓ In my programme": "✓ في برنامجي",
    "+ Add to my programme": "+ أضف إلى برنامجي",

    // Diagnosis
    "Differential Diagnosis": "التشخيص التفريقي",
    "Select the body region and the patient's symptoms and findings. The tool ranks likely conditions, flags red flags, suggests special tests to confirm or rule out, and links to treatment exercises.": "اختر منطقة الجسم وأعراض المريض ونتائج الفحص. ترتّب الأداة الحالات المحتملة، وتنبّه إلى العلامات الحمراء، وتقترح اختبارات خاصة للتأكيد أو الاستبعاد، وتربطك بتمارين العلاج.",
    "For learning and clinical reasoning practice only. It does not replace a full subjective and objective examination or medical diagnosis.": "للتعلّم والتدرّب على الاستدلال السريري فقط. لا تغني عن فحص ذاتي وموضوعي كامل أو عن التشخيص الطبي.",
    "Body region": "منطقة الجسم",
    "Symptoms & findings": "الأعراض ونتائج الفحص",
    "Clear": "مسح",
    "General & red flags": "عام وعلامات حمراء",
    "🚩 Red flags present:": "🚩 توجد علامات حمراء:",
    "🚩 Red flag present:": "🚩 توجد علامة حمراء:",
    "Consider urgent medical referral before starting treatment.": "فكّر في إحالة طبية عاجلة قبل بدء العلاج.",
    "Tick symptoms on the left to see ranked possibilities.": "ضع علامة على الأعراض لترى الاحتمالات مرتبة.",
    "No matching conditions in this region yet — add more region-specific findings.": "لا توجد حالات مطابقة في هذه المنطقة بعد — أضف نتائج خاصة بالمنطقة.",
    "Strong match": "تطابق قوي",
    "Possible": "محتمل",
    "Less likely": "أقل احتمالاً",
    "Relative match": "درجة التطابق",
    "Supporting:": "ما يدعمها:",
    "Ask / check for:": "اسأل أو افحص عن:",
    "Tests, management & exercises": "الاختبارات والعلاج والتمارين",
    "Special tests:": "الاختبارات الخاصة:",
    "Management:": "العلاج:",
    "Evidence & guidelines:": "الأدلة والإرشادات:",

    // Programme
    "My Home Exercise Programme": "برنامج التمارين المنزلي",
    "Exercises you've added from the library. Adjust the dosage, add notes, listen to the whole session, or print it.": "التمارين التي أضفتها من المكتبة. عدّل الجرعة وأضف ملاحظات واستمع إلى الجلسة كاملة أو اطبعها.",
    "🔊 Guide me through it": "🔊 أرشدني خلال الجلسة",
    "🖨 Print": "🖨 طباعة",
    "Dosage": "الجرعة",
    "Notes (e.g. pain ≤ 3/10)": "ملاحظات (مثلاً: الألم ≤ 3/10)",
    "No exercises yet.": "لا توجد تمارين بعد.",
    "Browse the exercise library →": "تصفّح مكتبة التمارين ←",

    // Settings
    "Settings": "الإعدادات",
    "🌐 Language": "🌐 اللغة",
    "Choose the app's language. Arabic books are summarised and read aloud in Arabic, and the AI tutor answers in Arabic. The built-in exercises and conditions are in English for now.": "اختر لغة التطبيق. تُلخَّص الكتب العربية وتُقرأ بصوت عربي، ويجيب المعلم الذكي بالعربية. التمارين والحالات المضمّنة متوفرة بالإنجليزية حالياً.",
    "🔊 Audio narration": "🔊 القراءة الصوتية",
    "Device voice (free, works offline)": "صوت الجهاز (مجاني ويعمل دون اتصال)",
    "ElevenLabs (natural voices)": "ElevenLabs (أصوات طبيعية)",
    "Voice": "الصوت",
    "English voice": "الصوت الإنجليزي",
    "Arabic voice": "الصوت العربي",
    "Default": "الافتراضي",
    "Automatic": "تلقائي",
    "Arabic text is read with the Arabic voice and English text with the English voice.": "يُقرأ النص العربي بالصوت العربي والنص الإنجليزي بالصوت الإنجليزي.",
    "No Arabic voice found on this device. On iPhone add one in Settings → Accessibility → Spoken Content → Voices → Arabic.": "لا يوجد صوت عربي على هذا الجهاز. على iPhone أضِف صوتاً من الإعدادات ← تسهيلات الاستخدام ← المحتوى المنطوق ← الأصوات ← العربية.",
    "This browser has no built-in voices.": "لا يحتوي هذا المتصفح على أصوات مدمجة.",
    "Paste an API key from <a href=\"https://elevenlabs.io/app/settings/api-keys\" target=\"_blank\" rel=\"noopener\">ElevenLabs → Developers → API keys</a>. The free plan includes 10,000 credits a month, roughly 10–20 minutes of audio. The key is stored only in this browser and sent only to ElevenLabs. Audio you've already heard is saved on this device, so replaying it is free. ElevenLabs voices speak Arabic and English.": "الصق مفتاح API من <a href=\"https://elevenlabs.io/app/settings/api-keys\" target=\"_blank\" rel=\"noopener\">ElevenLabs ← Developers ← API keys</a>. تتضمن الخطة المجانية 10,000 رصيد شهرياً، أي نحو 10–20 دقيقة من الصوت. يُحفظ المفتاح في هذا المتصفح فقط ولا يُرسل إلا إلى ElevenLabs. الصوت الذي استمعت إليه يُحفظ على جهازك، فإعادة تشغيله مجانية. أصوات ElevenLabs تتحدث العربية والإنجليزية.",
    "ElevenLabs API key": "مفتاح ElevenLabs API",
    "Save": "حفظ",
    "Remove": "إزالة",
    "Loading…": "جارٍ التحميل…",
    "Quality": "الجودة",
    "Flash: fast and uses half the credits": "Flash: سريع ويستهلك نصف الرصيد",
    "Multilingual v2: richest, most natural": "Multilingual v2: الأغنى والأكثر طبيعية",
    "Delete saved audio": "حذف الصوت المحفوظ",
    "Test voice": "تجربة الصوت",
    "Welcome to your physical therapy library. Let's learn together.": "مرحباً بك في مكتبة العلاج الطبيعي. لنتعلّم معاً.",
    "Add your ElevenLabs API key to use these voices. Until then the device voice is used.": "أضف مفتاح ElevenLabs لاستخدام هذه الأصوات. حتى ذلك الحين يُستخدم صوت الجهاز.",
    "Saved. Checking the key…": "تم الحفظ. جارٍ التحقق من المفتاح…",
    "Saved. Tap Test voice to hear it.": "تم الحفظ. اضغط «تجربة الصوت» للاستماع.",
    "Key removed.": "تمت إزالة المفتاح.",
    "Key removed. The device voice will be used.": "تمت إزالة المفتاح. سيُستخدم صوت الجهاز.",
    "Saved audio deleted.": "تم حذف الصوت المحفوظ.",
    "✨ AI Tutor (optional)": "✨ المعلم الذكي (اختياري)",
    "The AI tutor uses Claude to explain chapters in depth, produce clinical applications, patient-friendly versions, exam questions and spoken audio lessons, and to answer your questions. Paste a Claude API key from the <a href=\"https://console.anthropic.com/settings/keys\" target=\"_blank\" rel=\"noopener\">Claude Console</a>. It is stored only in this browser and sent only to the Claude API. Usage is billed to your API account.": "يستخدم المعلم الذكي Claude لشرح الفصول بعمق، وإعداد التطبيقات السريرية ونسخ مبسّطة للمرضى وأسئلة امتحانات ودروس صوتية، وللإجابة عن أسئلتك. الصق مفتاح Claude API من <a href=\"https://console.anthropic.com/settings/keys\" target=\"_blank\" rel=\"noopener\">Claude Console</a>. يُحفظ في هذا المتصفح فقط ولا يُرسل إلا إلى Claude API. تُحتسب تكلفة الاستخدام على حسابك.",
    "Saved. Open any chapter → AI Tutor tab.": "تم الحفظ. افتح أي فصل ثم تبويب المعلم الذكي.",
    "🗂 Data": "🗂 البيانات",
    "Your books, progress and programme are stored locally in this browser.": "تُحفظ كتبك وتقدّمك وبرنامجك محلياً في هذا المتصفح.",
    "Reset progress & programme": "إعادة ضبط التقدم والبرنامج",
    "Reset reading progress and your exercise programme?": "هل تريد إعادة ضبط تقدّم القراءة وبرنامج التمارين؟",
    "Reset": "إعادة ضبط",
    "Done": "تم",

    // Spoken labels for Arabic content
    "Point {i}.": "النقطة {i}.",
    " — summary": " — الملخص",
    "Key terms explained": "شرح المصطلحات",
    "No technical glossary terms were found in this chapter.": "لم يُعثر على مصطلحات تقنية في هذا الفصل.",

    // Translating English chapters
    "🌐 Translate to Arabic": "🌐 ترجم إلى العربية",
    "This chapter is in English. Translate the summary, key points and explanation into Arabic; the audio will then be read in Arabic too.": "هذا الفصل بالإنجليزية. ترجم الملخص والنقاط الرئيسية والشرح إلى العربية، وبعدها يُقرأ الصوت بالعربية أيضاً.",
    "Show original (English)": "عرض الأصل (الإنجليزية)",
    "Show Arabic translation": "عرض الترجمة العربية",
    "Translated with Claude.": "تُرجم باستخدام Claude.",
    "Translated on this device.": "تُرجم على هذا الجهاز.",
    "Translated with a free online service; medical terms may be imprecise. For better translations add a Claude API key in Settings.": "تُرجم بخدمة مجانية على الإنترنت؛ قد لا تكون المصطلحات الطبية دقيقة. لترجمة أدق أضف مفتاح Claude API في الإعدادات.",
    "🌐 Translate the full text": "🌐 ترجم النص الكامل",
    "The full text is long: with the free online service this may use up the daily limit.": "النص الكامل طويل: مع الخدمة المجانية قد يستهلك الحد اليومي.",
    "Translating… {p}%": "جارٍ الترجمة… {p}%",
    "Downloading the Arabic translation model… {p}%": "جارٍ تنزيل نموذج الترجمة العربية… {p}%",
    "Translating with Claude…": "جارٍ الترجمة باستخدام Claude…",
    "Translating on this device…": "جارٍ الترجمة على هذا الجهاز…",
    "Translating online…": "جارٍ الترجمة عبر الإنترنت…",
    "The free translation service's daily limit has been reached. Try again tomorrow, use Chrome on a computer, or add a Claude API key in Settings.": "وصلت الخدمة المجانية إلى حدها اليومي. حاول غداً، أو استخدم Chrome على الكمبيوتر، أو أضف مفتاح Claude API في الإعدادات.",
    "Translation failed. Check your internet connection and try again.": "فشلت الترجمة. تحقق من اتصالك بالإنترنت وحاول مجدداً.",
    "Translation came back incomplete.": "وصلت الترجمة ناقصة. حاول مجدداً.",

    // ElevenLabs messages (speech.js)
    "ElevenLabs didn't accept the API key": "لم يقبل ElevenLabs مفتاح API",
    ". Check it in Settings.": ". تحقق منه في الإعدادات.",
    "Your ElevenLabs credits have run out for this month.": "نفد رصيدك في ElevenLabs لهذا الشهر.",
    "ElevenLabs is busy (too many requests). Try again in a moment.": "ElevenLabs مشغول (طلبات كثيرة). حاول بعد قليل.",
    "ElevenLabs error ": "خطأ من ElevenLabs ",
    "Couldn't reach ElevenLabs. Check your internet connection.": "تعذّر الوصول إلى ElevenLabs. تحقق من اتصالك بالإنترنت.",
    " Using the device voice instead.": " سيُستخدم صوت الجهاز بدلاً منه."
  };

  function t(en, vars) { return tIn(lang, en, vars); }
  /* Translate into a given language, e.g. spoken labels that follow the book's language. */
  function tIn(l, en, vars) {
    let s = l === "ar" && Object.prototype.hasOwnProperty.call(AR, en) ? AR[en] : en;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
    return s;
  }

  /* Translate elements marked in index.html: data-i18n (text), data-i18n-title, data-i18n-aria. */
  function applyStatic() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      if (!el.dataset.en) el.dataset.en = el.textContent.trim();
      el.textContent = t(el.dataset.en);
    });
    document.querySelectorAll("[data-i18n-title]").forEach((el) => (el.title = t(el.dataset.i18nTitle)));
    document.querySelectorAll("[data-i18n-aria]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
    const btn = document.getElementById("lang-btn");
    if (btn) { btn.textContent = lang === "ar" ? "English" : "العربية"; btn.lang = lang === "ar" ? "en" : "ar"; }
  }

  function setLang(l) {
    lang = l === "ar" ? "ar" : "en";
    localStorage.setItem(KEY, lang);
    applyStatic();
    window.dispatchEvent(new Event("pt:lang"));
  }

  PT.t = t;
  PT.I18n = { t, tIn, setLang, applyStatic, get lang() { return lang; }, isAr: () => lang === "ar" };
  if (document.readyState !== "loading") applyStatic(); else document.addEventListener("DOMContentLoaded", applyStatic);
})();
