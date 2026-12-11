const API = "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/";
const SITE_URL = "https://islamiclight.in/hadith/hadith.html";

const BOOKS = {
  bukhari: {
    name: "সহিহ বুখারী",
    short: "Sahih Bukhari",
    bnEdition: "ben-bukhari",
    arEdition: "ara-bukhari",
    chapters: 97
  },
  muslim: {
    name: "সহিহ মুসলিম",
    short: "Sahih Muslim",
    bnEdition: "ben-muslim",
    arEdition: "ara-muslim",
    chapters: 56
  },
  tirmidhi: {
    name: "জামে' আত-তিরমিযী",
    short: "Sunan At-Tirmidhi",
    bnEdition: "ben-tirmidhi",
    arEdition: "ara-tirmidhi",
    chapters: 46
  },
  nasai: {
    name: "সুনানে নাসায়ী",
    short: "Sunan An-Nasa'i",
    bnEdition: "ben-nasai",
    arEdition: "ara-nasai",
    chapters: 50
  },
  abudawud: {
    name: "সুনানে আবু দাউদ",
    short: "Sunan Abu Dawood",
    bnEdition: "ben-abudawud",
    arEdition: "ara-abudawud",
    chapters: 43
  },
  ibnmajah: {
    name: "সুনানে ইবনে মাজাহ",
    short: "Sunan Ibn Majah",
    bnEdition: "ben-ibnmajah",
    arEdition: "ara-ibnmajah",
    chapters: 37
  }
};

const state = {
  view: "books",
  bookKey: null,
  book: null,
  chapter: null,
  meta: null
};

const booksView = document.getElementById("booksView");
const chaptersView = document.getElementById("chaptersView");
const hadithsView = document.getElementById("hadithsView");
const booksGrid = document.getElementById("booksGrid");
const chaptersGrid = document.getElementById("chaptersGrid");
const hadithList = document.getElementById("hadithList");
const statusBox = document.getElementById("status");
const backBtn = document.getElementById("backBtn");
const breadcrumb = document.getElementById("breadcrumb");
const bookTitle = document.getElementById("bookTitle");
const chapterTitle = document.getElementById("chapterTitle");
const chapterRange = document.getElementById("chapterRange");
const emptyState = document.getElementById("emptyState");
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const scrollTopBtn = document.getElementById("scrollTopBtn");


/* =========================
   STATUS
========================= */

function showStatus(message = "", loading = false) {
  if (!message) {
    statusBox.innerHTML = "";
    return;
  }

  if (loading) {
    statusBox.innerHTML = `
      <div class="loader"></div>
      <div>${escapeHTML(message)}</div>
    `;
  } else {
    statusBox.innerHTML = `
      <div class="error">${escapeHTML(message)}</div>
    `;
  }
}


/* =========================
   ESCAPE HTML
========================= */

function escapeHTML(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}


/* =========================
   BANGLA TO ENGLISH DIGITS
========================= */

function banglaToEnglishDigits(str = "") {
  const banglaDigits = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
  return String(str).replace(/[০-৯]/g, match => banglaDigits[match]);
}


/* =========================
   FETCH JSON WITH TIMEOUT
========================= */

async function getJSON(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, 15000);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      cache: "default"
    });

    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }

    return await response.json();
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error("সময় শেষ হয়ে গেছে");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}


/* =========================
   URL
========================= */

function createHadithUrl(bookKey, id) {
  return `${SITE_URL}?book=${encodeURIComponent(bookKey)}&id=${encodeURIComponent(id)}`;
}

function updateURL(params, replace = false) {
  const url = new URL(window.location.href);
  url.search = "";

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  });

  if (replace) {
    history.replaceState({}, "", url.toString());
  } else {
    history.pushState({}, "", url.toString());
  }
}


/* =========================
   VIEW
========================= */

function showView(view) {
  booksView.hidden = view !== "books";
  chaptersView.hidden = view !== "chapters";
  hadithsView.hidden = view !== "hadiths";

  emptyState.hidden = true;
  state.view = view;
  backBtn.hidden = view === "books";

  if (view === "books") {
    breadcrumb.textContent = "হাদিস গ্রন্থ";
  }

  if (view === "chapters" && state.book) {
    breadcrumb.textContent = state.book.name + " › অধ্যায়";
  }

  if (view === "hadiths" && state.book) {
    breadcrumb.textContent = state.book.name + " › " + (state.chapter?.title || "হাদিস");
  }

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}


/* =========================
   BOOKS
========================= */

function renderBooks() {
  booksGrid.innerHTML = "";

  Object.entries(BOOKS).forEach(([key, book]) => {
    const card = document.createElement("div");
    card.className = "book-card";

    card.innerHTML = `
      <div class="book-icon">📖</div>
      <div class="book-info">
        <h3>${escapeHTML(book.name)}</h3>
        <p>${escapeHTML(book.short)}</p>
      </div>
      <div class="book-arrow">›</div>
    `;

    card.addEventListener("click", () => {
      loadChapters(key, true);
    });

    booksGrid.appendChild(card);
  });
}


/* =========================
   LOAD META (SECTIONS)
========================= */

async function loadMeta(book) {
  try {
    // অধ্যায় তালিকা জানার জন্য ১ম সেকশন লোড করে metadata নেওয়া হচ্ছে
    const data = await getJSON(`${API}${book.bnEdition}/sections/1.json`);
    const sections = data?.metadata?.sections;
    const sectionDetails = data?.metadata?.section_details;

    if (sections && typeof sections === "object") {
      const formattedMeta = {};

      Object.entries(sections).forEach(([num, title]) => {
        if (num === "0" && !title) return; // খালি ০ নম্বর সেকশন বাদ দেওয়া

        const detail = sectionDetails?.[num];
        let range = "";
        if (detail && detail.hadithnumber_first && detail.hadithnumber_last) {
          range = `${detail.hadithnumber_first} - ${detail.hadithnumber_last}`;
        }

        formattedMeta[num] = {
          title: title || `অধ্যায় ${num}`,
          hadis_range: range
        };
      });

      if (Object.keys(formattedMeta).length > 0) {
        return formattedMeta;
      }
    }

    throw new Error("Invalid metadata");
  } catch (error) {
    console.warn("Meta unavailable:", error);
    return null;
  }
}


/* =========================
   CREATE FALLBACK CHAPTERS
========================= */

function createFallbackChapters(book) {
  const result = {};
  for (let i = 1; i <= book.chapters; i++) {
    result[String(i)] = {
      title: `অধ্যায় ${i}`,
      hadis_range: ""
    };
  }
  return result;
}


/* =========================
   LOAD CHAPTERS
========================= */

async function loadChapters(bookKey, pushURL = false) {
  const book = BOOKS[bookKey];
  if (!book) return;

  state.bookKey = bookKey;
  state.book = book;
  state.chapter = null;

  showView("chapters");
  bookTitle.textContent = book.name;
  chaptersGrid.innerHTML = "";

  showStatus("অধ্যায় লোড হচ্ছে...", true);

  if (pushURL) {
    updateURL({ book: bookKey });
  }

  const meta = await loadMeta(book);
  state.meta = meta || createFallbackChapters(book);

  renderChapterList(bookKey, state.meta);
  showStatus("");
}


/* =========================
   RENDER CHAPTERS
========================= */

function renderChapterList(bookKey, meta) {
  chaptersGrid.innerHTML = "";

  const entries = Object.entries(meta).sort(
    (a, b) => (parseInt(a[0], 10) || 0) - (parseInt(b[0], 10) || 0)
  );

  if (!entries.length) {
    showStatus("কোনো অধ্যায় পাওয়া যায়নি।");
    return;
  }

  entries.forEach(([number, data]) => {
    const card = document.createElement("div");
    card.className = "chapter-card";

    const title = data.title || `অধ্যায় ${number}`;
    const range = data.hadis_range || "";

    card.innerHTML = `
      <div class="chapter-number">${escapeHTML(number)}</div>
      <div class="chapter-info">
        <h3>${escapeHTML(title)}</h3>
        <span>${range ? "হাদিস: " + escapeHTML(range) : "অধ্যায় দেখুন"}</span>
      </div>
    `;

    card.addEventListener("click", () => {
      loadHadiths(bookKey, number, title, range, true);
    });

    chaptersGrid.appendChild(card);
  });
}


/* =========================
   MERGE BANGLA & ARABIC
========================= */

function mergeHadithEditions(bnData, arData) {
  const bnList = Array.isArray(bnData?.hadiths) ? bnData.hadiths : [];
  const arList = Array.isArray(arData?.hadiths) ? arData.hadiths : [];

  const arabicMap = new Map();
  arList.forEach(item => {
    if (item && item.hadithnumber !== undefined) {
      arabicMap.set(String(item.hadithnumber), item.text || "");
    }
  });

  return bnList.map(bnItem => {
    const numKey = String(bnItem.hadithnumber);
    const gradeText = Array.isArray(bnItem.grades) && bnItem.grades.length > 0
      ? bnItem.grades.map(g => g.grade).filter(Boolean).join(", ")
      : "";

    return {
      hadith_id: bnItem.hadithnumber,
      arabic: arabicMap.get(numKey) || "",
      bangla: bnItem.text || "",
      grade: gradeText,
      narrator: "",
      note: ""
    };
  });
}


/* =========================
   LOAD HADITHS
========================= */

async function loadHadiths(bookKey, chapterNumber, title, range, pushURL = false) {
  const book = BOOKS[bookKey];
  if (!book) return;

  state.bookKey = bookKey;
  state.book = book;
  state.chapter = {
    number: String(chapterNumber),
    title: title,
    range: range
  };

  showView("hadiths");
  chapterTitle.textContent = title;
  chapterRange.textContent = range ? `হাদিস নম্বর: ${range}` : "";
  hadithList.innerHTML = "";

  showStatus("হাদিস লোড হচ্ছে...", true);

  if (pushURL) {
    updateURL({
      book: bookKey,
      chapter: chapterNumber
    });
  }

  try {
    const bnUrl = `${API}${book.bnEdition}/sections/${chapterNumber}.json`;
    const arUrl = `${API}${book.arEdition}/sections/${chapterNumber}.json`;

    // বাংলা আবশ্যক, আরবি পাওয়া গেলে একসাথে যুক্ত হবে
    const [bnData, arData] = await Promise.all([
      getJSON(bnUrl),
      getJSON(arUrl).catch(() => null)
    ]);

    const hadiths = mergeHadithEditions(bnData, arData);

    if (!hadiths.length) {
      throw new Error("No hadith");
    }

    renderHadiths(hadiths);
    showStatus("");
  } catch (error) {
    console.error("Chapter API Error:", error);
    showStatus("এই অধ্যায়ের হাদিস লোড করা সম্ভব হচ্ছে না। কিছুক্ষণ পরে আবার চেষ্টা করুন।");
  }
}


/* =========================
   SHARE & COPY TEXT
========================= */

function createShareText(hadith, id) {
  const bookName = state.book?.name || "";
  const chapterTitleText = state.chapter?.title || "";
  const narrator = hadith.narrator || "";
  const arabic = hadith.ar || hadith.arabic || "";
  const bangla = hadith.bn || hadith.bangla || "";
  const grade = hadith.grade || "";
  const note = hadith.note || "";

  let text = "";

  if (bookName) {
    text += `${bookName} (হাদিস নং: ${id})\n`;
    if (chapterTitleText) {
      text += `অধ্যায়: ${chapterTitleText}\n`;
    }
    text += "------------------------\n\n";
  } else {
    text += `হাদিস নং: ${id}\n\n`;
  }

  if (narrator) {
    text += "বর্ণনাকারী: " + narrator + "\n\n";
  }

  if (arabic) {
    text += arabic + "\n\n";
  }

  if (bangla) {
    text += bangla + "\n\n";
  }

  if (grade) {
    text += "হাদিসের মান: " + grade + "\n\n";
  }

  if (note) {
    text += "নোট: " + note + "\n\n";
  }

  text += createHadithUrl(state.bookKey, id);

  return text.trim();
}


/* =========================
   RENDER HADITH
========================= */

function renderHadiths(items) {
  hadithList.innerHTML = "";

  if (!items || !items.length) {
    emptyState.hidden = false;
    return;
  }

  const processedHadiths = items.map((hadith, index) => {
    const rawId = hadith.hadith_id ?? hadith.id ?? (index + 1);
    return {
      raw: hadith,
      id: rawId,
      numericId: parseFloat(banglaToEnglishDigits(rawId)) || 0
    };
  });

  processedHadiths.sort((a, b) => a.numericId - b.numericId);

  processedHadiths.forEach(({ raw: hadith, id }) => {
    const narrator = hadith.narrator || "";
    const arabic = hadith.ar || hadith.arabic || "";
    const bangla = hadith.bn || hadith.bangla || "";
    const grade = hadith.grade || "";
    const note = hadith.note || "";

    const card = document.createElement("article");
    card.className = "hadith-card";

    card.innerHTML = `
      <div class="hadith-head">
        <span class="hadith-number">হাদিস নং: ${escapeHTML(id)}</span>
        ${grade ? `<span class="hadith-grade">${escapeHTML(grade)}</span>` : ""}
      </div>

      <div class="hadith-body">
        ${arabic ? `<div class="arabic-text">${escapeHTML(arabic)}</div>` : ""}
        ${narrator ? `<div class="narrator">বর্ণনাকারী: ${escapeHTML(narrator)}</div>` : ""}
        <div class="bangla-text">${escapeHTML(bangla)}</div>
        ${note ? `<div class="note"><strong>নোট:</strong> ${escapeHTML(note)}</div>` : ""}

        <div class="hadith-actions">
          <button class="action-btn copy-btn" type="button">কপি</button>
          <button class="action-btn share-btn" type="button">শেয়ার</button>
        </div>
      </div>
    `;

    const copyBtn = card.querySelector(".copy-btn");
    const shareBtn = card.querySelector(".share-btn");
    const shareText = createShareText(hadith, id);

    /* COPY */
    copyBtn.addEventListener("click", async () => {
      try {
        await copyText(shareText);
        copyBtn.textContent = "কপি হয়েছে ✓";
        setTimeout(() => {
          copyBtn.textContent = "কপি";
        }, 1800);
      } catch (error) {
        console.error(error);
        copyBtn.textContent = "কপি করা যায়নি";
        setTimeout(() => {
          copyBtn.textContent = "কপি";
        }, 1800);
      }
    });

    /* SHARE */
    shareBtn.addEventListener("click", async () => {
      try {
        if (navigator.share) {
          await navigator.share({
            title: `${state.book.name} - হাদিস ${id}`,
            text: shareText
          });
        } else {
          await copyText(shareText);
          shareBtn.textContent = "লিংকসহ কপি হয়েছে ✓";
          setTimeout(() => {
            shareBtn.textContent = "শেয়ার";
          }, 2000);
        }
      } catch (error) {
        console.log("Share cancelled");
      }
    });

    hadithList.appendChild(card);
  });
}


/* =========================
   COPY FALLBACK
========================= */

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";

  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();

  const success = document.execCommand("copy");
  document.body.removeChild(textarea);

  if (!success) {
    throw new Error("Copy failed");
  }
}


/* =========================
   FETCH SINGLE HADITH
========================= */

async function fetchSingleHadith(book, id) {
  const bnUrl = `${API}${book.bnEdition}/${id}.json`;
  const arUrl = `${API}${book.arEdition}/${id}.json`;

  const [bnData, arData] = await Promise.all([
    getJSON(bnUrl),
    getJSON(arUrl).catch(() => null)
  ]);

  const bnItem = Array.isArray(bnData?.hadiths) ? bnData.hadiths[0] : null;
  const arItem = Array.isArray(arData?.hadiths) ? arData.hadiths[0] : null;

  if (!bnItem) {
    throw new Error("Hadith not found");
  }

  const gradeText = Array.isArray(bnItem.grades) && bnItem.grades.length > 0
    ? bnItem.grades.map(g => g.grade).filter(Boolean).join(", ")
    : "";

  return {
    hadith: {
      hadith_id: bnItem.hadithnumber || id,
      arabic: arItem?.text || "",
      bangla: bnItem.text || "",
      grade: gradeText,
      narrator: "",
      note: ""
    },
    sectionNumber: bnItem.reference?.book
  };
}


/* =========================
   SEARCH
========================= */

async function searchHadith() {
  const rawValue = searchInput.value.trim();

  if (!rawValue) {
    searchInput.focus();
    return;
  }

  if (!state.bookKey) {
    showStatus("প্রথমে একটি হাদিস গ্রন্থ নির্বাচন করুন।");
    return;
  }

  const value = banglaToEnglishDigits(rawValue);
  const id = parseInt(value, 10);

  if (!Number.isInteger(id) || id < 1) {
    showStatus("সঠিক হাদিস নম্বর লিখুন।");
    return;
  }

  showView("hadiths");
  hadithList.innerHTML = "";
  showStatus("হাদিস খোঁজা হচ্ছে...", true);

  updateURL({
    book: state.bookKey,
    id: id
  });

  try {
    const { hadith, sectionNumber } = await fetchSingleHadith(state.book, id);

    if (sectionNumber !== undefined && state.meta?.[sectionNumber]) {
      const chapterData = state.meta[sectionNumber];
      state.chapter = {
        number: String(sectionNumber),
        title: chapterData.title,
        range: chapterData.hadis_range
      };
      chapterTitle.textContent = chapterData.title;
      chapterRange.textContent = chapterData.hadis_range ? `হাদিস নম্বর: ${chapterData.hadis_range}` : "";
      breadcrumb.textContent = `${state.book.name} › ${chapterData.title}`;
    } else {
      state.chapter = null;
      chapterTitle.textContent = `হাদিস ${hadith.hadith_id}`;
      chapterRange.textContent = "";
      breadcrumb.textContent = `${state.book.name} › হাদিস ${hadith.hadith_id}`;
    }

    renderHadiths([hadith]);
    showStatus("");
  } catch (error) {
    console.error("Search Error:", error);
    showStatus("এই নম্বরের হাদিস পাওয়া যায়নি। হাদিস নম্বরটি সঠিক কিনা দেখুন।");
  }
}


/* =========================
   DIRECT HADITH
========================= */

async function openHadithFromURL(bookKey, hadithId) {
  const book = BOOKS[bookKey];
  if (!book) return;

  state.bookKey = bookKey;
  state.book = book;

  const normalizedHadithId = banglaToEnglishDigits(hadithId);
  state.meta = await loadMeta(book);

  showView("hadiths");
  hadithList.innerHTML = "";
  showStatus("হাদিস লোড হচ্ছে...", true);

  try {
    const { hadith, sectionNumber } = await fetchSingleHadith(book, normalizedHadithId);
    const realId = hadith.hadith_id || normalizedHadithId;

    if (sectionNumber && state.meta && state.meta[sectionNumber]) {
      const chapter = state.meta[sectionNumber];
      state.chapter = {
        number: String(sectionNumber),
        title: chapter.title,
        range: chapter.hadis_range
      };
      chapterTitle.textContent = chapter.title;
      chapterRange.textContent = chapter.hadis_range ? `হাদিস নম্বর: ${chapter.hadis_range}` : "";
      breadcrumb.textContent = `${book.name} › ${chapter.title}`;
    } else {
      state.chapter = null;
      chapterTitle.textContent = "হাদিস " + realId;
      chapterRange.textContent = "";
      breadcrumb.textContent = `${book.name} › হাদিস ${realId}`;
    }

    renderHadiths([hadith]);
    showStatus("");
  } catch (error) {
    console.error("Direct Hadith Error:", error);
    showStatus("এই হাদিসটি পাওয়া যায়নি। লিংকটি সঠিক কিনা দেখুন।");
  }
}


/* =========================
   DIRECT CHAPTER
========================= */

async function openChapterFromURL(bookKey, chapterNumber) {
  const book = BOOKS[bookKey];
  if (!book) return;

  state.bookKey = bookKey;
  state.book = book;

  state.meta = await loadMeta(book);
  if (!state.meta) {
    state.meta = createFallbackChapters(book);
  }

  const normalizedChapterNumber = banglaToEnglishDigits(chapterNumber);
  const chapter = state.meta[String(normalizedChapterNumber)];

  const title = chapter?.title || `অধ্যায় ${normalizedChapterNumber}`;
  const range = chapter?.hadis_range || "";

  await loadHadiths(bookKey, normalizedChapterNumber, title, range, false);
}


/* =========================
   OPEN FROM URL
========================= */

async function openFromURL() {
  const params = new URLSearchParams(window.location.search);
  const bookKey = params.get("book");
  const hadithId = params.get("id");
  const chapterNumber = params.get("chapter");

  if (!bookKey || !BOOKS[bookKey]) {
    state.bookKey = null;
    state.book = null;
    state.chapter = null;

    showView("books");
    renderBooks();
    return;
  }

  if (hadithId) {
    await openHadithFromURL(bookKey, hadithId);
    return;
  }

  if (chapterNumber) {
    await openChapterFromURL(bookKey, chapterNumber);
    return;
  }

  await loadChapters(bookKey, false);
}


/* =========================
   BACK BUTTON
========================= */

backBtn.addEventListener("click", () => {
  if (state.view === "hadiths") {
    if (state.bookKey) {
      updateURL({ book: state.bookKey });
      loadChapters(state.bookKey, false);
    }
    return;
  }

  if (state.view === "chapters") {
    history.pushState({}, "", SITE_URL);
    state.bookKey = null;
    state.book = null;
    state.chapter = null;
    state.meta = null;

    showView("books");
    renderBooks();
  }
});


/* =========================
   SEARCH BUTTON & ENTER
========================= */

searchBtn.addEventListener("click", searchHadith);

searchInput.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    searchHadith();
  }
});


/* =========================
   BROWSER BACK/FORWARD
========================= */

window.addEventListener("popstate", () => {
  openFromURL();
});


/* =========================
   SCROLL
========================= */

window.addEventListener("scroll", () => {
  scrollTopBtn.style.display = window.scrollY > 400 ? "block" : "none";
});

scrollTopBtn.addEventListener("click", () => {
  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
});


/* =========================
   START
========================= */

renderBooks();
openFromURL();
