# PT Library: Physical Therapy Learning App

A browser-based physical therapy library that **explains any book** and includes an **exercise library** and a **differential diagnosis tool**. It has no build step and no server, so you can open it or host it as static files.

## Features

### 📚 Library: explain any book
- Comes with three starter books: low back pain, the shoulder, and knee rehabilitation.
- **Add your own books:** upload a PDF, TXT, Markdown or HTML file, drag and drop a file, or paste text. Lines like "Chapter 1", "Part 2" or "Section 3" are detected as chapters. Text without headings is split into parts of about 1,500 words.
- For every chapter, the app produces these offline (no AI needed):
  - **Summary:** the chapter's most important sentences, with the main topics.
  - **Key points:** the recommendations and key facts.
  - **Explanation:** a plain-language glossary of the technical terms the chapter uses. Terms are also underlined in the text, and hovering shows their meaning.
  - **Quiz:** fill-in-the-blank questions with checking.
  - **Exercises & Dx:** links to the exercises and conditions the chapter mentions.
  - **Audio:** spoken narration of the summary, key points, term explanations or whole chapter. It has pause, skip and speed controls, and you can choose the voice. By default it uses your device's free built-in voice. For natural-sounding voices, add an [ElevenLabs](https://elevenlabs.io) API key in **Settings → Audio narration**; the free plan covers roughly 10–20 minutes a month. The key stays in your browser, audio you've already heard is saved on your device so replaying it costs nothing, and if ElevenLabs fails the app switches back to the device voice.
- Your reading progress is tracked per chapter.

### ✨ AI Tutor (optional)
Add a Claude API key in **Settings** to get in-depth explanations of any chapter:
*Explain simply*, *Clinical application*, *Patient-friendly*, *Exam revision*, a spoken *Audio lesson*, and free-form questions. The key is stored only in your browser and sent only to the Claude API. Everything else in the app works without a key.

### 🏋️ Exercise library
- 48 exercises covering 9 body regions, each with steps, coaching cues, dosage, precautions and target muscles.
- **Evidence-based:** every exercise states its **purpose**, **why it works**, an **evidence level** (Strong, Moderate or Limited) and key references, such as clinical practice guidelines, Cochrane reviews and RCTs. Exercises supported mainly by expert opinion are labelled "Limited" rather than presented as proven.
- Search, plus filters by region, type and evidence level.
- Audio instructions for each exercise.
- **My Programme:** build a home exercise programme, edit dosages and notes, listen to a guided session, or print it.

### 🩺 Differential diagnosis
- Choose a body region and tick the symptoms and findings. Conditions are ranked by weighted feature matching.
- **Red-flag alerts**, for example cauda equina, fracture, DVT, septic joint or myelopathy.
- For each condition: the supporting findings, what to ask or check next, special tests, management, the guidelines and key studies behind that management, and linked exercises.
- 51 conditions are included.

> ⚠️ **This is an educational tool.** It does not replace assessment by a qualified clinician.


### العربية (Arabic)

- Tap **العربية** in the top bar, or choose a language in **Settings**. The whole interface switches to Arabic with a right-to-left layout, and phones set to Arabic open it in Arabic automatically.
- **Arabic books** are split into chapters (الفصل الأول، الباب 2…), summarised, turned into key points and quizzes, and read aloud with an Arabic voice.
- **Arabic voice:** Arabic text is read with your device's Arabic voice and English text with the English voice. You can pick both in Settings. On iPhone you can add better Arabic voices in Settings → Accessibility → Spoken Content → Voices → Arabic. ElevenLabs voices also speak Arabic.
- **AI tutor:** with the app in Arabic, explanations, exam questions and audio lessons are written in Arabic, even for English books.
- **English books in Arabic:** with the app in Arabic, open an English chapter and tap **🌐 ترجم إلى العربية**. The summary, key points and term explanations are translated, and **🌐 ترجم النص الكامل** in the Full text tab translates the whole chapter. All the 🔊 buttons then read the Arabic version with an Arabic voice, and translations are saved on the device. Translation uses Claude if you've added a key (best for medical terms), otherwise Chrome's built-in on-device translator, otherwise the free MyMemory service (limited to a few thousand characters a day).
- The built-in exercise and condition library is still in English.
## Run it

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` directly also works for most features. To import a PDF, the app needs internet access the first time, because it loads `pdf.js` from a CDN. Scanned PDFs need OCR first.

## Host it free on GitHub Pages

1. On GitHub, open the repository's **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**, pick the branch that has the app (`main` once the pull request is merged), choose the **/ (root)** folder, and click **Save**.
3. After a minute or two the app is live at `https://<your-username>.github.io/<repository-name>/`.

Every push to that branch updates the site automatically. The AI Tutor works on the hosted site.

## Tests

```bash
node --test
```

## Project structure

```
index.html            App shell
css/styles.css        Styles (light and dark mode, print-friendly programme)
js/app.js             Router and views (library, reader, exercises, diagnosis, programme, settings)
js/summarizer.js      Offline summary, key points, keywords, glossary, quiz and chapter detection
js/i18n.js            Interface language (English / Arabic, right-to-left)
js/translate.js       English → Arabic translation of chapters
js/speech.js          Audio narration (device voice or ElevenLabs)
js/importer.js        PDF, TXT and HTML import
js/store.js           IndexedDB and localStorage persistence
js/ai.js              Optional Claude AI tutor (streaming)
js/data/              Exercises, conditions and symptoms, evidence and references, glossary, starter books
```
