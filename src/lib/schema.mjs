import { isLastDayOfMonth, seasonWindow } from './featured.mjs';
import { KIDS, PLACE, RAIN, SLOTS, INTERESTS } from './labels.mjs';
import { GRADES, MAX_PER_GRADE, MAX_TICKETS, countsProblem } from './ichiban.mjs';

const STATUSES = ['preparing', 'review', 'ready'];
const PUBLISHED_STATUSES = ['review', 'ready'];
const EDITIONS = ['metro', 'rural'];
const TEMPLATES = ['A', 'B', 'C', 'D', 'E'];
const CARD_SET_KINDS = ['story', 'topic', 'other'];
const ROUTE_STOPS = ['start', 'stop1', 'end'];
const ROUTE_LEGS = [0, 1];
const VENUE_STOPS = ['meet', 'sit'];
const READ_ALOUD_KEYS = ['label', 'text', 'source'];
const STEP_TOOLS = ['ichiban', 'guide', 'wallpaper'];
const ICHIBAN_COUNT_PROBLEMS = {
  'bad-count': `每一賞要是 0–${MAX_PER_GRADE} 的整數`,
  empty: '加起來至少要有 1 張',
  'too-many': `加起來不能超過 ${MAX_TICKETS} 張`,
};
const ACTIVITY_ID = /^[a-z0-9-]+$/;
const CARD_ID = /^[A-Za-z0-9-]+$/;
const HTTPS_URL = /^https:\/\/[^\s/]+\S*$/;
const FORM_ENTRY = /^entry\.\d+$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ORDER = 22;
const MAX_SAY_CHARS = 45;
const MAX_TODO_TASK_CHARS = 20;
const MAX_THUMBS = 3;
const CITY_WALK_ID = 'city-walk';
const UNNAMED = '(沒有 id)';

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value) => typeof value === 'string' && value.trim() !== '';
const isActivityId = (value) => typeof value === 'string' && ACTIVITY_ID.test(value);
const isCardId = (value) => typeof value === 'string' && CARD_ID.test(value);
const charCount = (text) => [...text].length;
const isCalendarDate = (value) =>
  typeof value === 'string' && ISO_DATE.test(value) && new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);
const ownerOf = (activity) => (isText(activity?.id) ? activity.id : UNNAMED);
const isPublished = (activity) => PUBLISHED_STATUSES.includes(activity?.status);
const cardIdsOf = (set) => new Set(Array.isArray(set?.cards) ? set.cards.map((card) => card?.id) : []);

function createChecker(owner) {
  const errors = [];
  const fail = (path, problem) => {
    errors.push(`${owner}: ${path} ${problem}`);
  };
  const present = (value, path) => {
    if (value === undefined) fail(path, '必填');
    return value !== undefined;
  };
  const passes = (ok, path, problem) => {
    if (!ok) fail(path, problem);
    return ok;
  };
  return {
    errors,
    fail,
    present,
    text: (value, path) => present(value, path) && passes(isText(value), path, '要是有內容的文字'),
    object: (value, path) => present(value, path) && passes(isObject(value), path, '要是物件'),
    oneOf: (value, allowed, path) =>
      present(value, path) && passes(allowed.includes(value), path, `要是 ${allowed.join('、')} 其中之一`),
    list: (value, path, min = 0) =>
      present(value, path) &&
      passes(Array.isArray(value), path, '要是陣列') &&
      passes(value.length >= min, path, `至少要有 ${min} 項`),
  };
}

function checkTextList(check, value, path, min = 0) {
  if (check.list(value, path, min)) value.forEach((item, i) => check.text(item, `${path}[${i}]`));
}

function checkChoiceList(check, value, allowed, path) {
  if (check.list(value, path, 1)) value.forEach((item, i) => check.oneOf(item, allowed, `${path}[${i}]`));
}

function checkTextFields(check, value, path, keys) {
  if (check.object(value, path)) keys.forEach((key) => check.text(value[key], `${path}.${key}`));
}

function checkRows(check, rows, path, keys, min = 0) {
  if (check.list(rows, path, min)) rows.forEach((row, i) => checkTextFields(check, row, `${path}[${i}]`, keys));
}

function checkShortText(check, value, path, maxChars) {
  if (check.text(value, path) && charCount(value) > maxChars) {
    check.fail(path, `超過 ${maxChars} 字（${charCount(value)} 字）`);
  }
}

function checkTodo(check, todo) {
  if (!check.list(todo, 'todo', 1)) return;
  todo.forEach((row, i) => {
    const path = `todo[${i}]`;
    if (!check.object(row, path)) return;
    check.text(row.when, `${path}.when`);
    checkShortText(check, row.task, `${path}.task`, MAX_TODO_TASK_CHARS);
    if (row.detail !== undefined) check.text(row.detail, `${path}.detail`);
  });
}

function checkDate(check, value, path) {
  if (!check.text(value, path)) return false;
  if (isCalendarDate(value)) return true;
  check.fail(path, '要是 YYYY-MM-DD 的日期');
  return false;
}

function checkAvailability(check, availability) {
  if (!check.object(availability, 'availability')) return;
  const fromOk = checkDate(check, availability.from, 'availability.from');
  const toOk = checkDate(check, availability.to, 'availability.to');
  if (fromOk && toOk && availability.to < availability.from) check.fail('availability.to', '不能早於 from');
  if (Array.isArray(availability.label)) checkTextList(check, availability.label, 'availability.label', 1);
  else check.text(availability.label, 'availability.label');
  if (availability.note !== undefined) check.text(availability.note, 'availability.note');
}

function checkExtras(check, extras) {
  if (!check.list(extras, 'extra30')) return;
  extras.forEach((item, i) => {
    const path = `extra30[${i}]`;
    if (!isObject(item)) {
      check.text(item, path);
      return;
    }
    check.text(item.text, `${path}.text`);
    check.text(item.cityWalkRoute, `${path}.cityWalkRoute`);
  });
}

function checkHttpsUrl(check, url, path) {
  if (check.text(url, path) && !HTTPS_URL.test(url)) check.fail(path, '要是 https:// 開頭的網址');
}

function checkSpot(check, spot, path) {
  if (!check.object(spot, path)) return;
  ['name', 'what', 'hours', 'distance'].forEach((key) => check.text(spot[key], `${path}.${key}`));
  if (spot.why !== undefined) check.text(spot.why, `${path}.why`);
  checkHttpsUrl(check, spot.mapsUrl, `${path}.mapsUrl`);
}

function checkSpots(check, spots, path, min) {
  if (check.list(spots, path, min)) spots.forEach((spot, i) => checkSpot(check, spot, `${path}[${i}]`));
}

function checkPlace(check, place, path, firstPathOfId) {
  if (!check.object(place, path)) return;
  if (check.text(place.id, `${path}.id`)) {
    if (!isActivityId(place.id)) check.fail(`${path}.id`, '只能用小寫英文、數字和 -');
    else if (!firstPathOfId.has(place.id)) firstPathOfId.set(place.id, path);
    else check.fail(`${path}.id`, `${place.id} 跟 ${firstPathOfId.get(place.id)} 重複`);
  }
  ['name', 'region', 'address', 'transit'].forEach((key) => check.text(place[key], `${path}.${key}`));
  ['lat', 'lon'].forEach((key) => {
    if (!Number.isFinite(place[key])) check.fail(`${path}.${key}`, '要是數字');
  });
  if (place.area !== undefined) check.text(place.area, `${path}.area`);
  checkSpots(check, place.food, `${path}.food`, 1);
  checkSpots(check, place.walks, `${path}.walks`, 0);
  checkRows(check, place.cityWalks, `${path}.cityWalks`, ['text', 'cityWalkRoute']);
  if (place.notes !== undefined) checkTextList(check, place.notes, `${path}.notes`, 1);
}

function checkVenueLink(check, link, path) {
  if (!check.object(link, path)) return;
  check.text(link.text, `${path}.text`);
  checkHttpsUrl(check, link.url, `${path}.url`);
}

function checkVenues(check, venues) {
  if (!check.object(venues, 'venues')) return;
  check.text(venues.title, 'venues.title');
  check.text(venues.prompt, 'venues.prompt');
  checkTextList(check, venues.intro, 'venues.intro', 1);
  if (venues.locateLabel !== undefined) check.text(venues.locateLabel, 'venues.locateLabel');
  if (Array.isArray(venues.link)) {
    if (check.list(venues.link, 'venues.link', 1)) venues.link.forEach((link, i) => checkVenueLink(check, link, `venues.link[${i}]`));
  } else {
    checkVenueLink(check, venues.link, 'venues.link');
  }
  if (!check.list(venues.places, 'venues.places', 1)) return;
  const firstPathOfId = new Map();
  venues.places.forEach((place, i) => checkPlace(check, place, `venues.places[${i}]`, firstPathOfId));
}

function checkSurvey(check, survey, path) {
  if (survey === null || survey === undefined || !check.object(survey, path)) return;
  checkHttpsUrl(check, survey.url, `${path}.url`);
  if (check.text(survey.activityEntry, `${path}.activityEntry`) && !FORM_ENTRY.test(survey.activityEntry)) {
    check.fail(`${path}.activityEntry`, '要像 entry.123 這樣');
  }
}

function checkSurveys(check, surveys) {
  if (!check.object(surveys, 'surveys')) return;
  checkSurvey(check, surveys.participant, 'surveys.participant');
  checkSurvey(check, surveys.staff, 'surveys.staff');
  checkSurvey(check, surveys.report, 'surveys.report');
}

function checkIdentity(check, activity) {
  if (check.text(activity.id, 'id') && !isActivityId(activity.id)) {
    check.fail('id', '只能用小寫英文、數字和 -');
  }
  check.text(activity.name, 'name');
  check.text(activity.tagline, 'tagline');
  check.oneOf(activity.status, STATUSES, 'status');
  check.oneOf(activity.edition, EDITIONS, 'edition');
  checkChoiceList(check, activity.templates, TEMPLATES, 'templates');
  const { order } = activity;
  if (!(Number.isInteger(order) && order >= 1 && order <= MAX_ORDER)) {
    check.fail('order', `要是 1–${MAX_ORDER} 的整數`);
  }
}

function checkTags(check, tags) {
  if (!check.object(tags, 'tags')) return;
  check.oneOf(tags.kids, Object.keys(KIDS), 'tags.kids');
  check.oneOf(tags.place, Object.keys(PLACE), 'tags.place');
  check.oneOf(tags.rain, Object.keys(RAIN), 'tags.rain');
  checkChoiceList(check, tags.slots, Object.keys(SLOTS), 'tags.slots');
  checkChoiceList(check, tags.interests, Object.keys(INTERESTS), 'tags.interests');
}

function checkRainNote(check, activity) {
  const rain = activity.tags?.rain;
  if (activity.rainNote !== undefined) check.text(activity.rainNote, 'rainNote');
  else if (rain !== undefined && rain !== 'ok') check.fail('rainNote', `必填（tags.rain 是 ${rain}）`);
}

function checkStoryLink(check, card, path, storyCardIds) {
  if (card.storyCard !== undefined && check.text(card.storyCard, `${path}.storyCard`)) {
    if (!storyCardIds.has(card.storyCard)) check.fail(`${path}.storyCard`, `${card.storyCard} 不在故事卡裡`);
  }
  if (card.beforeStory === undefined) return;
  if (card.beforeStory !== true) check.fail(`${path}.beforeStory`, '只能是 true');
  else if (card.storyCard === undefined) check.fail(`${path}.beforeStory`, '要跟 storyCard 一起用');
}

function checkBookGuide(check, guide, path) {
  if (!check.object(guide, path)) return;
  check.text(guide.volume, `${path}.volume`);
  check.text(guide.chapter, `${path}.chapter`);
  if (check.present(guide.page, `${path}.page`) && !(Number.isInteger(guide.page) && guide.page > 0)) {
    check.fail(`${path}.page`, '要是正整數');
  }
  if (check.list(guide.steps, `${path}.steps`, 1)) {
    guide.steps.forEach((step, i) => {
      const stepPath = `${path}.steps[${i}]`;
      if (!check.object(step, stepPath)) return;
      check.text(step.label, `${stepPath}.label`);
      check.text(step.text, `${stepPath}.text`);
      if (typeof step.note !== 'string') check.fail(`${stepPath}.note`, '要是文字（沒有就寫空字串）');
    });
  }
  check.text(guide.duration, `${path}.duration`);
  checkTextList(check, guide.tips, `${path}.tips`, 1);
}

function checkReveal(check, reveal, path) {
  if (!check.object(reveal, path)) return;
  check.text(reveal.lead, `${path}.lead`);
  if (reveal.text !== undefined) check.fail(`${path}.text`, '揭曉不放原文（版權），改用 guide 寫翻書指引');
  checkBookGuide(check, reveal.guide, `${path}.guide`);
}

function checkCard(check, card, path, { isStory, needsQuestionsOrNote, storyCardIds }, firstPathOfCardId) {
  if (!check.object(card, path)) return;
  if (check.text(card.id, `${path}.id`)) {
    if (!isCardId(card.id)) check.fail(`${path}.id`, '只能用英文、數字和 -');
    else if (!firstPathOfCardId.has(card.id)) firstPathOfCardId.set(card.id, path);
    else check.fail(`${path}.id`, `${card.id} 跟 ${firstPathOfCardId.get(card.id)} 重複`);
  }
  check.text(card.title, `${path}.title`);
  if (card.group !== undefined) check.text(card.group, `${path}.group`);
  if (isStory) {
    if (card.text !== undefined) check.fail(`${path}.text`, '故事卡不放原文（版權），改用 guide 寫翻書指引');
    checkBookGuide(check, card.guide, `${path}.guide`);
  } else if (card.text !== undefined) check.text(card.text, `${path}.text`);
  if (isStory || card.source !== undefined) check.text(card.source, `${path}.source`);
  if (card.note !== undefined) checkTextFields(check, card.note, `${path}.note`, ['label', 'text']);
  if (card.reveal !== undefined) checkReveal(check, card.reveal, `${path}.reveal`);
  if (card.forKids !== undefined && card.forKids !== true) check.fail(`${path}.forKids`, '只能是 true');
  checkStoryLink(check, card, path, storyCardIds);
  const needsQuestions = needsQuestionsOrNote && card.note === undefined;
  if (needsQuestions || card.questions !== undefined) checkTextList(check, card.questions, `${path}.questions`, 1);
}

function checkThumbs(check, set, path) {
  if (!check.list(set.thumbs, `${path}.thumbs`)) return;
  if (set.thumbs.length > MAX_THUMBS) check.fail(`${path}.thumbs`, `最多 ${MAX_THUMBS} 個`);
  const ids = cardIdsOf(set);
  set.thumbs.forEach((cardId, i) => {
    if (!ids.has(cardId)) check.fail(`${path}.thumbs[${i}]`, `${cardId} 不在這組卡裡`);
  });
}

function checkCardSets(check, cardSets, published) {
  if (!check.object(cardSets, 'cardSets')) return;
  const firstPathOfCardId = new Map();
  const storyCardIds = new Set(
    Object.values(cardSets)
      .filter((set) => set?.kind === 'story')
      .flatMap((set) => [...cardIdsOf(set)]),
  );
  for (const [key, set] of Object.entries(cardSets)) {
    const path = `cardSets.${key}`;
    if (!check.object(set, path)) continue;
    check.oneOf(set.kind, CARD_SET_KINDS, `${path}.kind`);
    check.text(set.label, `${path}.label`);
    if (check.list(set.cards, `${path}.cards`, 1)) {
      const isStory = set.kind === 'story';
      const rules = { isStory, needsQuestionsOrNote: isStory && published, storyCardIds };
      set.cards.forEach((card, i) => checkCard(check, card, `${path}.cards[${i}]`, rules, firstPathOfCardId));
    }
    if (set.thumbs !== undefined) checkThumbs(check, set, path);
  }
}

function checkStepCards(check, step, path, cardSets) {
  if (step.cards !== undefined && check.list(step.cards, `${path}.cards`, 1)) {
    step.cards.forEach((key, i) => {
      if (!Object.hasOwn(cardSets, key)) check.fail(`${path}.cards[${i}]`, `${key} 不在 cardSets 裡`);
    });
  }
  if (step.cardIds === undefined) return;
  if (!Array.isArray(step.cards)) {
    check.fail(`${path}.cardIds`, '要跟 cards 一起用');
    return;
  }
  if (!check.list(step.cardIds, `${path}.cardIds`, 1)) return;
  const available = new Set(step.cards.flatMap((key) => [...cardIdsOf(cardSets[key])]));
  step.cardIds.forEach((cardId, i) => {
    if (!available.has(cardId)) check.fail(`${path}.cardIds[${i}]`, `${cardId} 不在這一步的卡片組裡`);
  });
}

const usesStoryCards = (step, cardSets) =>
  Array.isArray(step?.cards) && step.cards.some((key) => cardSets[key]?.kind === 'story');

function checkShowStoryQuestions(check, step, path, earlierSteps, cardSets) {
  if (step.showStoryQuestions === undefined) return;
  if (step.showStoryQuestions !== true) check.fail(`${path}.showStoryQuestions`, '只能是 true');
  else if (!earlierSteps.some((earlier) => usesStoryCards(earlier, cardSets))) {
    check.fail(`${path}.showStoryQuestions`, '前面要有一步用到故事卡');
  }
}

function checkReadAloud(check, readAloud, path) {
  if (typeof readAloud === 'string') {
    check.text(readAloud, path);
    return;
  }
  if (!isObject(readAloud)) {
    check.fail(path, '要是文字，或有 text 的物件');
    return;
  }
  Object.keys(readAloud)
    .filter((key) => !READ_ALOUD_KEYS.includes(key))
    .forEach((key) => check.fail(`${path}.${key}`, `只能有 ${READ_ALOUD_KEYS.join('、')}`));
  if (readAloud.label !== undefined) check.text(readAloud.label, `${path}.label`);
  check.text(readAloud.text, `${path}.text`);
  if (readAloud.source !== undefined) check.text(readAloud.source, `${path}.source`);
}

function checkStepTool(check, tool, path, settings) {
  if (tool === undefined || !check.oneOf(tool, STEP_TOOLS, path)) return;
  if (!settings[tool]) check.fail(path, `要先有 ${tool} 設定`);
}

function checkVenueStop(check, venueStop, path, hasVenues) {
  if (venueStop === undefined || !check.oneOf(venueStop, VENUE_STOPS, path)) return;
  if (!hasVenues) check.fail(path, '要先有 venues');
}

function checkStep(check, step, path, { cardSets, toolSettings, hasVenues, noLiveMode, earlierSteps }) {
  if (!check.object(step, path)) return;
  check.text(step.time, `${path}.time`);
  if (step.minutes !== null && !(Number.isInteger(step.minutes) && step.minutes > 0)) {
    check.fail(`${path}.minutes`, '要是正整數，不計時填 null');
  }
  check.text(step.title, `${path}.title`);
  check.text(step.do, `${path}.do`);
  if (!noLiveMode || step.say !== undefined) checkShortText(check, step.say, `${path}.say`, MAX_SAY_CHARS);
  if (step.points !== undefined) checkTextList(check, step.points, `${path}.points`, 1);
  checkStepCards(check, step, path, cardSets);
  if (step.readAloud !== undefined) checkReadAloud(check, step.readAloud, `${path}.readAloud`);
  if (step.routeStop !== undefined) check.oneOf(step.routeStop, ROUTE_STOPS, `${path}.routeStop`);
  if (step.routeLeg !== undefined) check.oneOf(step.routeLeg, ROUTE_LEGS, `${path}.routeLeg`);
  checkShowStoryQuestions(check, step, path, earlierSteps, cardSets);
  checkStepTool(check, step.tool, `${path}.tool`, toolSettings);
  checkVenueStop(check, step.venueStop, `${path}.venueStop`, hasVenues);
}

function checkSteps(check, steps, { cardSets, toolSettings, hasVenues, noLiveMode }) {
  if (!check.list(steps, 'steps', 1)) return;
  const context = { cardSets: isObject(cardSets) ? cardSets : {}, toolSettings, hasVenues, noLiveMode };
  steps.forEach((step, i) => checkStep(check, step, `steps[${i}]`, { ...context, earlierSteps: steps.slice(0, i) }));
}

function checkIchiban(check, ichiban) {
  if (!check.object(ichiban, 'ichiban') || !check.object(ichiban.grades, 'ichiban.grades')) return;
  const { grades } = ichiban;
  const hasExactlyGrades =
    Object.keys(grades).length === GRADES.length && GRADES.every((grade) => Object.hasOwn(grades, grade));
  if (!hasExactlyGrades) {
    check.fail('ichiban.grades', `要剛好是 ${GRADES.join('、')} 這 ${GRADES.length} 個等級`);
    return;
  }
  const problem = countsProblem(grades);
  if (problem !== null) check.fail('ichiban.grades', ICHIBAN_COUNT_PROBLEMS[problem]);
}

const LANTERN_EDGES = ['centreX', 'top', 'bottom', 'width'];

function checkWallpaperScene(check, scene) {
  if (!check.object(scene, 'wallpaper.scene')) return;
  check.text(scene.image, 'wallpaper.scene.image');
  const positive = (value) => Number.isFinite(value) && value > 0;
  if (!positive(scene.quoteTop)) check.fail('wallpaper.scene.quoteTop', '要是大於 0 的數字');
  if (!check.object(scene.lantern, 'wallpaper.scene.lantern')) return;
  for (const edge of LANTERN_EDGES) {
    if (!positive(scene.lantern[edge])) check.fail(`wallpaper.scene.lantern.${edge}`, '要是大於 0 的數字');
  }
}

function checkWallpaper(check, wallpaper) {
  if (!check.object(wallpaper, 'wallpaper')) return;
  check.text(wallpaper.title, 'wallpaper.title');
  checkWallpaperScene(check, wallpaper.scene);
  if (!check.list(wallpaper.quotes, 'wallpaper.quotes', 1)) return;
  wallpaper.quotes.forEach((quote, i) => {
    const path = `wallpaper.quotes[${i}]`;
    if (!check.object(quote, path)) return;
    check.text(quote.text, `${path}.text`);
    check.text(quote.source, `${path}.source`);
  });
}

function checkGuide(check, guide) {
  if (!check.object(guide, 'guide')) return;
  check.text(guide.title, 'guide.title');
  if (guide.intro !== undefined) check.text(guide.intro, 'guide.intro');
  if (!check.list(guide.sections, 'guide.sections', 1)) return;
  guide.sections.forEach((section, i) => {
    const path = `guide.sections[${i}]`;
    if (!check.object(section, path)) return;
    check.text(section.heading, `${path}.heading`);
    checkTextList(check, section.items, `${path}.items`, 1);
  });
}

function checkMoreSections(check, sections) {
  if (!check.list(sections, 'moreSections', 1)) return;
  sections.forEach((section, i) => {
    const path = `moreSections[${i}]`;
    if (!check.object(section, path)) return;
    check.text(section.title, `${path}.title`);
    if (section.intro !== undefined) check.text(section.intro, `${path}.intro`);
    checkTextList(check, section.items, `${path}.items`, 1);
  });
}

function checkCoverCard(check, activity) {
  const cardIds = Object.values(isObject(activity.cardSets) ? activity.cardSets : {}).flatMap((set) => [...cardIdsOf(set)]);
  if (check.text(activity.coverCard, 'coverCard') && !cardIds.includes(activity.coverCard)) {
    check.fail('coverCard', `${activity.coverCard} 不在 cardSets 裡`);
  }
}

function checkPlanFile(check, planFile, id) {
  const expected = `files/${id}-plan.pdf`;
  if (check.text(planFile, 'planFile') && isActivityId(id) && planFile !== expected) {
    check.fail('planFile', `要是 ${expected}`);
  }
}

function cardImageFiles(activityId, cardId, isStory) {
  const base = `cards/${activityId}/${cardId}`;
  const files = [`${base}.webp`, `${base}-thumb.webp`];
  return isStory ? [...files, `${base}-og.jpg`] : files;
}

function checkCardImages(check, activity, fileExists) {
  if (!isActivityId(activity.id) || !isObject(activity.cardSets)) return;
  for (const [key, set] of Object.entries(activity.cardSets)) {
    if (!isObject(set) || !Array.isArray(set.cards)) continue;
    set.cards.forEach((card, i) => {
      if (!isCardId(card?.id)) return;
      for (const file of cardImageFiles(activity.id, card.id, set.kind === 'story')) {
        if (!fileExists(file)) check.fail(`cardSets.${key}.cards[${i}]`, `找不到圖檔 ${file}`);
      }
    });
  }
}

function checkPdfFiles(check, activity, fileExists) {
  const checkExists = (file, path) => {
    if (isText(file) && !fileExists(file)) check.fail(path, `找不到檔案 ${file}`);
  };
  checkExists(activity.planFile, 'planFile');
  checkExists(activity.featuredFile?.file, 'featuredFile');
  if (!Array.isArray(activity.printFiles)) return;
  activity.printFiles.forEach((row, i) => checkExists(row?.file, `printFiles[${i}].file`));
}

export function validateActivity(activity, { fileExists } = {}) {
  const check = createChecker(ownerOf(activity));
  if (!check.object(activity, 'activity')) return check.errors;
  checkIdentity(check, activity);

  const published = isPublished(activity);
  const noLiveMode = activity.noLiveMode === true;
  const shouldCheck = (key) => published || activity[key] !== undefined;

  if (activity.noLiveMode !== undefined && !noLiveMode) check.fail('noLiveMode', '只能是 true');
  if (activity.followUp !== undefined) {
    if (noLiveMode) checkTextFields(check, activity.followUp, 'followUp', ['when', 'staff', 'report']);
    else check.fail('followUp', '只給沒有當天模式的活動用；有當天模式的，問卷和回報表在當天模式最後');
  }

  if (shouldCheck('tags')) checkTags(check, activity.tags);
  checkRainNote(check, activity);
  if (shouldCheck('facts')) checkTextFields(check, activity.facts, 'facts', ['people', 'duration', 'place']);
  if (shouldCheck('todo')) checkTodo(check, activity.todo);
  if (shouldCheck('cardSets')) checkCardSets(check, activity.cardSets, published);
  if (shouldCheck('steps')) {
    checkSteps(check, activity.steps, {
      cardSets: activity.cardSets,
      toolSettings: {
        ichiban: activity.ichiban !== undefined,
        guide: activity.guide !== undefined,
        wallpaper: activity.wallpaper !== undefined,
      },
      hasVenues: activity.venues !== undefined,
      noLiveMode,
    });
  }
  if (shouldCheck('firstTime')) checkTextList(check, activity.firstTime, 'firstTime', 1);
  if (shouldCheck('extra30')) checkExtras(check, activity.extra30);
  if (activity.extraTitle !== undefined) check.text(activity.extraTitle, 'extraTitle');
  if (activity.availability !== undefined) checkAvailability(check, activity.availability);
  if (shouldCheck('planFile')) checkPlanFile(check, activity.planFile, activity.id);
  if ((published && !noLiveMode) || activity.preflight !== undefined) checkTextList(check, activity.preflight, 'preflight', 1);
  if (activity.printFiles !== undefined) checkRows(check, activity.printFiles, 'printFiles', ['label', 'file']);
  if (activity.flowTitle !== undefined) check.text(activity.flowTitle, 'flowTitle');
  if (activity.flowNote !== undefined) check.text(activity.flowNote, 'flowNote');
  if (activity.firstTimeTitle !== undefined) check.text(activity.firstTimeTitle, 'firstTimeTitle');
  if (activity.printFilesLead !== undefined) check.text(activity.printFilesLead, 'printFilesLead');
  if (activity.featuredFile !== undefined) checkTextFields(check, activity.featuredFile, 'featuredFile', ['label', 'file', 'note']);
  if (activity.moreSections !== undefined) checkMoreSections(check, activity.moreSections);
  if (activity.storyReading !== undefined) {
    checkTextFields(check, activity.storyReading, 'storyReading', ['guideHeading', 'questionsHeading', 'booksHead', 'booksNote']);
  }
  if (activity.coverCard !== undefined) checkCoverCard(check, activity);
  if (activity.venues !== undefined) checkVenues(check, activity.venues);
  if (activity.surveys !== undefined) checkSurveys(check, activity.surveys);
  if (activity.ichiban !== undefined) checkIchiban(check, activity.ichiban);
  if (activity.guide !== undefined) checkGuide(check, activity.guide);
  if (activity.wallpaper !== undefined) checkWallpaper(check, activity.wallpaper);
  if (published && fileExists) {
    checkCardImages(check, activity, fileExists);
    checkPdfFiles(check, activity, fileExists);
  }

  return check.errors;
}

function checkFeaturedEntry(check, entry, path) {
  if (!check.object(entry, path)) return false;
  const fromOk = checkDate(check, entry.from, `${path}.from`);
  const toOk = checkDate(check, entry.to, `${path}.to`);
  if (fromOk && toOk && entry.to < entry.from) check.fail(`${path}.to`, '不能早於 from');
  check.text(entry.lead, `${path}.lead`);
  if (entry.showFrom !== undefined && checkDate(check, entry.showFrom, `${path}.showFrom`) && fromOk && entry.showFrom > entry.from) {
    check.fail(`${path}.showFrom`, '不能晚於 from');
  }
  if (check.list(entry.ids, `${path}.ids`, 1)) {
    entry.ids.forEach((id, i) => check.text(id, `${path}.ids[${i}]`));
    if (new Set(entry.ids).size !== entry.ids.length) check.fail(`${path}.ids`, '有重複的活動');
  }
  return fromOk && toOk;
}

function checkSeasons(check, seasons) {
  if (!check.list(seasons, 'featured.seasons')) return;
  const dated = seasons.filter((season, i) => {
    const path = `featured.seasons[${i}]`;
    if (!checkFeaturedEntry(check, season, path)) return false;
    if (!season.from.endsWith('-01')) check.fail(`${path}.from`, '要是某個月的 1 號');
    if (!isLastDayOfMonth(season.to)) check.fail(`${path}.to`, '要是某個月的最後一天');
    return true;
  });
  const windows = dated.map((season) => ({ season, window: seasonWindow(season) }));
  const byStart = windows.sort((a, b) => a.window.from.localeCompare(b.window.from));
  byStart.slice(1).forEach(({ season, window }, i) => {
    if (window.from <= byStart[i].window.to) {
      check.fail('featured.seasons', `${byStart[i].season.from} 和 ${season.from} 開始的兩季顯示期間重疊，會同時出現`);
    }
  });
}

function checkFeatured(check, featured) {
  if (!check.object(featured, 'featured')) return;
  if (check.list(featured.pushes, 'featured.pushes')) {
    featured.pushes.forEach((push, i) => {
      if (checkFeaturedEntry(check, push, `featured.pushes[${i}]`)) check.text(push.title, `featured.pushes[${i}].title`);
    });
  }
  checkSeasons(check, featured.seasons);
}

const GOOGLE_CLIENT_ID = /^[\w-]+\.apps\.googleusercontent\.com$/;
const APPS_SCRIPT_EXEC_URL = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;

function checkSignIn(check, signIn) {
  if (!check.object(signIn, 'signIn')) return;
  if (check.text(signIn.clientId, 'signIn.clientId') && !GOOGLE_CLIENT_ID.test(signIn.clientId)) {
    check.fail('signIn.clientId', '要是 Google OAuth 用戶端 ID（…apps.googleusercontent.com）');
  }
  if (check.text(signIn.endpoint, 'signIn.endpoint') && !APPS_SCRIPT_EXEC_URL.test(signIn.endpoint)) {
    check.fail('signIn.endpoint', '要是 Apps Script 網頁應用程式的 /exec 網址');
  }
}

export function validateSite(site) {
  const check = createChecker('site');
  if (!check.object(site, 'site')) return check.errors;
  check.text(site.title, 'title');
  if (check.text(site.baseUrl, 'baseUrl') && !(HTTPS_URL.test(site.baseUrl) && site.baseUrl.endsWith('/'))) {
    check.fail('baseUrl', '要是 https:// 開頭、/ 結尾');
  }
  checkSurveys(check, site.surveys);
  if (site.featured !== undefined) checkFeatured(check, site.featured);
  if (site.signIn !== undefined) checkSignIn(check, site.signIn);
  return check.errors;
}

function duplicateErrors(activities, key) {
  const firstOwnerOf = new Map();
  const errors = [];
  for (const activity of activities) {
    const value = activity?.[key];
    if (value === undefined) continue;
    const owner = ownerOf(activity);
    if (firstOwnerOf.has(value)) errors.push(`${owner}: ${key} ${value} 跟 ${firstOwnerOf.get(value)} 重複`);
    else firstOwnerOf.set(value, owner);
  }
  return errors;
}

const GOOGLE_DIRECTIONS_URL = 'https://www.google.com/maps/dir/';
const isTwo = (value, isLeg) => Array.isArray(value) && value.length === 2 && value.every(isLeg);
const isRoadNames = (text) => typeof text === 'string' && text.trim() !== '';
const isDrawablePath = (path) => Array.isArray(path) && path.length >= 2;
const isDirectionsUrl = (url) => typeof url === 'string' && url.startsWith(GOOGLE_DIRECTIONS_URL);

function storyCardErrors(route, path, storyCardIds) {
  const storyCard = route?.stop1?.storyCard;
  if (storyCard === null || storyCard === undefined) return [`${CITY_WALK_ID}: ${path}.stop1.storyCard 沒有填`];
  if (!storyCardIds.has(storyCard)) return [`${CITY_WALK_ID}: ${path}.stop1.storyCard ${storyCard} 不在 cardSets.story 裡`];
  return [];
}

function legErrors(route, path) {
  return [
    !isTwo(route?.legTexts, isRoadNames) && `${CITY_WALK_ID}: ${path}.legTexts 要有兩段的路名`,
    !isTwo(route?.legPaths, isDrawablePath) && `${CITY_WALK_ID}: ${path}.legPaths 要有兩段、每段至少兩個點`,
    !isTwo(route?.legNavUrls, isDirectionsUrl) && `${CITY_WALK_ID}: ${path}.legNavUrls 要有兩段的 Google 地圖路線網址`,
  ].filter(Boolean);
}

function routeErrors(activities, routes) {
  const cityWalk = activities.find((activity) => activity?.id === CITY_WALK_ID);
  if (!routes || !isPublished(cityWalk)) return [];
  const storyCardIds = cardIdsOf(cityWalk.cardSets?.story);
  return routes.flatMap((route, i) => {
    const path = `routes[${route?.id ?? i}]`;
    return [...storyCardErrors(route, path, storyCardIds), ...legErrors(route, path)];
  });
}

const listOf = (value) => (Array.isArray(value) ? value : []);

function linkedRoutes(activity) {
  const extras = listOf(activity?.extra30).map((item, i) => [`extra30[${i}]`, item]);
  const venueWalks = listOf(activity?.venues?.places).flatMap((place, i) =>
    listOf(place?.cityWalks).map((walk, j) => [`venues.places[${i}].cityWalks[${j}]`, walk]),
  );
  return [...extras, ...venueWalks];
}

function extraRouteErrors(activities, routes) {
  if (!routes) return [];
  const routeIds = new Set(routes.map((route) => route?.id));
  return activities.flatMap((activity) =>
    linkedRoutes(activity).flatMap(([path, item]) =>
      isText(item?.cityWalkRoute) && !routeIds.has(item.cityWalkRoute)
        ? [`${ownerOf(activity)}: ${path}.cityWalkRoute ${item.cityWalkRoute} 不在城市散步路線裡`]
        : [],
    ),
  );
}

function featuredActivityErrors(activities, site) {
  const readyIds = new Set(activities.filter((activity) => activity?.status === 'ready').map((activity) => activity.id));
  return ['pushes', 'seasons'].flatMap((key) =>
    listOf(site?.featured?.[key]).flatMap((entry, i) =>
      listOf(entry?.ids)
        .filter((id) => isText(id) && !readyIds.has(id))
        .map((id) => `site: featured.${key}[${i}].ids ${id} 不是已上線的活動`),
    ),
  );
}

export function validateAll({ activities, site, routes }, opts = {}) {
  return [
    ...validateSite(site),
    ...featuredActivityErrors(activities, site),
    ...activities.flatMap((activity) => validateActivity(activity, opts)),
    ...duplicateErrors(activities, 'id'),
    ...duplicateErrors(activities, 'order'),
    ...routeErrors(activities, routes),
    ...extraRouteErrors(activities, routes),
  ];
}
