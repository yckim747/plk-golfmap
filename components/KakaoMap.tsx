'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Map as MapIcon, LoaderCircle, LocateFixed, Plus, Minus, Maximize2, Ruler } from 'lucide-react';
import type { GolfCourse } from '@/lib/types';
import { distanceKm, formatDistance, type MyLocation } from '@/lib/geo';
import { codeOf, USAGE_LABELS, type Guide } from '@/lib/guide';
import { guideKind, markerImageUrl, markerKind } from './GolfCourseMarker';
import { guideNameClass } from './GuideBar';
let sdkPromise: Promise<void> | null = null;
export function loadSdk(key: string): Promise<void> {
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    const timer = window.setTimeout(() => { script.remove(); reject(new Error('지도 연결 시간이 초과되었습니다.')); }, 15000);
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(key)}&autoload=false&libraries=clusterer`;
    script.onload = () => { if (!window.kakao?.maps) { clearTimeout(timer); reject(new Error('Kakao 키와 등록 도메인을 확인해 주세요.')); return; } window.kakao.maps.load(() => { clearTimeout(timer); resolve(); }); };
    script.onerror = () => { clearTimeout(timer); script.remove(); reject(new Error('지도를 불러오지 못했습니다. 네트워크와 Kakao 설정을 확인해 주세요.')); };
    document.head.appendChild(script);
  }).catch((error) => { sdkPromise = null; throw error; });
  return sdkPromise;
}
// 클러스터: 개수에 따라 3단계 크기의 브랜드 그린 원
const clusterStyle = (size: number, font: number) => ({ width: `${size}px`, height: `${size}px`, lineHeight: `${size}px`, borderRadius: '50%', background: 'rgba(4,89,158,.92)', color: '#fff', textAlign: 'center', fontWeight: '700', fontSize: `${font}px`, fontFamily: 'Pretendard Variable, Pretendard, sans-serif', boxShadow: '0 0 0 6px rgba(106,170,228,.35), 0 4px 12px rgba(11,18,32,.25)' });
const CLUSTER_STYLES = [clusterStyle(36, 13), clusterStyle(46, 14), clusterStyle(58, 16)];
const CLUSTER_MIN_LEVEL = 10;
// 이름표: 클러스터가 풀리는 수준(레벨 9 이하)부터 표시
const LABEL_MAX_LEVEL = CLUSTER_MIN_LEVEL - 1;
const LABEL_MAX_WIDTH = 150;
const LABEL_PRIORITY = { partner: 0, payback: 1, unlisted: 1, regular: 2 } as const;
const MARKER_Z = { partner: 3, payback: 3, unlisted: 3, regular: 2 } as const;
// "YJC골프클럽(구,여주cc)" → "YJC골프클럽": 지도 위에서는 괄호 설명을 뺀 짧은 이름을 쓴다.
const shortName = (name: string) => name.replace(/\s*[(（][^)）]*[)）]\s*/g, ' ').trim() || name;
const labelWidth = (text: string) => [...text].reduce((width, char) => width + (/[가-힣]/.test(char) ? 12 : 7), 14);
export interface MapBounds { south: number; west: number; north: number; east: number }
export default function KakaoMap({ courses, selected, onSelect, myLocation, locating, onLocate, onInteract, onBoundsChange, guide }: { courses: GolfCourse[]; selected: GolfCourse | null; onSelect: (course: GolfCourse) => void; myLocation: MyLocation | null; locating: boolean; onLocate: () => void; onInteract?: () => void; onBoundsChange?: (bounds: MapBounds) => void; guide?: Guide | null }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<kakao.maps.Map | null>(null);
  const clusterer = useRef<kakao.maps.MarkerClusterer | null>(null);
  const label = useRef<kakao.maps.CustomOverlay | null>(null);
  const selectedId = useRef<string | null>(null);
  const layoutLabels = useRef<(() => void) | null>(null);
  // 관리자 보기(guide)를 켜고 끌 때는 핀 모양만 바꾸고 보던 위치를 유지한다: 골프장 목록이 바뀔 때만 다시 맞춘다.
  const fittedCourses = useRef<GolfCourse[] | null>(null);
  const kindOf = useCallback((course: GolfCourse) => guide ? guideKind(guide.courses[course.id]) : markerKind(course), [guide]);
  // 거리 재기: 측정 모드에서는 핀·이름표 클릭이 상세 화면 대신 측정 점이 된다(마커를 다시 만들지 않도록 ref로 분기).
  const [measuring, setMeasuring] = useState(false);
  const [measureStep, setMeasureStep] = useState<'start' | 'end' | 'done'>('start');
  const measuringRef = useRef(false);
  measuringRef.current = measuring;
  const addMeasurePoint = useRef<((position: kakao.maps.LatLng) => void) | null>(null);
  const pick = useCallback((course: GolfCourse) => {
    if (measuringRef.current) addMeasurePoint.current?.(new kakao.maps.LatLng(course.lat, course.lng));
    else onSelect(course);
  }, [onSelect]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error' | 'missing'>('loading');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_KAKAO_MAP_APP_KEY;
    if (!key) { setStatus('missing'); return; }
    let cancelled = false;
    let observer: ResizeObserver | undefined;
    setStatus('loading');
    loadSdk(key).then(() => {
      if (cancelled || !container.current) return;
      map.current = new kakao.maps.Map(container.current, { center: new kakao.maps.LatLng(36.2, 127.7), level: 13 });
      clusterer.current = new kakao.maps.MarkerClusterer({ map: map.current, averageCenter: true, minLevel: CLUSTER_MIN_LEVEL, calculator: [10, 40], styles: CLUSTER_STYLES });
      fittedCourses.current = null;
      observer = new ResizeObserver(() => map.current?.relayout());
      observer.observe(container.current);
      setStatus('ready');
    }).catch((reason: Error) => { if (!cancelled) { setError(reason.message); setStatus('error'); } });
    return () => { cancelled = true; observer?.disconnect(); clusterer.current?.clear(); label.current?.setMap(null); clusterer.current = null; map.current = null; };
  }, [attempt]);
  const fitAll = useCallback(() => {
    if (!map.current || !courses.length) return;
    const bounds = new kakao.maps.LatLngBounds();
    courses.forEach((course) => bounds.extend(new kakao.maps.LatLng(course.lat, course.lng)));
    // 모바일은 아래 '목록 보기' 버튼에 제주가 가리지 않게 아래 여백을 더 둔다.
    if (window.matchMedia('(max-width:899px)').matches) map.current.setBounds(bounds, 32, 24, 88, 24);
    else map.current.setBounds(bounds, 40, 40, 40, 40);
  }, [courses]);
  useEffect(() => {
    if (status !== 'ready' || !map.current || !clusterer.current) return;
    const listeners: { marker: kakao.maps.Marker; click: () => void }[] = [];
    const markers = courses.map((course) => {
      const kind = kindOf(course);
      const marker = new kakao.maps.Marker({ position: new kakao.maps.LatLng(course.lat, course.lng), title: course.name, zIndex: MARKER_Z[kind], image: new kakao.maps.MarkerImage(markerImageUrl(kind), new kakao.maps.Size(36, 44), { offset: new kakao.maps.Point(18, 42) }) });
      const click = () => pick(course);
      kakao.maps.event.addListener(marker, 'click', click);
      listeners.push({ marker, click });
      return marker;
    });
    clusterer.current.clear(); clusterer.current.addMarkers(markers);
    if (fittedCourses.current !== courses) { fitAll(); fittedCourses.current = courses; }
    return () => { listeners.forEach(({ marker, click }) => kakao.maps.event.removeListener(marker, 'click', click)); clusterer.current?.clear(); };
  }, [courses, pick, status, fitAll, kindOf]);
  // 클러스터가 풀린 확대 수준에서는 핀 아래에 골프장 이름을 표시한다.
  // 이름표끼리 겹치면 PLK 이용 가능 골프장을 우선 표시하고 나머지는 숨긴다(더 확대하면 나타남).
  useEffect(() => {
    if (status !== 'ready' || !map.current) return;
    const current = map.current;
    const entries = [...courses].sort((a, b) => LABEL_PRIORITY[kindOf(a)] - LABEL_PRIORITY[kindOf(b)]).map((course) => {
      const text = shortName(course.name);
      const content = document.createElement('div');
      content.className = `pin-label ${kindOf(course)} ${guideNameClass(guide?.courses[course.id])}`;
      const code = codeOf(guide?.courses[course.id]);
      if (code) { // 관리자 보기: 이름 옆에 외부용 영문 표기를 붙인다(이름이 길어도 표기는 잘리지 않게)
        const name = document.createElement('span');
        const mark = document.createElement('b');
        name.textContent = text; mark.textContent = code; mark.className = 'guide-code';
        content.classList.add('with-code'); content.append(name, mark);
      } else content.textContent = text;
      content.title = course.name;
      content.addEventListener('click', () => pick(course));
      const position = new kakao.maps.LatLng(course.lat, course.lng);
      return { course, position, width: Math.min(labelWidth(text), LABEL_MAX_WIDTH) + (code ? labelWidth(code) + 4 : 0), overlay: new kakao.maps.CustomOverlay({ position, content, yAnchor: 0, zIndex: 1, clickable: true }), shown: false };
    });
    const layout = () => {
      const visible = current.getLevel() <= LABEL_MAX_LEVEL;
      const bounds = current.getBounds();
      const projection = current.getProjection();
      type Rect = { x1: number; x2: number; y1: number; y2: number };
      const overlaps = (a: Rect, b: Rect) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
      // 화면 안의 핀 자리(36×44, 끝이 좌표)도 장애물로 두어 다른 골프장 핀에 가려지는 이름표는 숨긴다.
      const points = new Map(visible ? entries.filter((entry) => bounds.contain(entry.position)).map((entry) => [entry.course.id, projection.containerPointFromCoords(entry.position)] as const) : []);
      const pins = [...points].map(([id, point]) => ({ id, rect: { x1: point.x - 15, x2: point.x + 15, y1: point.y - 40, y2: point.y } }));
      const placed: Rect[] = [];
      for (const entry of entries) {
        let show = false;
        const point = points.get(entry.course.id);
        if (point && entry.course.id !== selectedId.current) {
          const rect = { x1: point.x - entry.width / 2 - 2, x2: point.x + entry.width / 2 + 2, y1: point.y, y2: point.y + 24 };
          show = !placed.some((other) => overlaps(other, rect)) && !pins.some((pin) => pin.id !== entry.course.id && overlaps(pin.rect, rect));
          if (show) placed.push(rect);
        }
        if (show !== entry.shown) { entry.overlay.setMap(show ? current : null); entry.shown = show; }
      }
    };
    layoutLabels.current = layout;
    kakao.maps.event.addListener(current, 'idle', layout);
    layout();
    return () => { kakao.maps.event.removeListener(current, 'idle', layout); entries.forEach((entry) => entry.overlay.setMap(null)); layoutLabels.current = null; };
  }, [courses, pick, status, kindOf, guide]);
  useEffect(() => {
    selectedId.current = selected?.id ?? null;
    layoutLabels.current?.();
    label.current?.setMap(null);
    if (!selected || !map.current || status !== 'ready') return;
    const position = new kakao.maps.LatLng(selected.lat, selected.lng);
    const content = document.createElement('div');
    content.className = 'map-label';
    content.textContent = selected.name;
    label.current = new kakao.maps.CustomOverlay({ position, content, yAnchor: 1, zIndex: 5 });
    label.current.setMap(map.current);
    map.current.setLevel(6);
    map.current.panTo(position);
  }, [selected, status]);
  const zoom = (delta: number) => map.current?.setLevel(map.current.getLevel() + delta, { animate: true });
  // 지도 이동·확대가 끝날 때마다 보이는 영역을 알린다(목록을 "이 지역"으로 좁히는 데 쓴다).
  const boundsCallback = useRef(onBoundsChange);
  boundsCallback.current = onBoundsChange;
  useEffect(() => {
    if (status !== 'ready' || !map.current) return;
    const current = map.current;
    const emit = () => {
      const bounds = current.getBounds();
      const sw = bounds.getSouthWest();
      const ne = bounds.getNorthEast();
      boundsCallback.current?.({ south: sw.getLat(), west: sw.getLng(), north: ne.getLat(), east: ne.getLng() });
    };
    kakao.maps.event.addListener(current, 'idle', emit);
    emit();
    return () => kakao.maps.event.removeListener(current, 'idle', emit);
  }, [status]);
  // 내 위치: 파란 점 + 정확도 범위 원. 위치는 GolfMapApp이 구하고, 새로 구할 때마다(at 변경) 그 위치로 이동한다.
  const me = useRef<{ overlay: kakao.maps.CustomOverlay; circle: kakao.maps.Circle } | null>(null);
  useEffect(() => {
    if (status !== 'ready' || !map.current || !myLocation) return;
    const position = new kakao.maps.LatLng(myLocation.lat, myLocation.lng);
    const content = document.createElement('div');
    content.className = 'my-location';
    content.title = '내 위치';
    const overlay = new kakao.maps.CustomOverlay({ position, content, zIndex: 6 });
    const circle = new kakao.maps.Circle({ center: position, radius: Math.min(myLocation.accuracy, 3000), strokeWeight: 1, strokeColor: '#4475F6', strokeOpacity: 0.45, fillColor: '#4475F6', fillOpacity: 0.1 });
    overlay.setMap(map.current); circle.setMap(map.current);
    me.current = { overlay, circle };
    map.current.setLevel(myLocation.accuracy > 2000 ? 9 : 8);
    map.current.panTo(position);
    return () => { overlay.setMap(null); circle.setMap(null); };
  }, [myLocation, status]);
  // 거리 재기(두 점): 시작점 클릭 → (PC는 마우스를 따라 점선·실시간 거리) → 끝점 클릭 → 실선과 거리 라벨 고정.
  // 한 번 더 클릭하면 새 측정, 버튼을 다시 누르거나 Esc로 종료. 거리는 목록·상세와 같은 lib/geo 계산을 쓴다.
  useEffect(() => {
    if (status !== 'ready' || !map.current || !measuring) return;
    const current = map.current;
    const line = new kakao.maps.Polyline({ path: [], strokeWeight: 3, strokeColor: '#04599E', strokeOpacity: 0.95, strokeStyle: 'solid' });
    const preview = new kakao.maps.Polyline({ path: [], strokeWeight: 3, strokeColor: '#04599E', strokeOpacity: 0.7, strokeStyle: 'shortdash' });
    const dots: kakao.maps.CustomOverlay[] = [];
    const labelElement = document.createElement('div');
    labelElement.className = 'measure-label';
    const labelText = document.createElement('span');
    const clearButton = document.createElement('button');
    clearButton.type = 'button';
    clearButton.textContent = '✕';
    clearButton.setAttribute('aria-label', '측정 지우기');
    labelElement.append(labelText, clearButton);
    const distanceLabel = new kakao.maps.CustomOverlay({ position: current.getCenter(), content: labelElement, yAnchor: 1, zIndex: 8, clickable: true });
    let start: kakao.maps.LatLng | null = null;
    let finished = false;
    const toPoint = (position: kakao.maps.LatLng) => ({ lat: position.getLat(), lng: position.getLng() });
    const addDot = (position: kakao.maps.LatLng) => {
      const element = document.createElement('div');
      element.className = 'measure-dot';
      const dot = new kakao.maps.CustomOverlay({ position, content: element, zIndex: 8 });
      dot.setMap(current);
      dots.push(dot);
    };
    const showLabel = (position: kakao.maps.LatLng, final: boolean) => {
      labelText.textContent = formatDistance(distanceKm(toPoint(start!), toPoint(position)));
      labelElement.classList.toggle('final', final);
      distanceLabel.setPosition(position);
      distanceLabel.setMap(current);
    };
    const reset = () => {
      line.setMap(null); preview.setMap(null); distanceLabel.setMap(null);
      dots.splice(0).forEach((dot) => dot.setMap(null));
      start = null; finished = false;
      setMeasureStep('start');
    };
    const add = (position: kakao.maps.LatLng) => {
      if (!start || finished) { reset(); start = position; addDot(position); setMeasureStep('end'); return; }
      preview.setMap(null);
      line.setPath([start, position]);
      line.setMap(current);
      addDot(position);
      showLabel(position, true);
      finished = true;
      setMeasureStep('done');
    };
    const onClick = (event: kakao.maps.event.MouseEvent) => add(event.latLng);
    const onMove = (event: kakao.maps.event.MouseEvent) => {
      if (!start || finished) return;
      preview.setPath([start, event.latLng]);
      preview.setMap(current);
      showLabel(event.latLng, false);
    };
    clearButton.addEventListener('click', (event) => { event.stopPropagation(); reset(); });
    addMeasurePoint.current = add;
    kakao.maps.event.addListener(current, 'click', onClick);
    kakao.maps.event.addListener(current, 'mousemove', onMove);
    setMeasureStep('start');
    return () => {
      kakao.maps.event.removeListener(current, 'click', onClick);
      kakao.maps.event.removeListener(current, 'mousemove', onMove);
      reset();
      addMeasurePoint.current = null;
    };
  }, [measuring, status]);
  useEffect(() => {
    if (!measuring) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setMeasuring(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [measuring]);
  const MEASURE_HINTS = { start: '시작점을 클릭하세요', end: '끝점을 클릭하세요', done: '다시 클릭하면 새로 잽니다 · Esc로 종료' } as const;
  // 지도를 터치하면(캡처 단계라 카카오 지도보다 먼저) 상위에 알려 검색 키보드를 내린다. 지도 조작은 그대로 이어진다.
  return <div className={`map-stage${measuring ? ' measuring' : ''}`} onPointerDownCapture={onInteract}>
    {measuring && <div className="measure-hint" role="status"><Ruler size={14}/>{MEASURE_HINTS[measureStep]}<button onClick={() => setMeasuring(false)}>종료</button></div>}
    <div ref={container} className="kakao-canvas" aria-label="대한민국 골프장 지도"/>
    {status === 'ready' && <div className="map-controls"><div className="control-group"><button onClick={() => zoom(-1)} aria-label="확대"><Plus size={18}/></button><button onClick={() => zoom(1)} aria-label="축소"><Minus size={18}/></button></div><div className="control-group"><button onClick={fitAll} aria-label="전체 골프장 보기" title="전체 보기"><Maximize2 size={16}/></button></div><div className="control-group"><button className={locating ? "locating" : ""} onClick={onLocate} aria-label="내 위치 보기" title="내 위치">{locating ? <LoaderCircle className="spin" size={18}/> : <LocateFixed size={18}/>}</button></div><div className="control-group"><button className={measuring ? 'active' : ''} onClick={() => setMeasuring((value) => !value)} aria-pressed={measuring} aria-label={measuring ? '거리 재기 끝내기' : '직선 거리 재기'} title="거리 재기"><Ruler size={17}/></button></div></div>}
    {status !== 'ready' && <div className="map-placeholder"><div className="map-message">{status === 'loading' ? <LoaderCircle className="spin" size={28}/> : <MapIcon size={28}/>}<h2>{status === 'missing' ? '지도를 연결할 준비가 되었어요' : status === 'loading' ? '지도를 불러오는 중' : '지도 연결을 확인해 주세요'}</h2><p>{status === 'missing' ? '.env.local에 Kakao JavaScript 키를 넣으면 실제 지도가 표시됩니다. 목록에서 검색과 상세 화면은 바로 이용할 수 있어요.' : status === 'error' ? error : '잠시만 기다려 주세요.'}</p>{status === 'error' && <button className="primary-button" onClick={() => setAttempt((value) => value + 1)}>다시 연결하기</button>}</div></div>}
    {guide ? <div className="map-legend guide-legend" aria-hidden="true"><span><i className="dot partner"/>{USAGE_LABELS.제휴}</span><span><i className="dot payback"/>페이백 전용</span><span><i className="dot unlisted"/>{USAGE_LABELS['앱 미노출']}</span><span><i className="dot regular"/>그 외</span><span className="guide-special">특별이용</span></div>
    : <div className="map-legend" aria-hidden="true"><span><i className="dot partner"/>PLK 이용 가능</span><span><i className="dot regular"/>그 외 골프장</span></div>}
  </div>;
}
