import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";

const root = path.resolve(process.cwd());
const contentDir = path.join(root, "content");
const outputFile = path.join(root, "supabase", "seed.sql");

const courses = [
  {
    slug: "basic",
    title: "BASIC",
    level: "BASIC",
    accent: "#0b3d91",
    sourceFile: "basic.txt",
    description: "Procedura zatrzymania LSPD od zakucia, transportu i celi po zarzuty, grzywnę, GPS oraz raport końcowy."
  },
  {
    slug: "basic-plus",
    title: "BASIC+",
    level: "BASIC+",
    accent: "#3abff8",
    sourceFile: "basicplus.txt",
    description: "Standard Operating Procedures: zasady ogólne, kody radiowe, statusy, priorytety, manewry drogowe i funkcjonowanie jednostki."
  }
];

const BAD_PROMPT_PATTERNS = [
  /które elementy należ[yą] skojarzyć z działem/i,
  /co trzeba zapamiętać z działu/i,
  /co jest najważniejsze w dziale/i,
  /jak nazywa się rozdział/i,
  /który nagłówek/i,
  /co oznacza dział[ „"]/i,
  /z działu „/i
];

function readCourse(course) {
  return fs.readFileSync(path.join(contentDir, course.sourceFile), "utf8").replace(/\r\n/g, "\n");
}

function parseSections(text, marker) {
  const lines = text.split("\n");
  const sections = [];
  for (let index = 0; index < lines.length - 2; index += 1) {
    if (!isMarker(lines[index], marker)) continue;
    const titleIndex = nextNonEmpty(lines, index + 1);
    if (titleIndex < 0 || !lines[titleIndex]) continue;
    const afterTitle = nextNonEmpty(lines, titleIndex + 1);
    if (afterTitle < 0 || !isMarker(lines[afterTitle], marker)) continue;
    const title = clean(lines[titleIndex]);
    if (!isLearningSection(title)) continue;
    let end = lines.length;
    for (let cursor = afterTitle + 1; cursor < lines.length - 2; cursor += 1) {
      if (!isMarker(lines[cursor], marker)) continue;
      const possibleTitle = nextNonEmpty(lines, cursor + 1);
      const possibleClose = nextNonEmpty(lines, possibleTitle + 1);
      if (possibleTitle > -1 && possibleClose > -1 && isMarker(lines[possibleClose], marker) && isLearningSection(clean(lines[possibleTitle]))) {
        end = cursor;
        break;
      }
    }
    const body = cleanBlock(lines.slice(afterTitle + 1, end).join("\n"));
    if (body.length > 40) sections.push({ title, body });
    index = end - 1;
  }
  return sections;
}

function isMarker(line, marker) {
  const trimmed = line.trim();
  return trimmed.length >= 16 && [...trimmed].every((char) => char === marker);
}

function nextNonEmpty(lines, start) {
  for (let index = start; index < lines.length; index += 1) {
    if (lines[index].trim()) return index;
  }
  return -1;
}

function clean(value) {
  return value.replace(/\s+/g, " ").trim();
}

function cleanBlock(value) {
  return value
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isLearningSection(title) {
  if (!title) return false;
  if (/LOS SANTOS|BY:|Kompendium|https?:/i.test(title)) return false;
  return /KROK|ZASADY|SUPERVISOR|KODY|STATUS|CODE|TABELA|MANEWRY|HIERARCHIA|MARKI|SZKOLENIA|WYDZIAŁY|KOD|RADIO|POŚCIG|BROŃ|RAPORT|DOKUMENT|PRZESZUKANIE|MIRANDA|GRZYWNA|GPS|FOTOROBOT|KONTROLA|EKWIPUNEK|DISPATCH|dep|ALARMOWE|PRIORYTET/i.test(title);
}

function slugify(value) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
}

function sentenceSummary(body) {
  const flat = clean(body.replace(/\n/g, " "));
  const sentences = flat.match(/[^.!?]+[.!?]+/g) || [flat];
  return clean(sentences.slice(0, 2).join(" ")).slice(0, 680);
}

function extractHighlights(body) {
  const important = body
    .split("\n")
    .map(clean)
    .filter(Boolean)
    .filter((line) => /!!|OBOWIĄZEK|PAMIĘTAJ|WAŻNE|ZAKAZ|NIE |NATYCHMIAST|TYLKO|maksymalnie|72h|Code 0|KAŻDĄ/i.test(line))
    .map((line) => line.replace(/^[-•]\s*/, ""))
    .slice(0, 5);
  return important.length ? important : body.split("\n").map(clean).filter(Boolean).slice(0, 3);
}

function extractRemember(title, body) {
  const bullets = body
    .split("\n")
    .map(clean)
    .filter((line) => /^[-A-Z0-9.)/]+/.test(line) || line.includes("→") || line.includes("|"))
    .filter((line) => line.length > 8)
    .slice(0, 5);
  return bullets.length ? bullets : [sentenceSummary(body)];
}

function extractSubsections(body) {
  const blocks = body.split(/\n{2,}/).map(cleanBlock).filter((block) => block.length > 20);
  return blocks.slice(0, 6).map((block, index) => {
    const lines = block.split("\n").map(clean).filter(Boolean);
    const first = lines[0] || `Podrozdział ${index + 1}`;
    const title = first.length <= 80 && !first.endsWith(".") ? first : `Podrozdział ${index + 1}`;
    const bodyText = title === first ? lines.slice(1).join("\n") || first : block;
    return { title, body: bodyText };
  });
}

function buildLessonRows(course, sections) {
  return sections.map((section, index) => ({
    courseSlug: course.slug,
    title: section.title,
    slug: slugify(section.title) || `${course.slug}-${index + 1}`,
    orderIndex: index + 1,
    content: section.body,
    highlights: extractHighlights(section.body),
    remember: extractRemember(section.title, section.body),
    summary: sentenceSummary(section.body),
    subsections: extractSubsections(section.body),
    estimatedMinutes: Math.max(4, Math.min(18, Math.ceil(section.body.length / 950)))
  }));
}

/** @typedef {{ id: string, category: string, front: string, back: string, tags: string[], difficulty: number, explanation: string }} KnowledgeFact */

function factId(courseSlug, lessonSlug, front) {
  return `${courseSlug}:${lessonSlug}:${front}`;
}

function isLowQuality(prompt) {
  if (!prompt || prompt.length < 12) return true;
  return BAD_PROMPT_PATTERNS.some((pattern) => pattern.test(prompt));
}

function addFact(bucket, seen, fact) {
  if (!fact.front || !fact.back || fact.front.length < 10 || fact.back.length < 4) return;
  if (isLowQuality(fact.front)) return;
  if (fact.front.toLowerCase() === fact.back.toLowerCase()) return;
  const key = factId(fact.courseSlug, fact.lessonSlug, fact.front);
  if (seen.has(key)) return;
  seen.add(key);
  bucket.push({
    id: key,
    category: fact.category,
    courseSlug: fact.courseSlug,
    lessonSlug: fact.lessonSlug,
    front: fact.front,
    back: fact.back,
    tags: fact.tags,
    difficulty: fact.difficulty ?? 2,
    explanation: fact.explanation || fact.back
  });
}

/**
 * Wyciąga wyłącznie wiedzę merytoryczną z treści lekcji (bez pytań o tytuł działu).
 * @returns {KnowledgeFact[]}
 */
function extractKnowledgeFacts(courseSlug, lessonSlug, body) {
  const facts = [];
  const seen = new Set();
  const lines = body.split("\n");

  const push = (partial) => addFact(facts, seen, { courseSlug, lessonSlug, ...partial });

  // Tabele kodów (10-xx, Status, Code, KOD alarmowy)
  for (const line of lines) {
    if (!line.includes("|")) continue;
    const parts = line.split("|").map(clean).filter(Boolean);
    if (parts.length < 2 || /^-+$/.test(parts[0])) continue;
    const code = parts[0];
    const meaning = parts.slice(1).join(" — ");
    if (meaning.length < 4) continue;

    if (/^10-\d/i.test(code)) {
      push({
        category: "radio_10",
        front: `Co oznacza kod radiowy ${code}?`,
        back: meaning,
        tags: [courseSlug, "kody-radiowe", code],
        difficulty: 2,
        explanation: `Kod ${code} oznacza: ${meaning}.`
      });
      continue;
    }
    if (/^status\s*\d/i.test(code)) {
      const status = code.replace(/\s+/g, " ");
      push({
        category: "status",
        front: `Jakie jest znaczenie ${status}?`,
        back: meaning,
        tags: [courseSlug, "statusy", status],
        difficulty: 2,
        explanation: `${status}: ${meaning}.`
      });
      continue;
    }
    if (/^code\s*\d|^cc\s*5/i.test(code)) {
      push({
        category: "code_priority",
        front: `Co oznacza ${code}?`,
        back: meaning,
        tags: [courseSlug, "code", code],
        difficulty: code.toLowerCase().includes("code 0") ? 1 : 2,
        explanation: `${code} — ${meaning}.`
      });
      continue;
    }
    if (/^kod\s+(zielony|żółty|czerwony|czarny)/i.test(code)) {
      push({
        category: "alarm_code",
        front: `Czym charakteryzuje się ${code} na mieście?`,
        back: meaning,
        tags: [courseSlug, "kody-alarmowe"],
        difficulty: 2,
        explanation: `${code}: ${meaning}.`
      });
    }
  }

  // Definicje manewrów / skrótów (PIT, BOX, RAM…)
  const maneuverBlocks = body.split(/\n{2,}/);
  for (const block of maneuverBlocks) {
    const blockLines = block.split("\n").map(clean).filter(Boolean);
    if (!blockLines.length) continue;
    const head = blockLines[0];
    if (/^(PIT|BOX|STRZAŁKA|RAM|NERUCHOMA BLOKADA)/i.test(head) && blockLines.length > 1) {
      const description = blockLines.slice(1).filter((l) => !/\[Zdjęcie/i.test(l)).join(" ");
      if (description.length > 30) {
        push({
          category: "maneuver",
          front: `Na czym polega manewr ${head.split(/\s/)[0]}?`,
          back: clean(description).slice(0, 420),
          tags: [courseSlug, "manewry", head.split(/\s/)[0].toLowerCase()],
          difficulty: 3,
          explanation: `Manewr ${head}: ${clean(description).slice(0, 200)}…`
        });
      }
    }
  }

  // Zasady z !! i OBOWIĄZEK
  for (const line of lines) {
    const trimmed = clean(line);
    if (!trimmed) continue;

    if (/^!!\s+/i.test(trimmed)) {
      const rule = trimmed.replace(/^!!\s*/i, "");
      push({
        category: "critical_rule",
        front: rule.endsWith("?") ? rule : `Jaka zasada obowiązuje w tej procedurze: ${rule}?`,
        back: rule,
        tags: [courseSlug, "zasady"],
        difficulty: 1,
        explanation: rule
      });
    }

    // Pytania tak/nie w materiale (1.1 Czy można… – NIE)
    const yesNo = trimmed.match(/^(\d+(?:\.\d+)?)\s+(.+?\?)\s*[–-]\s*(TAK|NIE)!?/i);
    if (yesNo) {
      const question = yesNo[2];
      const answer = yesNo[3].toUpperCase() === "TAK";
      push({
        category: "yes_no",
        front: question,
        back: answer ? "Tak." : "Nie.",
        tags: [courseSlug, "procedura"],
        difficulty: 1,
        explanation: `${question} — odpowiedź: ${answer ? "TAK" : "NIE"}.`
      });
    }

    // Kroki procedury (→) — pytanie o treść komunikatu, nie o tytuł działu
    const arrow = trimmed.match(/^→\s*["']?(.+)/);
    if (arrow && arrow[1].length > 12) {
      const step = clean(arrow[1].replace(/^["']|["']$/g, ""));
      if (/Zakuwam|Biorę|Przypinam|Otwieram|Wyciągam|Maska/i.test(step)) {
        push({
          category: "procedure_step",
          front: `Jak brzmi wymagany komunikat lub czynność: „${step.slice(0, 55)}…”?`,
          back: step,
          tags: [courseSlug, "procedura", "komunikat"],
          difficulty: 2,
          explanation: `Obowiązuje komunikat/czynność: ${step}.`
        });
      }
    }

    // Komendy
    const command = trimmed.match(/\/(put|pull|dep|me|do)\b/i);
    if (command) {
      const cmd = `/${command[1].toLowerCase()}`;
      let back = clean(trimmed);
      if (/^\/me\s+/i.test(back)) back = clean(back.replace(/^\/me\s+/i, "Akcja RP: ") + ".");
      if (/^\/do\s+/i.test(back)) back = clean(back.replace(/^\/do\s+/i, "Opis otoczenia: ") + ".");
      if (/put/i.test(cmd) && back.length < 20) back = "Umieszczenie zatrzymanego w radiowozie przy użyciu krótkiego ID.";
      if (/pull/i.test(cmd) && back.length < 20) back = "Wyciągnięcie zatrzymanego z radiowozu przy użyciu krótkiego ID.";
      if (/dep/i.test(cmd) && back.length < 20) back = "Kontakt międzyfrakcyjny — wzór: Do [Frakcja]: [Wiadomość].";
      push({
        category: "command",
        front: `Co oznacza lub do czego służy ${cmd} w tej procedurze?`,
        back,
        tags: [courseSlug, "komendy", cmd],
        difficulty: 2,
        explanation: trimmed
      });
    }

    // Menu G →
    const menu = trimmed.match(/G\s*→\s*([^→\n]+(?:→\s*[^→\n]+)*)/i);
    if (menu && /Frakcyjne|Więcej|Przeszukanie|Aresztuj|mandat|poszukiwania|opask|Legitymacj|mask|Fotorobot|Grzywn/i.test(menu[0])) {
      const action = describeMenuAction(trimmed);
      if (action) {
        push({
          category: "menu",
          front: `Jaką ścieżkę w menu (G) wybierasz, aby ${action}?`,
          back: clean(menu[0]),
          tags: [courseSlug, "tablet"],
          difficulty: 2,
          explanation: trimmed
        });
      }
    }

    // Kroki numerowane (kontrola drogowa, procedury)
    const numbered = trimmed.match(/^(\d+)\.\s+(.+)/);
    if (numbered && numbered[2].length > 15 && /KONTROLA|KROK|patrol|megafon|radiowoz/i.test(body)) {
      const step = clean(numbered[2]);
      push({
        category: "procedure_step",
        front: `Jaki jest krok ${numbered[1]} w tej procedurze?`,
        back: step,
        tags: [courseSlug, "procedura", `krok-${numbered[1]}`],
        difficulty: 2,
        explanation: `Krok ${numbered[1]}: ${step}.`
      });
    }

    // Zasady GPS A–G
    const gpsRule = trimmed.match(/^([A-G])\.\s+(.+)/);
    if (gpsRule && /opask|GPS|grzywn/i.test(body)) {
      push({
        category: "gps",
        front: `Jaka jest zasada opaski GPS (${gpsRule[1]})?`,
        back: clean(gpsRule[2]),
        tags: [courseSlug, "gps"],
        difficulty: 2,
        explanation: `${gpsRule[1]}. ${gpsRule[2]}`
      });
    }

    // Liczby i limity operacyjne
    const limits = [
      [/maksymalnie\s+(\d+)\s+razy/i, (m) => `Ile razy maksymalnie można przedstawić Prawo Mirandy?`, (m) => `${m[1]} razy.`],
      [/(\d+)\s*godzin/i, (m) => `Ile czasu ma zatrzymany na spłatę opaski GPS?`, (m) => `${m[1]} godzin.`],
      [/(\d+)\s*miesięcy\s+aresztu/i, (m) => `Ile miesięcy aresztu grozi przy braku spłaty opaski GPS?`, (m) => `${m[1]} miesięcy.`],
      [/maks\.\s*(\d+)\s*miesięcy/i, (m) => `Jaki jest maksymalny wyrok miesięcy, który funkcjonariusz może wystawić samodzielnie?`, (m) => `${m[1]} miesięcy.`],
      [/(\d+)\s*=\s*(\d[\d\s]*)\s*\$/i, (m) => `Ile wynosi kaucja za ${m[1]} miesięcy pozbawienia wolności?`, (m) => `${m[2].trim()} $.`],
      [/Dozwolona ilość:\s*(\d+)\s+saszetek/i, (m) => `Jaka jest dozwolona ilość marihuany (saszetki)?`, (m) => `${m[1]} saszetek.`],
      [/Krzak\s*→\s*(\d+)/i, (m) => `Ile saszetek odpowiada jednemu krzakowi marihuany?`, (m) => `${m[1]} saszetek.`],
      [/1\s+gwiazdka\s*=\s*(\d+)\s+miesięcy/i, (m) => `Ile miesięcy odpowiada jedna gwiazdka poszukiwania?`, (m) => `${m[1]} miesięcy.`],
      [/wyrok\s+45-50\s+miesięcy\s*→\s*zawsze\s+([\d\s]+)\s*\$/i, (m) => `Jaka jest kaucja przy wyroku 45–50 miesięcy?`, (m) => `${m[1].trim()} $.`]
    ];
    for (const [pattern, questionFn, answerFn] of limits) {
      const match = trimmed.match(pattern);
      if (match) {
        push({
          category: "numeric",
          front: questionFn(match),
          back: answerFn(match),
          tags: [courseSlug, "limity"],
          difficulty: 2,
          explanation: trimmed
        });
      }
    }

    // Code 0 inline
    if (/Code\s*0/i.test(trimmed) && /natychmiast|życia|funkcjonariusza/i.test(trimmed)) {
      push({
        category: "code_priority",
        front: "Co oznacza Code 0?",
        back: "Natychmiastowe wsparcie — zagrożenie życia funkcjonariusza.",
        tags: [courseSlug, "code-0"],
        difficulty: 1,
        explanation: trimmed
      });
    }

    // Podział kaucji adwokata
    if (/90%\s*→\s*Adwokat/i.test(trimmed)) {
      push({
        category: "procedure",
        front: "Jak dzieli się kaucja prywatnego adwokata?",
        back: "90% adwokat prywatny, 10% funkcjonariusz prowadzący czynności.",
        tags: [courseSlug, "adwokat"],
        difficulty: 2,
        explanation: trimmed
      });
    }

    // Obowiązki SV (pojedyncze punkty)
    if (/^-\s+/.test(line) && body.includes("SuperVisor")) {
      const duty = trimmed.replace(/^-\s+/, "");
      if (duty.length > 20 && duty.length < 200) {
        push({
          category: "supervisor",
          front: `Który obowiązek należy do roli Supervisora: „${duty.slice(0, 60)}…”?`,
          back: duty,
          tags: [courseSlug, "supervisor"],
          difficulty: 2,
          explanation: `Supervisor: ${duty}.`
        });
      }
    }

    // Licencje kontroli drogowej
    const license = trimmed.match(/^(Drive [DM]|CDL [AB])\s*[–-]\s*(.+)/i);
    if (license) {
      push({
        category: "traffic",
        front: `Jakiego pojazdu dotyczy licencja ${license[1]}?`,
        back: clean(license[2]),
        tags: [courseSlug, "kontrola-droogowa"],
        difficulty: 2,
        explanation: `${license[1]} — ${license[2]}.`
      });
    }

    // Priorytety (numerowana lista)
    const priority = trimmed.match(/^(\d+)\.\s+(10-\d+|10-\d+,\s*10-\d+)/);
    if (priority && body.includes("PRIORYTET")) {
      push({
        category: "priority",
        front: `Które kody mają priorytet ${priority[1]} w tabeli priorytetów?`,
        back: priority[2],
        tags: [courseSlug, "priorytety"],
        difficulty: 3,
        explanation: `Priorytet ${priority[1]}: ${priority[2]}.`
      });
    }

    // Wydziały / szkolenia (skróty)
    const dept = trimmed.match(/^([A-Z]{2,5})\s+[–-]\s+(.+)/);
    if (dept && /Wydziały|szkoleń|TD|SWAT|DTU|AIAD|NEGO|EAGLE|SEU/i.test(body + trimmed)) {
      push({
        category: "org",
        front: `Czym zajmuje się wydział/składnik ${dept[1]} w LSPD?`,
        back: clean(dept[2]),
        tags: [courseSlug, "organizacja"],
        difficulty: 2,
        explanation: `${dept[1]}: ${dept[2]}.`
      });
    }

    // Hierarchia frakcji
    const hierarchy = trimmed.match(/^(\d+)\.\s+(.+)/);
    if (hierarchy && body.includes("HIERARCHIA")) {
      push({
        category: "hierarchy",
        front: `Która frakcja zajmuje ${hierarchy[1]}. miejsce w hierarchii STATE?`,
        back: hierarchy[2],
        tags: [courseSlug, "hierarchia"],
        difficulty: 2,
        explanation: `Pozycja ${hierarchy[1]}: ${hierarchy[2]}.`
      });
    }

    // Ekwipunek obowiązkowy
    if (/^-\s+/.test(line) && /WYPOSAŻENIE FUNKCJONARIUSZA/i.test(body)) {
      const item = trimmed.replace(/^-\s+/, "");
      if (item.length > 3 && item.length < 80) {
        push({
          category: "equipment",
          front: `Czy ${item} jest obowiązkowym wyposażeniem funkcjonariusza na służbie?`,
          back: "Tak — należy do obowiązkowego wyposażenia.",
          tags: [courseSlug, "wyposażenie"],
          difficulty: 1,
          explanation: `Obowiązkowe wyposażenie obejmuje m.in.: ${item}.`
        });
      }
    }
  }

  // Miranda — pełna treść jako fakt
  if (/Prawo Mirandy/i.test(body)) {
    push({
      category: "miranda",
      front: "Jakie prawo należy przedstawić zatrzymanemu przed dalszymi czynnościami?",
      back: "Prawo Mirandy — prawo do milczenia, ostrzeżenie o użyciu wypowiedzi w sądzie oraz prawo do adwokata.",
      tags: [courseSlug, "miranda"],
      difficulty: 2,
      explanation: "Zatrzymanemu przedstawiamy Prawo Mirandy podczas transportu lub wcześniej; maksymalnie 2 razy."
    });
  }

  // Przeszukanie — broń GOV
  if (/Broń GOV\/FIB/i.test(body)) {
    push({
      category: "search",
      front: "Co robisz z nielegalną bronią GOV/FIB/LSPD/LSCSD/SANG znalezioną przy zatrzymanym?",
      back: "Czekasz na adwokata lub prokuratora przed wycofaniem — nie dopisujesz zarzutu od razu.",
      tags: [courseSlug, "przeszukanie", "broń"],
      difficulty: 3,
      explanation: "Broń służbowa innej frakcji wymaga obecności adwokata/prokuratora przed wycofaniem."
    });
  }

  // Zatrzymany na celi z adwokatem
  if (/ZATRZYMANEGO NIE ZOSTAWIAMY SAMEGO/i.test(body)) {
    push({
      category: "procedure",
      front: "Czy można zostawić zatrzymanego samego na celi podczas odbioru adwokata?",
      back: "Nie — zatrzymanego nie zostawiamy samego na celi.",
      tags: [courseSlug, "adwokat"],
      difficulty: 1,
      explanation: "Podczas odbioru adwokata jedna osoba z patrolu idzie po niego, zatrzymany nie zostaje sam."
    });
  }

  // Kontrola drogowa — brak rutynowej
  if (/NIE MA CZEGOŚ TAKIEGO JAK RUTYNOWA KONTROLA/i.test(body)) {
    push({
      category: "traffic",
      front: "Czy w LSPD istnieje „rutynowa kontrola drogowa”?",
      back: "Nie — nie ma czegoś takiego jak rutynowa kontrola.",
      tags: [courseSlug, "kontrola-droogowa"],
      difficulty: 1,
      explanation: "Każda kontrola wymaga uzasadnienia — nie wolno maskować jej jako rutynowej."
    });
  }

  // Dispatch
  if (/Patrol bez wpisu/i.test(body)) {
    push({
      category: "dispatch",
      front: "Co grozi patrolowi bez wpisu w dispatchu przed wyjazdem?",
      back: "Wysłanie na komendę i ukaranie.",
      tags: [courseSlug, "dispatch"],
      difficulty: 2,
      explanation: "Przed patrolem wymagane jest uzupełnienie dispatcha w tablecie."
    });
  }

  // Marki — wzór
  if (/Wzór poprawnego marka/i.test(body)) {
    push({
      category: "radio",
      front: "Jaki jest poprawny wzór marka (/mark)?",
      back: "(frakcja) (wiadomość) — krótko i z lokalizacją, bez nadużywania.",
      tags: [courseSlug, "marki"],
      difficulty: 2,
      explanation: "Marki służą do szybkiego przekazania informacji z lokalizacją."
    });
  }

  return facts;
}

function describeMenuAction(line) {
  if (/Aresztuj/i.test(line)) return "aresztować zatrzymanego";
  if (/Grzywn/i.test(line)) return "wypisać grzywnę";
  if (/poszukiwania/i.test(line)) return "ogłosić poszukiwanie";
  if (/dokumenty|licencje/i.test(line)) return "sprawdzić dokumenty i licencje";
  if (/Ekwipunek/i.test(line)) return "sprawdzić ekwipunek zatrzymanego";
  if (/Przeszukanie/i.test(line)) return "przeszukać zatrzymanego";
  if (/mandat/i.test(line)) return "wypisać mandat";
  if (/mask/i.test(line)) return "zdjąć maskę zatrzymanemu";
  if (/Fotorobot/i.test(line)) return "wykonać fotorobot";
  if (/Legitymacj/i.test(line)) return "pokazać legitymację służbową";
  if (/transport/i.test(line)) return "sprawdzić dokument transportowy";
  return null;
}

function shuffle(items) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}

function pickDistractors(fact, pool, count = 3) {
  const sameCategory = pool.filter((item) => item.id !== fact.id && item.category === fact.category);
  const sameCourse = pool.filter((item) => item.id !== fact.id && item.courseSlug === fact.courseSlug);
  const source = sameCategory.length >= count ? sameCategory : sameCourse.length >= count ? sameCourse : pool;
  const wrong = shuffle(source.filter((item) => item.back !== fact.back))
    .map((item) => item.back)
    .filter((back, index, arr) => arr.indexOf(back) === index)
    .slice(0, count);
  while (wrong.length < count) {
    wrong.push(`Inna procedura: ${wrong.length + 1}`);
  }
  return wrong;
}

function makeQuizQuestions(lessonFacts, allFacts) {
  const questions = [];
  const maxPerLesson = Math.min(12, Math.max(4, lessonFacts.length));
  const selected = shuffle(lessonFacts).slice(0, maxPerLesson);

  for (const fact of selected) {
    const prompt = fact.front.endsWith("?") ? fact.front : `${fact.front}?`;
    if (isLowQuality(prompt)) continue;

    const wrong = pickDistractors(fact, allFacts, 3);
    const answers = shuffle([
      { body: fact.back, correct: true },
      ...wrong.map((body) => ({ body, correct: false }))
    ]).slice(0, 4);

    questions.push({
      type: "abcd",
      prompt,
      explanation: fact.explanation,
      answers
    });
  }

  // Pytania Prawda/Fałsz dla faktów tak/nie
  const yesNoFacts = lessonFacts.filter((f) => f.category === "yes_no");
  for (const fact of shuffle(yesNoFacts).slice(0, 2)) {
    const isTrue = /^tak/i.test(fact.back);
    const statement = fact.front.replace(/\?$/, "");
    const prompt = `Prawda czy fałsz: ${statement}`;
    if (isLowQuality(prompt)) continue;
    questions.push({
      type: "true_false",
      prompt,
      explanation: fact.explanation,
      answers: [
        { body: "Prawda", correct: isTrue },
        { body: "Fałsz", correct: !isTrue }
      ]
    });
  }

  return questions.slice(0, 14);
}

function sql(value) {
  if (value === null || value === undefined) return "null";
  return `'${String(value).replaceAll("'", "''")}'`;
}

function json(value) {
  return `${sql(JSON.stringify(value))}::jsonb`;
}

function arraySql(values) {
  if (!values.length) return "'{}'";
  return `array[${values.map(sql).join(", ")}]`;
}

// --- Build data ---

const lessons = [];
const allFacts = [];

for (const course of courses) {
  const marker = course.slug === "basic" ? "-" : "=";
  const sections = parseSections(readCourse(course), marker);
  const courseLessons = buildLessonRows(course, sections);
  lessons.push(...courseLessons);
  for (const lesson of courseLessons) {
    const facts = extractKnowledgeFacts(course.slug, lesson.slug, lesson.content);
    allFacts.push(...facts);
  }
}

const flashcards = allFacts.map((fact) => ({
  courseSlug: fact.courseSlug,
  lessonSlug: fact.lessonSlug,
  front: fact.front,
  back: fact.back,
  tags: fact.tags,
  difficulty: fact.difficulty
}));

const ownerHash = await bcrypt.hash("ziomeczz", 12);
const output = [];
output.push("-- Generated by scripts/build-seed.mjs from content/basic.txt and content/basicplus.txt");
output.push("-- Flashcards and quiz questions are built from substantive knowledge only (no chapter-title trivia).");
output.push("begin;");
output.push(`
insert into public.roles(name, description)
values
  ('Owner', 'Pełny dostęp do platformy, administratorów, logów i statystyk systemowych.'),
  ('Administrator', 'Zarządzanie użytkownikami, treściami szkoleniowymi i wynikami.'),
  ('Instruktor', 'Dostęp instruktorski do kursów, quizów i statystyk grupowych.'),
  ('Użytkownik', 'Dostęp szkoleniowy do lekcji, fiszek, quizów i egzaminów próbnych.')
on conflict (name) do update set description = excluded.description;
`);
output.push(`
insert into public.profiles(login, display_name, password_hash, role_id, is_active)
select 'ziomeczz', 'Owner LSPD', ${sql(ownerHash)}, roles.id, true
from public.roles
where roles.name = 'Owner'
on conflict (login) do update
set role_id = excluded.role_id,
    is_active = true;
`);
output.push(`
delete from public.user_progress;
delete from public.exam_attempts;
delete from public.answers;
delete from public.questions;
delete from public.quizzes;
delete from public.flashcards;
delete from public.lessons;
delete from public.courses;
`);

for (const course of courses) {
  output.push(`
insert into public.courses(slug, title, description, level, accent, source_file)
values (${sql(course.slug)}, ${sql(course.title)}, ${sql(course.description)}, ${sql(course.level)}, ${sql(course.accent)}, ${sql(course.sourceFile)})
on conflict (slug) do update
set title = excluded.title,
    description = excluded.description,
    level = excluded.level,
    accent = excluded.accent,
    source_file = excluded.source_file;
`);
}

for (const lesson of lessons) {
  output.push(`
insert into public.lessons(course_id, title, slug, order_index, content, highlights, remember, summary, subsections, estimated_minutes)
select courses.id, ${sql(lesson.title)}, ${sql(lesson.slug)}, ${lesson.orderIndex}, ${sql(lesson.content)}, ${json(lesson.highlights)}, ${json(lesson.remember)}, ${sql(lesson.summary)}, ${json(lesson.subsections)}, ${lesson.estimatedMinutes}
from public.courses
where courses.slug = ${sql(lesson.courseSlug)}
on conflict (course_id, slug) do update
set title = excluded.title,
    order_index = excluded.order_index,
    content = excluded.content,
    highlights = excluded.highlights,
    remember = excluded.remember,
    summary = excluded.summary,
    subsections = excluded.subsections,
    estimated_minutes = excluded.estimated_minutes;
`);
}

for (const card of flashcards) {
  output.push(`
insert into public.flashcards(course_id, lesson_id, front, back, difficulty, tags)
select courses.id, lessons.id, ${sql(card.front)}, ${sql(card.back)}, ${card.difficulty}, ${arraySql(card.tags)}
from public.courses
join public.lessons on lessons.course_id = courses.id and lessons.slug = ${sql(card.lessonSlug)}
where courses.slug = ${sql(card.courseSlug)};
`);
}

let totalQuizQuestions = 0;

for (const course of courses) {
  const courseLessons = lessons.filter((lesson) => lesson.courseSlug === course.slug);
  for (const lesson of courseLessons) {
    const lessonFacts = allFacts.filter((f) => f.courseSlug === course.slug && f.lessonSlug === lesson.slug);
    const questions = makeQuizQuestions(lessonFacts, allFacts);
    if (!questions.length) continue;

    const quizTitle = `Quiz: ${lesson.title}`;
    output.push(`
with inserted_quiz as (
  insert into public.quizzes(course_id, lesson_id, title, description, kind)
  select courses.id, lessons.id, ${sql(quizTitle)}, ${sql(`Sprawdzenie wiedzy z procedur i zasad LSPD.`)}, 'lesson'
  from public.courses
  join public.lessons on lessons.course_id = courses.id and lessons.slug = ${sql(lesson.slug)}
  where courses.slug = ${sql(course.slug)}
  returning id
)
select id from inserted_quiz;
`);

    questions.forEach((question, qIndex) => {
      totalQuizQuestions += 1;
      output.push(`
with quiz_ref as (
  select quizzes.id
  from public.quizzes
  join public.courses on courses.id = quizzes.course_id
  join public.lessons on lessons.id = quizzes.lesson_id
  where courses.slug = ${sql(course.slug)}
    and lessons.slug = ${sql(lesson.slug)}
    and quizzes.title = ${sql(quizTitle)}
  order by quizzes.created_at desc
  limit 1
), question_ref as (
  insert into public.questions(quiz_id, prompt, type, explanation, order_index)
  select quiz_ref.id, ${sql(question.prompt)}, ${sql(question.type)}, ${sql(question.explanation)}, ${qIndex + 1}
  from quiz_ref
  returning id
)
insert into public.answers(question_id, body, is_correct, order_index)
select question_ref.id, answer.body, answer.is_correct, answer.order_index
from question_ref
cross join (values
${question.answers.map((answer, aIndex) => `  (${sql(answer.body)}, ${answer.correct ? "true" : "false"}, ${aIndex + 1})`).join(",\n")}
) as answer(body, is_correct, order_index);
`);
    });
  }
}

output.push("commit;");
fs.writeFileSync(outputFile, output.join("\n"), "utf8");

const examplesFlashcards = shuffle(flashcards).slice(0, 10);
const examplesQuestions = [];
for (const course of courses) {
  for (const lesson of lessons.filter((l) => l.courseSlug === course.slug)) {
    const lessonFacts = allFacts.filter((f) => f.lessonSlug === lesson.slug);
    for (const q of makeQuizQuestions(lessonFacts, allFacts).slice(0, 2)) {
      examplesQuestions.push(q);
      if (examplesQuestions.length >= 10) break;
    }
    if (examplesQuestions.length >= 10) break;
  }
  if (examplesQuestions.length >= 10) break;
}

console.log(`\n=== Podsumowanie generowania ===`);
console.log(`Lekcje: ${lessons.length}`);
console.log(`Fiszki: ${flashcards.length}`);
console.log(`Pytania quizowe: ${totalQuizQuestions}`);
console.log(`Plik: ${path.relative(root, outputFile)}\n`);
console.log(`--- Przykładowe fiszki (10) ---`);
examplesFlashcards.forEach((card, i) => {
  console.log(`${i + 1}. P: ${card.front}`);
  console.log(`   O: ${card.back.slice(0, 120)}${card.back.length > 120 ? "…" : ""}\n`);
});
console.log(`--- Przykładowe pytania quizowe (10) ---`);
examplesQuestions.slice(0, 10).forEach((q, i) => {
  const correct = q.answers.find((a) => a.correct)?.body;
  console.log(`${i + 1}. ${q.prompt}`);
  console.log(`   Poprawna: ${correct?.slice(0, 100)}${(correct?.length ?? 0) > 100 ? "…" : ""}`);
  console.log(`   Wyjaśnienie: ${q.explanation.slice(0, 100)}…\n`);
});
