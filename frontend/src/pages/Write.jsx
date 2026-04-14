import { useEffect, useMemo, useRef, useState } from "react";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import { getJson, postJson, uploadArticleImage } from "../api.js";

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function cleanHtmlForSave(html) {
  if (!html) return "";
  let cleaned = html;
  // Rich-text copy/paste often adds noisy attributes that increase payload size.
  cleaned = cleaned.replace(/\sstyle="[^"]*"/gi, "");
  cleaned = cleaned.replace(/\sclass="[^"]*"/gi, "");
  cleaned = cleaned.replace(/\sdata-[a-z0-9-]+="[^"]*"/gi, "");
  cleaned = cleaned.replace(/\saria-[a-z0-9-]+="[^"]*"/gi, "");
  cleaned = cleaned.replace(/\sdir="[^"]*"/gi, "");
  cleaned = cleaned.replace(/\srole="[^"]*"/gi, "");
  cleaned = cleaned.replace(/\s+/g, " ").trim();
  return cleaned;
}

function containsBase64Media(html) {
  return /<(img|video|source)[^>]+src="data:/i.test(html || "");
}

export default function Write() {
  const [topic, setTopic] = useState("");
  const [title, setTitle] = useState("");
  const [annotation, setAnnotation] = useState("");
  const [editorHtml, setEditorHtml] = useState("");
  const [status, setStatus] = useState("");
  const [articleId, setArticleId] = useState(null);
  const [lastSources, setLastSources] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [opinionText, setOpinionText] = useState("");
  const [opinionSources, setOpinionSources] = useState([]);
  const [imradData, setImradData] = useState(null);
  const [keywords, setKeywords] = useState([]);
  const [showKeywords, setShowKeywords] = useState(false);
  const [health, setHealth] = useState(null);
  const [attachmentUrl, setAttachmentUrl] = useState(null);
  const [attachmentUploading, setAttachmentUploading] = useState(false);
  const fileInputRef = useRef(null);
  const pasteZoneRef = useRef(null);

  const quillModules = useMemo(
    () => ({
      toolbar: [
        [{ header: [1, 2, 3, false] }, { font: [] }, { size: [] }],
        ["bold", "italic", "underline", "strike", "blockquote", "code-block"],
        [{ color: [] }, { background: [] }],
        [{ script: "sub" }, { script: "super" }],
        [{ list: "ordered" }, { list: "bullet" }, { indent: "-1" }, { indent: "+1" }],
        [{ align: [] }, { direction: "rtl" }],
        ["link", "formula"],
        ["clean"],
      ],
      clipboard: {
        matchVisual: false,
      },
    }),
    []
  );

  useEffect(() => {
    getJson("/ai/health/")
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  const processImageFile = async (file) => {
    if (!file || !file.type.startsWith("image/")) return;
    setAttachmentUploading(true);
    try {
      const data = await uploadArticleImage(file);
      setAttachmentUrl(data.url || null);
      setStatus("Rasm yuklandi — saqlashda matn oxiriga qo'shiladi.");
    } catch (e) {
      setStatus("Rasm yuklashda xato: " + e.message);
    } finally {
      setAttachmentUploading(false);
    }
  };

  const onPasteZonePaste = (e) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf("image") !== -1) {
        e.preventDefault();
        const file = items[i].getAsFile();
        if (file) {
          void processImageFile(file);
        }
        break;
      }
    }
  };

  const onFilePick = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) void processImageFile(file);
  };

  const clearAttachment = () => {
    setAttachmentUrl(null);
    setStatus("Rasm olib tashlandi.");
  };

  const onAnnot = async () => {
    if (!topic.trim()) return setStatus("Mavzuni kiriting.");
    setStatus("Yuklanmoqda...");
    try {
      const data = await postJson(
        "/ai/annotations/",
        { topic: topic.trim() },
        150000
      );
      setSuggestions(data.suggestions || []);
      setStatus("Tayyor.");
    } catch (e) {
      setStatus("Xato: " + e.message);
    }
  };

  const onOpinion = async () => {
    if (!topic.trim()) return setStatus("Mavzuni kiriting.");
    setStatus("Yuklanmoqda...");
    try {
      const data = await postJson(
        "/ai/topic-opinion/",
        { topic: topic.trim() },
        180000
      );
      setOpinionText(data.opinion || "");
      setOpinionSources(data.sources || []);
      setLastSources(data.sources || []);
      setStatus("Tayyor.");
    } catch (e) {
      setStatus("Xato: " + e.message);
    }
  };

  const onSave = async () => {
    const t = topic.trim();
    const tl = title.trim();
    let content = cleanHtmlForSave(editorHtml.trim());
    if (!t || !tl || !content)
      return setStatus("Mavzu, sarlavha va matn to'ldirilishi kerak.");
    if (containsBase64Media(content)) {
      return setStatus(
        "Saqlash sekin bo'lishi mumkin: matnda base64 rasm/video bor. Pastdagi rasm blokidan yuklang yoki matndan olib tashlang."
      );
    }
    if (attachmentUrl && !content.includes(attachmentUrl)) {
      content = `${content}<p><img src="${attachmentUrl}" alt="" /></p>`;
    }
    const payload = {
      topic: t,
      title: tl,
      content,
      status: "submitted",
      annotations: annotation.trim() ? [annotation.trim()] : [],
      sources: lastSources,
    };
    const payloadSize = new TextEncoder().encode(JSON.stringify(payload)).length;
    const startedAt = performance.now();
    setStatus(`Saqlanmoqda... (${formatBytes(payloadSize)})`);
    try {
      const data = await postJson("/articles/", payload, 60000);
      const tookMs = Math.round(performance.now() - startedAt);
      setArticleId(data.id);
      setStatus(`Saqlandi. (${formatBytes(payloadSize)}, ${tookMs} ms)`);
    } catch (e) {
      setStatus("Xato: " + e.message);
    }
  };

  const onImrad = async () => {
    if (!articleId) return setStatus("Avval saqlang.");
    setStatus("IMRAD tahlil yuklanmoqda...");
    try {
      const data = await postJson(
        "/ai/imrad-edit/",
        { article_id: articleId },
        180000
      );
      setImradData(data);
      setStatus("IMRAD tayyor.");
    } catch (e) {
      setStatus("Xato: " + e.message);
    }
  };

  const onKeywords = async () => {
    if (!articleId) return setStatus("Avval saqlang.");
    try {
      const data = await postJson(
        "/ai/keywords/",
        { article_id: articleId },
        120000
      );
      setKeywords(data.keywords || []);
      setShowKeywords(true);
      setStatus("Kalit so'zlar tayyor.");
    } catch (e) {
      setStatus("Xato: " + e.message);
    }
  };

  const applyRevised = () => {
    if (imradData?.revised_content) {
      setEditorHtml(imradData.revised_content);
      setStatus("Tahrir matni editorga yuklandi.");
    }
  };

  const aiLabel =
    health?.gemini_model && health?.ai_provider === "gemini"
      ? `Google Gemini — ${health.gemini_model}`
      : health?.ai_provider === "ollama"
        ? "Ollama"
        : "Gemini";

  const completionScore = [
    topic.trim() ? 1 : 0,
    title.trim() ? 1 : 0,
    annotation.trim() ? 1 : 0,
    editorHtml.trim() ? 1 : 0,
  ].reduce((a, b) => a + b, 0);
  const progressPercent = Math.round((completionScore / 4) * 100);

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-indigo-400/20 bg-gradient-to-r from-indigo-600/15 via-slate-900 to-slate-950 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-indigo-300">Maqola Studio</p>
            <h1 className="mt-1 text-2xl font-bold text-white md:text-3xl">
              Goyadan akademik draftgacha
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              AI yordamida annotatsiya, fikr, adabiyot, IMRAD va kalit sozlarni bir oqimda yarating.
            </p>
          </div>
          <div className="min-w-[220px] rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs text-slate-400">Toldirish holati</p>
            <p className="mt-1 text-xl font-semibold text-white">{progressPercent}%</p>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-indigo-500 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-400">AI: {aiLabel}</p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <section className="space-y-4">
        <div className="rounded-3xl border border-white/20 bg-white/10 p-5 backdrop-blur">
          <h2 className="text-xl font-semibold text-white">Maqola yaratish paneli</h2>
          <p className="mt-1 text-xs text-slate-400">
            AI: <span className="text-slate-300">{aiLabel}</span>
            {health?.gemini_api_key_configured === false && (
              <span className="mt-0.5 block text-amber-400/90">
                Kalit topilmadi — .env da GEMINI_API_KEY tekshiring.
              </span>
            )}
            <span className="mt-0.5 block text-slate-500">
              API:{" "}
              <a
                className="text-indigo-300 underline"
                href="/api/ai/health/"
                target="_blank"
                rel="noopener noreferrer"
              >
                /api/ai/health/
              </a>
            </span>
          </p>

          <div className="mt-4 space-y-3">
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              type="text"
              placeholder="Mavzu"
              className="w-full rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
            />
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              type="text"
              placeholder="Maqola sarlavhasi"
              className="w-full rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
            />
            <textarea
              value={annotation}
              onChange={(e) => setAnnotation(e.target.value)}
              rows={4}
              placeholder="Tanlangan annotatsiya"
              className="w-full rounded-lg border border-slate-600 bg-slate-900/80 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
            />
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
            <button
              type="button"
              onClick={onAnnot}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm text-white hover:bg-indigo-500"
            >
              Annotatsiyalar
            </button>
            <button
              type="button"
              onClick={onOpinion}
              className="rounded-xl bg-violet-600 px-4 py-2 text-sm text-white hover:bg-violet-500"
            >
              Fikr va adabiyot
            </button>
            <button
              type="button"
              onClick={onSave}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm text-white hover:bg-emerald-500"
            >
              Saqlash
            </button>
            <button
              type="button"
              onClick={onImrad}
              className="rounded-xl bg-purple-600 px-4 py-2 text-sm text-white hover:bg-purple-500"
            >
              IMRAD
            </button>
            <button
              type="button"
              onClick={onKeywords}
              className="rounded-xl bg-orange-600 px-4 py-2 text-sm text-white hover:bg-orange-500"
            >
              Kalit so&apos;zlar
            </button>
          </div>

          <p className="mt-3 rounded-xl border border-slate-700 bg-slate-900/50 px-3 py-2 text-sm text-slate-300">
            {status || "Jarayon holati shu yerda ko'rinadi."}
          </p>

          {showKeywords && keywords.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {keywords.map((k) => (
                <span
                  key={k}
                  className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-200"
                >
                  {k}
                </span>
              ))}
            </div>
          )}

          {articleId != null && (
            <p className="mt-2 text-sm text-emerald-300">Maqola ID: {articleId}</p>
          )}

          <div className="mt-4 rounded-2xl border border-slate-600 bg-slate-800/80 p-2">
            <ReactQuill
              theme="snow"
              value={editorHtml}
              onChange={setEditorHtml}
              modules={quillModules}
              className="text-slate-100"
            />
          </div>
        </div>
      </section>

      <aside className="space-y-4">
        <div className="rounded-3xl border border-white/20 bg-white/10 p-4">
          <h3 className="text-sm font-semibold text-white">
            Annotatsiya variantlari
          </h3>
          <div className="mt-3 space-y-2">
            {suggestions.map((t, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setAnnotation(t)}
                className="w-full rounded-xl border border-slate-600 bg-slate-900/80 p-3 text-left text-xs text-slate-200 hover:border-indigo-500/50"
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-white/20 bg-white/10 p-4">
          <h3 className="text-sm font-semibold text-white">AI fikr va adabiyot</h3>
          <div className="mt-3 space-y-3 text-sm text-slate-300">
            {opinionText && (
              <p className="whitespace-pre-wrap">{opinionText}</p>
            )}
            {opinionSources.length > 0 && (
              <ul className="list-disc pl-5">
                {opinionSources.map((s, i) => (
                  <li key={i}>
                    {s.title} ({s.year || "—"})
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-white/20 bg-white/10 p-4">
          <h3 className="text-sm font-semibold text-white">IMRAD tahlil (AI)</h3>
          {imradData && (
            <>
              <p className="mt-1 text-xs text-slate-500">
                {imradData.source ? `Manba: ${imradData.source}` : ""}
              </p>
              <div className="mt-3 space-y-2 text-xs text-slate-300">
                {[
                  ["Kirish", imradData.introduction],
                  ["Metodlar", imradData.methods],
                  ["Natijalar", imradData.results],
                  ["Muhokama", imradData.discussion],
                ].map(([label, text]) => (
                  <div
                    key={label}
                    className="rounded-lg border border-slate-600/80 bg-slate-900/50 p-2"
                  >
                    <strong className="text-slate-200">{label}</strong>
                    <p className="mt-1 whitespace-pre-wrap">{text || ""}</p>
                  </div>
                ))}
                {imradData.revised_content && (
                  <>
                    <p className="text-slate-500">
                      Tahrir matnini editorga qo&apos;llash:
                    </p>
                    <button
                      type="button"
                      onClick={applyRevised}
                      className="rounded-lg bg-slate-700 px-3 py-1.5 text-slate-100 hover:bg-slate-600"
                    >
                      Tahrir matnini editorga qo&apos;llash
                    </button>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </aside>
      </div>

      <section className="rounded-3xl border border-slate-600/80 bg-slate-900/40 p-5">
        <h2 className="text-lg font-semibold text-white">Rasm yuklash (ixtiyoriy)</h2>
        <p className="mt-1 text-xs text-slate-400">
          Faqat bitta rasm: bu yerga fokus qilib nusxa qo&apos;yish (Ctrl+V) yoki fayl tanlang. Yangi rasm avvalgisini almashtiradi.
          Saqlashda rasm matn oxiriga qo&apos;shiladi.
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          className="hidden"
          onChange={onFilePick}
        />
        <div className="mt-4 flex flex-wrap items-start gap-4">
          <div
            ref={pasteZoneRef}
            role="button"
            tabIndex={0}
            onClick={() => pasteZoneRef.current?.focus()}
            onPaste={onPasteZonePaste}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") e.preventDefault();
            }}
            className="flex min-h-[140px] min-w-[220px] flex-1 cursor-text flex-col rounded-2xl border-2 border-dashed border-slate-600 bg-slate-950/50 px-4 py-3 text-sm text-slate-400 outline-none ring-indigo-500/0 transition focus:border-indigo-500/60 focus:ring-2 focus:ring-indigo-500/30"
          >
            <span className="text-slate-300">Bu yerga bosing va rasmni nusxa qo&apos;ying</span>
            <span className="mt-2 text-xs text-slate-500">(faqat 1 ta rasm)</span>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={attachmentUploading}
              className="rounded-xl border border-slate-600 bg-slate-800 px-4 py-2 text-sm text-slate-100 hover:bg-slate-700 disabled:opacity-50"
            >
              {attachmentUploading ? "Yuklanmoqda..." : "Fayldan tanlash"}
            </button>
            {attachmentUrl && (
              <button
                type="button"
                onClick={clearAttachment}
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm text-rose-200 hover:bg-rose-500/20"
              >
                Rasmni olib tashlash
              </button>
            )}
          </div>
          {attachmentUrl && (
            <div className="max-w-xs shrink-0 overflow-hidden rounded-xl border border-slate-600 bg-slate-950/80 p-2">
              <img src={attachmentUrl} alt="" className="max-h-40 w-auto max-w-full object-contain" />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
