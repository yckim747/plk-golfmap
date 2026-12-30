'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, FlagTriangleRight, List, LoaderCircle, LocateFixed, Map as MapIcon, RefreshCw, SearchX, Share2, Star } from 'lucide-react';
import AppHeader from './AppHeader';
import KakaoMap, { type MapBounds } from './KakaoMap';
import GolfCourseSearch from './GolfCourseSearch';
import GolfCourseFilter, { type FilterCounts, type PartnerFilter } from './GolfCourseFilter';
import GolfCourseSheet from './GolfCourseSheet';
import GuideBar, { GuideCode, guideNameClass, guideSummary, USAGE_LOOK } from './GuideBar';
import { guideKind, markerKind } from './GolfCourseMarker';
import GuideLogin from './GuideLogin';
import { useGuide } from './useGuide';
import { useSpeechSearch } from './useSpeechSearch';
import { useFavorites } from './useFavorites';
import { choice, isChosen, matchesChoice, matchesState, type Choice, type ChoiceState } from '@/lib/choice';
import { regionOf, type Region } from '@/lib/region';
import { describeParsed, hasConditions, parseSearchQuery, remainingText } from '@/lib/searchQuery';
import { buildViewSearch, readViewParams, shareLink } from '@/lib/share';
import { codeOf, countGuide, EMPTY_GUIDE_FILTER, isGuideFiltered, matchesGuide, releaseUsages, USAGE_TAGS, usageOf, type GuideFilter } from '@/lib/guide';
import { TYPE_FILTERS, type CourseType, type GolfCourse } from '@/lib/types';
import { distanceKm, formatDistance, isInKorea, type MyLocation } from '@/lib/geo';

const inBounds = (course: GolfCourse, bounds: MapBounds) => course.lat >= bounds.south && course.lat <= bounds.north && course.lng >= bounds.west && course.lng <= bounds.east;

export default function GolfMapApp() {
  const [courses, setCourses] = useState<GolfCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<PartnerFilter>('all');
  const [regions, setRegions] = useState<Choice<Region>>(choice);
  const [types, setTypes] = useState<Choice<CourseType>>(choice);
  const [selected, setSelected] = useState<GolfCourse | null>(null);
  const [view, setView] = useState<'map' | 'list'>('map');
  const [attempt, setAttempt] = useState(0);
  const [myLocation, setMyLocation] = useState<MyLocation | null>(null);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState('');
  const [sort, setSort] = useState<'default' | 'distance'>('default');
  const [bounds, setBounds] = useState<MapBounds | null>(null);
  const [areaOnly, setAreaOnly] = useState(true);
  const [favState, setFavState] = useState<ChoiceState>(null);
  const { favorites, toggle: toggleFavorite } = useFavorites();
  // 관리자 보기: 비밀번호로 연 브라우저에서만 자료가 있다. 꺼져 있으면(guide = null) 일반 화면과 똑같이 동작한다.
  const admin = useGuide();
  const guide = admin.on ? admin.guide : null;
  const [guideFilter, setGuideFilter] = useState<GuideFilter>(EMPTY_GUIDE_FILTER);
  useEffect(() => { if (admin.notice) setNotice(admin.notice); }, [admin.notice]);
  const urlReady = useRef(false);
  const searchInput = useRef<HTMLInputElement>(null);
  // 모바일: 검색 중 지도·목록을 터치하면 키보드를 내린다.
  const dismissKeyboard = useCallback(() => { if (document.activeElement === searchInput.current) searchInput.current?.blur(); }, []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    fetch(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/golf-courses.json`, { signal: controller.signal }).then(async (response) => { if (!response.ok) throw new Error('골프장 정보를 불러오지 못했습니다.'); return response.json() as Promise<GolfCourse[]>; }).then(setCourses).catch((reason: Error) => { if (reason.name !== 'AbortError') setError(reason.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [attempt]);
  // "/" 키로 검색창에 바로 이동 (입력 중일 때는 제외)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === '/' && !(event.target instanceof HTMLInputElement)) { event.preventDefault(); searchInput.current?.focus(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { if (!notice) return; const timer = setTimeout(() => setNotice(''), 3500); return () => clearTimeout(timer); }, [notice]);

  // 검색 문장 해석: "강원도 제휴 골프장" → 권역·구분 조건 + 남은 검색어. 입력 중에도 바로 결과에 반영한다.
  const parsed = useMemo(() => parseSearchQuery(query), [query]);
  const effectiveRegions = isChosen(regions) ? regions : parsed.regions;
  const effectiveTypes = isChosen(types) ? types : parsed.types;
  const baseKind: PartnerFilter = kind !== 'all' ? kind : parsed.plk ?? 'all';
  // 이용 방식(관리자)은 전체·PLK 아래의 세부 구분이다: 제휴·페이백 전용만 보면 PLK, 앱 미노출이 들어 있으면 전체에 불이 켜지고, 이용 방식을 풀면 원래대로 돌아간다.
  const usagesShown = guide ? guideFilter.usages.only : [];
  const effectiveKind: PartnerFilter = !usagesShown.length ? baseKind : usagesShown.includes('앱 미노출') ? 'all' : 'plk';
  // 검색어·권역·관심을 먼저 적용하고, 그 결과에 PLK 여부·구분·이용 방식(관리자)을 함께 적용한다. 검색어는 단어마다 이름·주소에 있어야 한다.
  const searched = useMemo(() => {
    const keywords = parsed.keywords.map((keyword) => keyword.replace(/\s+/g, ''));
    return courses.filter((course) => {
      if (!matchesState(favState, favorites.has(course.id)) || !matchesChoice(effectiveRegions, regionOf(course.address))) return false;
      const entry = guide?.courses[course.id]; // 관리자 보기에서는 문서 이름과 외부용 표기로도 찾는다
      const text = `${course.name}${course.address}${entry ? `${entry.name}${entry.alias ?? ''}` : ''}`.toLowerCase().replace(/\s+/g, '');
      return keywords.every((keyword) => text.includes(keyword)) && !parsed.notKeywords.some((keyword) => text.includes(keyword));
    });
  }, [courses, parsed, effectiveRegions, favState, favorites, guide]);
  // 검색창에 적힌 조건("강원 대중제")은 버튼을 누르는 순간 버튼 쪽으로 옮긴다. 그래야 버튼으로 빼거나 더할 수 있다.
  const absorbQuery = () => {
    if (!hasConditions(parsed)) return;
    setRegions(effectiveRegions); setTypes(effectiveTypes); setKind(baseKind);
    setQuery(remainingText(parsed));
  };
  // 버튼이 보기 → 빼기 → 해제로 바뀌는 것을 알린다. 보기 안내는 화면을 연 뒤 처음 한 번만 보여 준다.
  const told = useRef(false);
  const tell = (label: string, state: ChoiceState) => {
    if (state === 'not') setNotice(`${label} 빼고 보는 중이에요. 한 번 더 누르면 풀려요.`);
    else if (state === 'only' && !told.current) setNotice(`한 번 더 누르면 ${label} 빼고 볼 수 있어요.`);
    else setNotice('');
    if (state) told.current = true;
  };
  // 버튼의 숫자는 그 값에 몇 곳이 있는지다: 자기 줄의 선택은 빼고 다른 줄의 조건만 적용해 센다.
  const pickKind = (value: PartnerFilter) => {
    const next = usagesShown.length && value === 'non' ? 'plk' : value; // 이용 방식 때문에 켜져 있던 PLK를 누르면 PLK 전체로
    absorbQuery(); setKind(next); setGuideFilter(releaseUsages);
    tell('PLK', next === 'plk' ? 'only' : next === 'non' ? 'not' : null);
  };
  const pickRegions = (value: Choice<Region>) => { absorbQuery(); setRegions(value); setGuideFilter((filter) => ({ ...filter, area: choice() })); };
  const pickTypes = (value: Choice<CourseType>) => { absorbQuery(); setTypes(value); };
  const { filtered, counts, guideCounts } = useMemo(() => {
    const inType = (course: GolfCourse) => matchesChoice(effectiveTypes, course.courseType);
    const inKind = (course: GolfCourse) => effectiveKind === 'all' || course.plkPartner === (effectiveKind === 'plk');
    const inGuide = (course: GolfCourse) => !guide || matchesGuide(guide.courses[course.id], guideFilter);
    const inDetail = (course: GolfCourse) => !guide || matchesGuide(guide.courses[course.id], releaseUsages(guideFilter));
    const byType = searched.filter(inType);
    const ranged = byType.filter(inDetail);
    const plk = ranged.filter((course) => course.plkPartner).length;
    const others = searched.filter((course) => inKind(course) && inGuide(course));
    const typeCounts = {} as FilterCounts['type'];
    for (const value of TYPE_FILTERS) typeCounts[value] = others.filter((course) => course.courseType === value).length;
    return {
      // 지도에는 정렬·영역과 무관한 필터 결과를 넘긴다(목록 조작으로 지도가 다시 맞춰지지 않게).
      filtered: byType.filter((course) => inKind(course) && inGuide(course)),
      counts: { kind: { all: ranged.length, plk, non: ranged.length - plk }, type: typeCounts } satisfies FilterCounts,
      guideCounts: countGuide(guide ? byType.flatMap((course) => guide.courses[course.id] ?? []) : [], guideFilter),
    };
  }, [searched, effectiveTypes, effectiveKind, guide, guideFilter]);
  // 내 위치를 알면 각 골프장까지의 거리를 계산한다.
  const distances = useMemo(() => myLocation ? new Map(courses.map((course) => [course.id, distanceKm(myLocation, course)])) : null, [courses, myLocation]);
  // 목록: 지도에 보이는 영역만(켜져 있을 때) → 가까운 순 또는 기본순(이름순)
  // 지도가 가려진 상태(모바일 목록 보기)에서 계산된 영역은 크기가 0이라 쓰지 않는다.
  const usableBounds = bounds && bounds.north - bounds.south > 1e-5 ? bounds : null;
  const areaActive = areaOnly && !!usableBounds;
  const inArea = useMemo(() => areaActive ? filtered.filter((course) => inBounds(course, usableBounds!)) : filtered, [filtered, areaActive, usableBounds]);
  const listed = useMemo(() => sort === 'distance' && distances
    ? [...inArea].sort((a, b) => distances.get(a.id)! - distances.get(b.id)!)
    : inArea, [inArea, sort, distances]);

  // 내 위치 확인(HTTPS 또는 localhost에서만 동작). 찾으면 목록을 가까운 순으로 바꾼다.
  const locate = useCallback(() => {
    if (locating) return;
    if (!('geolocation' in navigator)) { setNotice('이 기기에서는 위치 확인을 지원하지 않아요.'); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setLocating(false);
      const location = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy, at: Date.now() };
      setMyLocation(location);
      setSort('distance');
      if (!isInKorea(location)) setNotice('현재 위치가 대한민국 밖이라 주변 골프장이 없어요.');
    }, (reason) => {
      setLocating(false);
      setNotice(reason.code === reason.PERMISSION_DENIED ? '위치 권한이 꺼져 있어요. 브라우저 설정에서 위치 접근을 허용해 주세요.' : '현재 위치를 찾지 못했어요. 잠시 후 다시 시도해 주세요.');
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  }, [locating]);
  const sortByDistance = () => { if (myLocation) setSort('distance'); else locate(); };
  // 검색 확정(검색 키·음성 인식 완료): 해석한 권역·PLK 조건을 필터 버튼으로 옮기고, "가까운"이면 가까운 순으로 바꾼다.
  const applySearch = (text: string) => {
    const result = parseSearchQuery(text);
    if (isChosen(result.regions)) setRegions(result.regions);
    if (isChosen(result.types)) setTypes(result.types);
    if (result.plk) { setKind(result.plk); setGuideFilter(releaseUsages); }
    setQuery(remainingText(result));
    if (result.nearby) sortByDistance();
    const summary = describeParsed(result);
    if (hasConditions(result) || result.nearby) setNotice(`${summary} 조건으로 찾았어요.`);
  };
  const voice = useSpeechSearch({ onInterim: setQuery, onFinal: applySearch, onError: setNotice });

  // 공유 링크: 처음 열 때 주소의 조건(?region=강원&plk=1, ?course=ID 등)을 적용하고, 이후 조건이 바뀌면 주소도 맞춘다.
  useEffect(() => {
    if (urlReady.current || loading || error) return;
    urlReady.current = true;
    const params = readViewParams(window.location.search);
    if (params.q) setQuery(params.q);
    if (params.regions) setRegions(params.regions);
    if (params.types) setTypes(params.types);
    if (params.plk) setKind(params.plk === 'only' ? 'plk' : 'non');
    if (params.view) setView(params.view);
    if (params.fav) setFavState(params.fav);
    if (params.sort === 'distance') locate();
    if (params.course) {
      const course = courses.find((item) => item.id === params.course);
      if (course) setSelected(course); else setNotice('공유된 골프장을 찾지 못했어요. 정보가 바뀌었을 수 있어요.');
    }
  }, [loading, error, courses, locate]);
  const sharedPlk: ChoiceState = kind === 'plk' ? 'only' : kind === 'non' ? 'not' : null;
  const viewSearch = buildViewSearch({ q: query, regions, types, plk: sharedPlk, sort, course: selected?.id ?? null, view, fav: favState });
  useEffect(() => {
    if (!urlReady.current) return;
    window.history.replaceState(null, '', `${window.location.pathname}${viewSearch}`);
  }, [viewSearch]);
  const shareUrl = (search: string) => `${window.location.origin}${window.location.pathname}${search}`;
  const shareView = async () => { const message = await shareLink(shareUrl(buildViewSearch({ q: query, regions, types, plk: sharedPlk, sort, view, fav: null, course: null })), 'PLKmini 골프장맵'); if (message) setNotice(message); };
  const shareCourse = async (course: GolfCourse) => { const message = await shareLink(shareUrl(buildViewSearch({ course: course.id })), `${course.name} | PLKmini 골프장맵`); if (message) setNotice(message); };
  const onToggleFavorite = (course: GolfCourse) => setNotice(toggleFavorite(course.id) ? `${course.name}을(를) 관심 골프장에 추가했어요.` : '관심 골프장에서 뺐어요.');

  const partners = useMemo(() => courses.filter((course) => course.plkPartner).length, [courses]);
  const select = useCallback((course: GolfCourse) => setSelected(course), []);
  const close = useCallback(() => setSelected(null), []);
  const reset = () => { setQuery(''); setKind('all'); setRegions(choice()); setTypes(choice()); setFavState(null); setGuideFilter(EMPTY_GUIDE_FILTER); };
  const hasFilter = !!query || kind !== 'all' || isChosen(regions) || isChosen(types) || !!favState || (!!guide && isGuideFiltered(guideFilter));
  return <main className="map-shell">
    <AppHeader map>{!loading && !error && <><span className="stat-pill"><b>{courses.length}</b> 골프장<i/><b className="brand-text">{partners}</b> PLK 이용 가능</span><button className="icon-button" onClick={shareView} aria-label="지금 보는 조건으로 링크 공유" title="링크 공유"><Share2 size={20}/></button></>}</AppHeader>
    <div className="workspace" data-view={view}>
      <aside className="panel">
        <div className="panel-top">
          <div className="panel-title"><h1>전국 골프장 지도</h1><p>국내 골프장을 지도에서 한눈에 찾아보세요.</p></div>
          <GolfCourseSearch value={query} onChange={setQuery} onSubmit={applySearch} inputRef={searchInput} voice={voice}/>
          <GolfCourseFilter kind={effectiveKind} onKind={pickKind} counts={loading ? null : counts} regions={effectiveRegions} onRegions={pickRegions} types={effectiveTypes} onTypes={pickTypes} favorite={{ state: favState, count: favorites.size, onState: setFavState }} tell={tell}/>
          {admin.guide && !loading && !error && <GuideBar guide={admin.guide} on={admin.on} onToggle={admin.toggle} onLock={admin.lock} filter={guideFilter} onFilter={(filter) => { absorbQuery(); setGuideFilter(filter); }} counts={guideCounts} tell={tell}/>}
        </div>
        <section className="list-scroll" aria-label="골프장 목록" aria-busy={loading} onPointerDownCapture={dismissKeyboard}>
          {!loading && !error && <div className="list-meta">
            <span>
              <span>{areaActive && inArea.length < filtered.length ? <>이 지역 <strong>{inArea.length}</strong>곳</> : <><strong>{filtered.length}</strong>개 골프장</>}</span>
              {areaActive && inArea.length < filtered.length ? <button onClick={() => setAreaOnly(false)}>전체 {filtered.length}곳 보기</button> : !areaOnly && <button onClick={() => setAreaOnly(true)}>지도 영역만</button>}
              {hasFilter && <button onClick={reset}>필터 초기화</button>}
            </span>
            <span className="sort-toggle" role="group" aria-label="정렬"><button aria-pressed={sort === 'default'} className={sort === 'default' ? 'active' : ''} onClick={() => setSort('default')}>기본순</button><button aria-pressed={sort === 'distance'} className={sort === 'distance' ? 'active' : ''} onClick={sortByDistance}>{locating ? <LoaderCircle className="spin" size={13}/> : <LocateFixed size={13}/>}가까운 순</button></span>
          </div>}
          {loading ? <div role="status" aria-label="골프장을 불러오는 중">{Array.from({ length: 7 }, (_, index) => <div key={index} className="skeleton-row"><i/><div><b/><b/></div></div>)}</div>
            : error ? <div className="list-status" role="alert"><p>{error}</p><button onClick={() => setAttempt((value) => value + 1)}><RefreshCw size={15}/>다시 시도</button></div>
            : listed.length === 0 ? <div className="list-status"><SearchX size={28}/><p>{favState === 'only' && !favorites.size ? '관심 골프장이 아직 없어요. 골프장의 ☆를 눌러 추가해 보세요.' : areaActive && filtered.length ? '지금 지도 영역에는 골프장이 없어요.' : '조건에 맞는 골프장이 없어요.'}</p>{areaActive && filtered.length ? <button onClick={() => setAreaOnly(false)}>전체 {filtered.length}곳 보기</button> : <button onClick={reset}>필터 초기화</button>}</div>
            : listed.map((course) => { const entry = guide?.courses[course.id]; const type = guide ? guideKind(entry) : markerKind(course); const km = distances?.get(course.id); const favorite = favorites.has(course.id); return <div key={course.id} className="course-item">
                <button className={`course-card ${type}${selected?.id === course.id ? ' selected' : ''}`} onClick={() => select(course)}>
                  <span className={`course-icon ${type}`}><FlagTriangleRight size={18} strokeWidth={2.2}/></span>
                  <span className="course-summary"><strong className={entry && codeOf(entry) ? 'with-code' : undefined}>{entry ? <><span className={guideNameClass(entry)}>{course.name}</span><GuideCode entry={entry}/></> : course.name}</strong><small>{km !== undefined && <b className="distance">{formatDistance(km)}</b>}{[course.courseType, entry && guideSummary(entry), course.address].filter(Boolean).join(' · ')}</small></span>
                  {guide ? entry ? <span className={`tag guide-tag ${USAGE_LOOK[usageOf(entry)]}`}>{USAGE_TAGS[usageOf(entry)]}</span> : course.plkPartner && <span className="tag">문서에 없음</span> : course.plkPartner ? <span className="tag partner">PLK</span> : <ChevronRight size={16} className="chevron"/>}
                </button>
                <button className={`fav-toggle${favorite ? ' active' : ''}`} aria-pressed={favorite} aria-label={favorite ? `${course.name} 관심 해제` : `${course.name} 관심 골프장에 추가`} onClick={() => onToggleFavorite(course)}><Star size={20}/></button>
              </div>; })}
          {!loading && !error && <div className="kind-guide">
            <p><i className="dot partner"/><b>PLK</b> PLK로 이용할 수 있는 골프장</p>
            <p>조건 버튼은 누를 때마다 보기 → 빼기(빨강) → 해제로 바뀝니다.</p>
            <small>정보 출처: PLK · 카카오맵 · 공공데이터포털(전국 골프장 인허가·현황)</small>
          </div>}
        </section>
      </aside>
      <KakaoMap courses={filtered} selected={selected} onSelect={select} myLocation={myLocation} locating={locating} onLocate={locate} onInteract={dismissKeyboard} onBoundsChange={setBounds} guide={guide}/>
      {notice && <div className="map-notice" role="status">{notice}</div>}
      <button className="view-toggle" onClick={() => setView(view === 'map' ? 'list' : 'map')}>{view === 'map' ? <><List size={16}/>목록 보기 <span>{inArea.length}</span></> : <><MapIcon size={16}/>지도 보기</>}</button>
    </div>
    <GolfCourseSheet course={selected} onClose={close} distance={selected && distances ? distances.get(selected.id) : undefined} favorite={!!selected && favorites.has(selected.id)} onToggleFavorite={onToggleFavorite} onShare={shareCourse} guide={guide}/>
    {admin.asking && <GuideLogin onOpen={admin.open} onCancel={admin.cancel}/>}
  </main>;
}
