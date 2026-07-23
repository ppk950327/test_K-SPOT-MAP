/**
 * K-POP 고향 성지순례 (K-SPOT MAP) - 모바일 SPA 애플리케이션 로직
 * 리플렛 지도, 위치 정보 기반 거리 계산, 유튜브 비디오 연동
 */

// 애플리케이션 상태
const AppState = {
  userLocation: {
    lat: 37.5547,
    lng: 126.9707,
    name: "서울역",
    isGps: false
  },
  activeCategory: "all",
  searchQuery: "",
  sortBy: "recommended",
  selectedSpotId: 1,
  activeView: "map",
  map: null,
  markersLayer: null,
  userMarker: null,
  activeTransportMode: "walk",
  favorites: new Set(JSON.parse(localStorage.getItem("kpop_favorites") || "[]")),
  routePolyline: null,
  selectedRegion: "전체"
};

// DOM 요소
const DOM = {
  searchInput: document.getElementById("searchInput"),
  clearSearchBtn: document.getElementById("clearSearchBtn"),
  locationSelect: document.getElementById("locationSelect"),
  gpsBtn: document.getElementById("gpsBtn"),
  categoryPills: document.getElementById("categoryPills"),
  sortSelect: document.getElementById("sortSelect"),
  
  // 뷰 영역
  mapSection: document.getElementById("mapSection"),
  listSection: document.getElementById("listSection"),
  cardsContainer: document.getElementById("cardsContainer"),
  resultsCount: document.getElementById("resultsCount"),
  locationBadgeText: document.getElementById("locationBadgeText"),
  
  // 탭 버튼
  tabMap: document.getElementById("tabMap"),
  tabList: document.getElementById("tabList"),
  tabMusic: document.getElementById("tabMusic"),
  
  // 하단 미니 뮤직 플레이어 바
  musicPlayerBar: document.getElementById("musicPlayerBar"),
  musicTitle: document.getElementById("musicTitle"),
  musicDisc: document.getElementById("musicDisc"),
  btnOpenYoutubePlayer: document.getElementById("btnOpenYoutubePlayer"),
  
  // 유튜브 모달
  youtubeModal: document.getElementById("youtubeModal"),
  ytModalCloseBtn: document.getElementById("ytModalCloseBtn"),
  ytModalTitle: document.getElementById("ytModalTitle"),
  ytIframe: document.getElementById("ytIframe"),
  
  // 상세정보 모달
  spotModal: document.getElementById("spotModal"),
  modalCloseBtn: document.getElementById("modalCloseBtn"),
  modalImage: document.getElementById("modalImage"),
  modalSpotName: document.getElementById("modalSpotName"),
  modalIdolInfo: document.getElementById("modalIdolInfo"),
  modalCategory: document.getElementById("modalCategory"),
  modalEpisode: document.getElementById("modalEpisode"),
  modalAddress: document.getElementById("modalAddress"),
  modalTags: document.getElementById("modalTags"),
  btnModalPlayMusic: document.getElementById("btnModalPlayMusic"),
  modalSongBtnText: document.getElementById("modalSongBtnText"),
  routeDistanceText: document.getElementById("routeDistanceText"),
  routeTimeText: document.getElementById("routeTimeText"),
  routeModes: document.getElementById("routeModes"),
  btnKakaoMap: document.getElementById("btnKakaoMap"),
  btnNaverMap: document.getElementById("btnNaverMap"),
  btnGoogleMap: document.getElementById("btnGoogleMap"),

  // 방명록 모달 요소
  btnOpenGuestbook: document.getElementById("btnOpenGuestbook"),
  guestbookModal: document.getElementById("guestbookModal"),
  guestbookCloseBtn: document.getElementById("guestbookCloseBtn"),
  guestbookSpotName: document.getElementById("guestbookSpotName"),
  guestbookForm: document.getElementById("guestbookForm"),
  gbNickname: document.getElementById("gbNickname"),
  gbMessage: document.getElementById("gbMessage"),
  gbCount: document.getElementById("gbCount"),
  guestbookList: document.getElementById("guestbookList"),
  
  // 추천 목록 컨테이너
  nearbySpotsContainer: document.getElementById("nearbySpotsContainer")
};

// 카테고리 아이콘
const CATEGORY_ICONS = {
  "맛집": "fa-utensils",
  "학교": "fa-graduation-cap",
  "공원": "fa-tree",
  "추억의 장소": "fa-heart",
  "카페": "fa-mug-hot"
};

// 애플리케이션 초기화
document.addEventListener("DOMContentLoaded", () => {
  initClock();
  initLocationOptions();
  initLeafletMap();
  initEventListeners();
  tryGetUserGeolocation();
  renderApp();
  
  // 렌더링 후 지도 크기가 정상 표시되도록 갱신
  setTimeout(() => {
    if (AppState.map) AppState.map.invalidateSize();
  }, 300);
});

// 상단 상태바 실시간 시계 구현
function initClock() {
  const clockEl = document.getElementById("statusBarTime");
  if (!clockEl) return;
  function updateTime() {
    const now = new Date();
    let hours = now.getHours();
    let minutes = now.getMinutes();
    hours = hours < 10 ? "0" + hours : hours;
    minutes = minutes < 10 ? "0" + minutes : minutes;
    clockEl.textContent = `${hours}:${minutes}`;
  }
  updateTime();
  setInterval(updateTime, 1000);
}

/* ==========================================================================
   1. 위치 및 위치정보(Geolocation) 관련 함수
   ========================================================================== */

function initLocationOptions() {
  DOM.locationSelect.innerHTML = KPOP_DATA.presetLocations.map((loc, idx) => `
    <option value="${idx}">${loc.name}</option>
  `).join('');
}

function tryGetUserGeolocation() {
  const fallbackLocation = KPOP_DATA.presetLocations[0]; // 전체/서울 대체 위치

  if ("geolocation" in navigator) {
    DOM.gpsBtn.style.opacity = "0.5";
    DOM.gpsBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> GPS`;

    let hasResponded = false;

    // 빠른 응답을 위한 3.5초 안전 타임아웃
    const gpsTimer = setTimeout(() => {
      if (!hasResponded) {
        hasResponded = true;
        applyFallbackLocation("GPS 수신 시간초과 -> 기본 위치 설정");
      }
    }, 3500);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (hasResponded) return;
        hasResponded = true;
        clearTimeout(gpsTimer);

        AppState.userLocation = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          name: "내 실시간 GPS",
          isGps: true
        };
        DOM.gpsBtn.style.opacity = "1";
        DOM.gpsBtn.innerHTML = `<i class="fa-solid fa-location-crosshairs"></i> GPS`;
        DOM.locationSelect.value = 0;
        AppState.selectedRegion = "전체";
        updateUserMarkerOnMap();
        renderApp();
      },
      (err) => {
        if (hasResponded) return;
        hasResponded = true;
        clearTimeout(gpsTimer);
        applyFallbackLocation(`GPS 수신 불가 (${err.message || '권한거부'}) -> 기본 위치`);
      },
      { timeout: 3000, enableHighAccuracy: false }
    );
  } else {
    applyFallbackLocation("브라우저 GPS 미지원 -> 기본 위치");
  }

  function applyFallbackLocation(reasonMsg) {
    console.info(reasonMsg);
    AppState.userLocation = {
      lat: fallbackLocation.lat,
      lng: fallbackLocation.lng,
      name: `${fallbackLocation.name} (기본)`,
      isGps: false
    };
    DOM.gpsBtn.style.opacity = "1";
    DOM.gpsBtn.innerHTML = `<i class="fa-solid fa-location-crosshairs"></i> GPS`;
    DOM.locationSelect.value = 0; // 전체
    AppState.selectedRegion = "전체";
    updateUserMarkerOnMap();
    renderApp();
  }
}

/* ==========================================================================
   2. 하버사인(Haversine) 거리 공식 및 이동시간 계산
   ========================================================================== */

function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

function estimateTravelTime(distKm, mode = "walk") {
  if (distKm <= 0) return "1분 미만";
  if (distKm > 100) {
    return "KTX/비행기 추천";
  }
  let speedKmH = mode === "transit" ? 25 : (mode === "car" ? 45 : 4.5);
  let addDelayMin = mode === "transit" ? 8 : (mode === "car" ? 3 : 0);
  const durationMin = Math.round((distKm / speedKmH) * 60) + addDelayMin;
  
  if (durationMin < 60) {
    return `${durationMin}분`;
  } else {
    const hours = Math.floor(durationMin / 60);
    const mins = durationMin % 60;
    return `${hours}시간 ${mins}분`;
  }
}

/* ==========================================================================
   3. Leaflet.js Map Initialization & Marker Layer
   ========================================================================== */

function initLeafletMap() {
  AppState.map = L.map('map', {
    zoomControl: false,
    attributionControl: false
  }).setView([AppState.userLocation.lat, AppState.userLocation.lng], 12);

  // 줌 컨트롤 추가
  L.control.zoom({ position: 'bottomright' }).addTo(AppState.map);

  // 구글 맵 스트리트 타일 연동 (글로벌 표준 및 밝은 테마)
  L.tileLayer('https://mt0.google.com/vt/lyrs=m&hl=ko&x={x}&y={y}&z={z}', {
    maxZoom: 19
  }).addTo(AppState.map);

  AppState.markersLayer = L.layerGroup().addTo(AppState.map);
  updateUserMarkerOnMap();
}

function updateUserMarkerOnMap() {
  if (!AppState.map) return;
  const { lat, lng, name } = AppState.userLocation;

  if (AppState.userMarker) {
    AppState.map.removeLayer(AppState.userMarker);
  }

  const userIcon = L.divIcon({
    className: 'custom-user-marker',
    html: `<div class="user-pulse-marker" title="${name}"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8]
  });

  AppState.userMarker = L.marker([lat, lng], { icon: userIcon }).addTo(AppState.map);
  DOM.locationBadgeText.textContent = `기준: ${name}`;

  if (lat && lng) {
    AppState.map.setView([lat, lng], 12);
  }
}

/* ==========================================================================
   4. 검색 필터링 및 정렬 알고리즘
   ========================================================================== */

function getFilteredAndSortedSpots() {
  const query = AppState.searchQuery.trim().toLowerCase();
  
  let filtered = KPOP_DATA.spots.map(spot => {
    const dist = calculateHaversineDistance(
      AppState.userLocation.lat, AppState.userLocation.lng,
      spot.lat, spot.lng
    );
    return { ...spot, computedDistance: dist };
  });

  // 지역(Region) 필터 적용
  if (AppState.selectedRegion !== "전체") {
    filtered = filtered.filter(spot => spot.region === AppState.selectedRegion);
  }

  if (query) {
    filtered = filtered.filter(spot => {
      return (
        spot.name.toLowerCase().includes(query) ||
        spot.groupName.toLowerCase().includes(query) ||
        spot.memberName.toLowerCase().includes(query) ||
        spot.songTitle.toLowerCase().includes(query) ||
        spot.hometown.toLowerCase().includes(query) ||
        spot.tags.some(tag => tag.toLowerCase().includes(query))
      );
    });
  }

  if (AppState.activeCategory !== "all") {
    filtered = filtered.filter(spot => spot.category === AppState.activeCategory);
  }

  if (AppState.sortBy === "distance") {
    filtered.sort((a, b) => a.computedDistance - b.computedDistance);
  } else if (AppState.sortBy === "rating") {
    filtered.sort((a, b) => b.rating - a.rating);
  } else {
    filtered.sort((a, b) => b.recommendedScore - a.recommendedScore);
  }

  return filtered;
}

/* ==========================================================================
   5. 화면 렌더링 함수
   ========================================================================== */

function renderApp() {
  const spots = getFilteredAndSortedSpots();

  DOM.resultsCount.innerHTML = `탐색된 성지 <strong>${spots.length}</strong>개`;
  AppState.markersLayer.clearLayers();

  if (spots.length === 0) {
    DOM.cardsContainer.innerHTML = `
      <div style="text-align:center; padding:3rem 1rem; color:var(--text-muted);">
        <i class="fa-solid fa-compass" style="font-size:2rem; color:var(--primary-neon); margin-bottom:0.5rem;"></i>
        <p>검색된 성지순례 장소가 없습니다.</p>
      </div>
    `;
    return;
  }

  // Cards List
  DOM.cardsContainer.innerHTML = spots.map(spot => {
    const isSelected = spot.id === AppState.selectedSpotId;
    const timeEst = estimateTravelTime(spot.computedDistance, "walk");
    const categoryIcon = CATEGORY_ICONS[spot.category] || "fa-location-dot";
    
    // Nearby spots for list card
    const cardNearbyList = KPOP_DATA.spots
      .filter(s => s.id !== spot.id)
      .map(s => ({
        ...s,
        dist: calculateHaversineDistance(spot.lat, spot.lng, s.lat, s.lng)
      }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 2);

    const cardNearbyHtml = cardNearbyList.map(ns => `
      <div class="card-nearby-pill" data-id="${ns.id}">
        <img src="${ns.image}" class="ns-pill-thumb" />
        <span class="ns-pill-name">${ns.name.split(' ').slice(1, 3).join(' ')} (${ns.dist}km)</span>
      </div>
    `).join('');

    const gbCount = loadGuestbook(spot.id).length;

    return `
      <div class="spot-card ${isSelected ? 'selected' : ''}" data-id="${spot.id}">
        <div class="spot-card-top">
          <img src="${spot.image}" alt="${spot.name}" class="spot-thumb" loading="lazy" />
          <div class="spot-info">
            <div class="badge-row">
              <span class="badge-category"><i class="fa-solid ${categoryIcon}"></i> ${spot.category}</span>
              <span class="badge-idol">${spot.groupName} ${spot.memberName}</span>
            </div>
            <h3 class="spot-title">${spot.name}</h3>
            <div class="spot-dist">
              ${spot.computedDistance > 100 ? 
                `<i class="fa-solid fa-plane"></i> ${spot.computedDistance} km <span style="background:var(--primary-neon); color:#fff; padding:0.1rem 0.35rem; border-radius:4px; font-size:0.6rem; margin-left:0.25rem; font-weight:700;">KTX/비행기 추천</span>` :
                `<i class="fa-solid fa-location-arrow"></i> ${spot.computedDistance} km (${timeEst})`
              }
            </div>
          </div>
        </div>

        <div class="spot-episode-box">
          "${spot.episode}"
        </div>

        <!-- Eye-catching Neon Pink Guestbook Button on Card -->
        <button type="button" class="btn-guestbook-neon btn-card-gb-trigger" data-id="${spot.id}">
          <i class="fa-solid fa-camera-retro"></i> 📸 성지 방문인증 방명록 쓰기 (${gbCount})
        </button>

        <!-- Recommended Nearby Spots directly on Card -->
        <div class="card-nearby-section">
          <div class="card-nearby-header"><i class="fa-solid fa-compass"></i> 이 근처 추천 성지</div>
          <div class="card-nearby-items">
            ${cardNearbyHtml}
          </div>
        </div>

        <div class="spot-footer" style="margin-top: 0.4rem;">
          <div style="font-size:0.7rem; color:var(--text-muted);">
            ${spot.tags.slice(0, 2).join(' ')}
          </div>
          <button type="button" class="btn-sm btn-detail" data-id="${spot.id}">
            에피소드 & 길안내 <i class="fa-solid fa-chevron-right"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');

  // 지도 마커 표시
  const bounds = [];
  spots.forEach(spot => {
    bounds.push([spot.lat, spot.lng]);
    const isSelected = spot.id === AppState.selectedSpotId;

    const markerHtml = `
      <div class="marker-pin ${isSelected ? 'selected' : ''}">
        <i class="fa-solid ${CATEGORY_ICONS[spot.category] || 'fa-star'} marker-icon"></i>
      </div>
    `;

    const customIcon = L.divIcon({
      className: 'custom-leaflet-marker',
      html: markerHtml,
      iconSize: [32, 32],
      iconAnchor: [16, 32]
    });

    const marker = L.marker([spot.lat, spot.lng], { icon: customIcon })
      .addTo(AppState.markersLayer);

    marker.on('click', () => {
      selectSpot(spot.id);
      openSpotModal(spot.id);
    });
  });

  if (bounds.length > 0 && AppState.searchQuery) {
    AppState.map.fitBounds(bounds, { padding: [30, 30], maxZoom: 14 });
  }

  setTimeout(() => {
    if (AppState.map) AppState.map.invalidateSize();
  }, 50);
}

function selectSpot(spotId) {
  AppState.selectedSpotId = spotId;
  const spot = KPOP_DATA.spots.find(s => s.id === spotId);
  if (!spot) return;

  // 지도를 선택한 성지 중심으로 이동 및 크기 갱신
  AppState.map.setView([spot.lat, spot.lng], 14);
  setTimeout(() => {
    if (AppState.map) AppState.map.invalidateSize();
  }, 50);

  // 음악 플레이어 바 제목 업데이트
  DOM.musicTitle.textContent = `${spot.groupName} - ${spot.songTitle}`;

  // 해당 성지 카드 하이라이트
  document.querySelectorAll(".spot-card").forEach(card => {
    if (parseInt(card.dataset.id) === spotId) {
      card.style.borderColor = "var(--primary-neon)";
    } else {
      card.style.borderColor = "var(--border-glass)";
    }
  });
}

/* ==========================================================================
   6. 유튜브 공식 MV 플레이어 모달
   ========================================================================== */

function openYoutubePlayer(spotId) {
  const targetId = spotId || AppState.selectedSpotId || 1;
  const spot = KPOP_DATA.spots.find(s => s.id === targetId) || KPOP_DATA.spots[0];

  DOM.ytModalTitle.textContent = `${spot.groupName} - ${spot.songTitle}`;
  DOM.ytIframe.src = `https://www.youtube.com/embed/${spot.youtubeId}?autoplay=1&enablejsapi=1`;

  DOM.youtubeModal.classList.add("active");
}

function closeYoutubePlayer() {
  DOM.ytIframe.src = "";
  DOM.youtubeModal.classList.remove("active");
}

/* ==========================================================================
   7. Spot Detail & Navigation Modal
   ========================================================================== */

function openSpotModal(spotId) {
  const spot = KPOP_DATA.spots.find(s => s.id === spotId);
  if (!spot) return;

  AppState.selectedSpotId = spotId;
  const distKm = calculateHaversineDistance(
    AppState.userLocation.lat, AppState.userLocation.lng,
    spot.lat, spot.lng
  );

  DOM.modalImage.src = spot.image;
  DOM.modalSpotName.textContent = spot.name;
  DOM.modalIdolInfo.innerHTML = `<i class="fa-solid fa-music"></i> ${spot.groupName} ${spot.memberName}`;
  DOM.modalCategory.textContent = spot.category;
  DOM.modalEpisode.textContent = spot.episode;
  DOM.modalAddress.textContent = spot.address;
  DOM.modalSongBtnText.textContent = `'${spot.groupName} - ${spot.songTitle}' 공식 M/V 재생`;

  DOM.modalTags.innerHTML = spot.tags.map(tag => `<span>${tag}</span>`).join(' ');

  updateModalRouteInfo(distKm, AppState.activeTransportMode);

  DOM.btnKakaoMap.href = `https://map.kakao.com/link/to/${encodeURIComponent(spot.name)},${spot.lat},${spot.lng}`;
  DOM.btnNaverMap.href = `https://map.naver.com/v5/directions/-/-/${spot.lng},${spot.lat},${encodeURIComponent(spot.name)}/-/car`;

  // 구글 맵 경로 탐색용 이동 수단 매핑
  let googleTravelMode = "walking";
  if (AppState.activeTransportMode === "transit") {
    googleTravelMode = "transit";
  } else if (AppState.activeTransportMode === "car") {
    googleTravelMode = "driving";
  }
  DOM.btnGoogleMap.href = `https://www.google.com/maps/dir/?api=1&origin=${AppState.userLocation.lat},${AppState.userLocation.lng}&destination=${spot.lat},${spot.lng}&travelmode=${googleTravelMode}`;

  // 지도에 경로 폴리라인 그리기
  drawRouteOnMap(spot);

  // 주변 추천 성지 렌더링
  renderNearbyRecommendations(spot);

  DOM.spotModal.classList.add("active");
}

function updateModalRouteInfo(distKm, mode) {
  DOM.routeDistanceText.textContent = `${distKm} km`;
  DOM.routeTimeText.textContent = estimateTravelTime(distKm, mode);
}

function drawRouteOnMap(spot) {
  if (!AppState.map || !spot) return;

  // 기존 경로선 제거
  if (AppState.routePolyline) {
    AppState.map.removeLayer(AppState.routePolyline);
    AppState.routePolyline = null;
  }

  const userLatLng = [AppState.userLocation.lat, AppState.userLocation.lng];
  const spotLatLng = [spot.lat, spot.lng];

  // 이동 수단(Mode)에 따른 경로선 스타일 동적 설정
  let polylineOptions = {};
  const mode = AppState.activeTransportMode;
  
  if (mode === "walk") {
    polylineOptions = {
      color: "var(--accent-cyan)",
      dashArray: "8, 8",
      weight: 4,
      opacity: 0.85
    };
  } else if (mode === "transit") {
    polylineOptions = {
      color: "var(--accent-purple)",
      dashArray: "6, 6",
      weight: 4,
      opacity: 0.85
    };
  } else {
    polylineOptions = {
      color: "var(--primary-neon)",
      weight: 4,
      opacity: 0.85
    };
  }

  // 지도에 경로선(Polyline) 그리기
  AppState.routePolyline = L.polyline([userLatLng, spotLatLng], polylineOptions).addTo(AppState.map);

  // 경로가 한눈에 들어오도록 지도 영역 조정
  AppState.map.fitBounds([userLatLng, spotLatLng], { padding: [50, 50] });

  // 경로선 중앙에 예상 소요 시간 툴팁 추가
  const dist = calculateHaversineDistance(userLatLng[0], userLatLng[1], spotLatLng[0], spotLatLng[1]);
  const timeEst = estimateTravelTime(dist, mode);
  
  let tooltipText = "";
  if (dist > 100) {
    tooltipText = `KTX/비행기 추천 (약 2~3시간)`;
  } else {
    const modeLabel = mode === "walk" ? "도보" : (mode === "transit" ? "대중교통" : "차량");
    tooltipText = `${modeLabel} 약 ${timeEst}`;
  }

  const midLat = (userLatLng[0] + spotLatLng[0]) / 2;
  const midLng = (userLatLng[1] + spotLatLng[1]) / 2;

  AppState.routePolyline.bindTooltip(tooltipText, {
    permanent: true,
    direction: "center",
    className: "route-time-tooltip"
  }).openTooltip([midLat, midLng]);
}

function renderNearbyRecommendations(currentSpot) {
  if (!currentSpot) return;
  
  // 현재 성지 위치 기준으로 다른 모든 성지들과의 거리 계산
  const recommended = KPOP_DATA.spots
    .filter(spot => spot.id !== currentSpot.id)
    .map(spot => {
      const dist = calculateHaversineDistance(
        currentSpot.lat, currentSpot.lng,
        spot.lat, spot.lng
      );
      return { ...spot, computedDistance: dist };
    })
    .sort((a, b) => a.computedDistance - b.computedDistance)
    .slice(0, 3); // 가장 가까운 3곳

  DOM.nearbySpotsContainer.innerHTML = recommended.map(spot => {
    return `
      <button type="button" class="nearby-spot-item" data-id="${spot.id}">
        <img src="${spot.image}" alt="${spot.name}" class="nearby-thumb" />
        <div class="nearby-info">
          <div class="nearby-title">${spot.name}</div>
          <div class="nearby-meta">
            <span>${spot.groupName} ${spot.memberName}</span>
            <span class="nearby-dist"><i class="fa-solid fa-location-dot"></i> ${spot.computedDistance} km</span>
          </div>
        </div>
      </button>
    `;
  }).join('');
}

/* 방명록 데이터 및 로컬 저장소 함수 */
function loadGuestbook(spotId) {
  const gbData = JSON.parse(localStorage.getItem("kpop_guestbook") || "{}");
  return gbData[spotId] || [];
}

function saveGuestbook(spotId, nickname, message) {
  const gbData = JSON.parse(localStorage.getItem("kpop_guestbook") || "{}");
  if (!gbData[spotId]) {
    gbData[spotId] = [];
  }
  const timestamp = new Date().toLocaleString("ko-KR", { timeZone: "Asia/Seoul" });
  gbData[spotId].unshift({ nickname, message, timestamp });
  localStorage.setItem("kpop_guestbook", JSON.stringify(gbData));
}

function renderGuestbook(spotId) {
  const entries = loadGuestbook(spotId);
  DOM.gbCount.textContent = entries.length;
  const spot = KPOP_DATA.spots.find(s => s.id === spotId);
  DOM.guestbookSpotName.textContent = spot ? `${spot.groupName} ${spot.memberName} - ${spot.name}` : "";

  if (entries.length === 0) {
    DOM.guestbookList.innerHTML = `<div class="gb-empty">첫 번째 방문 인증을 남겨보세요! 📸</div>`;
  } else {
    DOM.guestbookList.innerHTML = entries.map(entry => `
      <div class="gb-item">
        <div class="gb-meta">
          <span>${escapeHtml(entry.nickname)}</span>
          <span class="gb-time">${entry.timestamp}</span>
        </div>
        <div class="gb-text">${escapeHtml(entry.message)}</div>
      </div>
    `).join('');
  }
}

function escapeHtml(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
  );
}

/* ==========================================================================
   8. 화면 뷰 전환 (지도 vs 리스트) 및 이벤트 리스너
   ========================================================================== */

function switchView(viewName) {
  AppState.activeView = viewName;
  
  if (viewName === "map") {
    DOM.mapSection.classList.add("active");
    DOM.listSection.classList.remove("active");
    DOM.tabMap.classList.add("active");
    DOM.tabList.classList.remove("active");
    DOM.tabMusic.classList.remove("active");

    // 지도가 정상적으로 렌더링되도록 크기 갱신
    setTimeout(() => {
      if (AppState.map) {
        AppState.map.invalidateSize();
      }
    }, 100);

  } else if (viewName === "list") {
    DOM.listSection.classList.add("active");
    DOM.mapSection.classList.remove("active");
    DOM.tabList.classList.add("active");
    DOM.tabMap.classList.remove("active");
    DOM.tabMusic.classList.remove("active");

  } else if (viewName === "music") {
    openYoutubePlayer(AppState.selectedSpotId);
  }
}

function initEventListeners() {
  // 검색창 입력 이벤트
  DOM.searchInput.addEventListener("input", (e) => {
    AppState.searchQuery = e.target.value;
    DOM.clearSearchBtn.style.display = AppState.searchQuery ? "block" : "none";
    renderApp();
  });

  DOM.clearSearchBtn.addEventListener("click", () => {
    DOM.searchInput.value = "";
    AppState.searchQuery = "";
    DOM.clearSearchBtn.style.display = "none";
    renderApp();
  });

  // 위치 선택 셀렉터
  DOM.locationSelect.addEventListener("change", (e) => {
    const idx = parseInt(e.target.value);
    const loc = KPOP_DATA.presetLocations[idx];
    if (loc) {
      AppState.selectedRegion = loc.region;
      AppState.userLocation = {
        lat: loc.lat,
        lng: loc.lng,
        name: loc.name,
        isGps: false
      };
      updateUserMarkerOnMap();
      AppState.map.setView([loc.lat, loc.lng], 11);
      renderApp();
    }
  });

  // GPS 위치 찾기 버튼
  DOM.gpsBtn.addEventListener("click", tryGetUserGeolocation);

  // 카테고리 필터 필
  DOM.categoryPills.addEventListener("click", (e) => {
    const pill = e.target.closest(".category-pill");
    if (!pill) return;
    document.querySelectorAll(".category-pill").forEach(p => p.classList.remove("active"));
    pill.classList.add("active");
    AppState.activeCategory = pill.dataset.category;
    renderApp();
  });

  // 정렬 선택 셀렉터
  DOM.sortSelect.addEventListener("change", (e) => {
    AppState.sortBy = e.target.value;
    renderApp();
  });

  // 하단 내비게이션 탭
  DOM.tabMap.addEventListener("click", () => switchView("map"));
  DOM.tabList.addEventListener("click", () => switchView("list"));
  DOM.tabMusic.addEventListener("click", () => openYoutubePlayer(AppState.selectedSpotId));

  // 미니 뮤직 플레이어 바 클릭
  DOM.musicPlayerBar.addEventListener("click", () => openYoutubePlayer(AppState.selectedSpotId));
  DOM.btnOpenYoutubePlayer.addEventListener("click", (e) => {
    e.stopPropagation();
    openYoutubePlayer(AppState.selectedSpotId);
  });

  // 유튜브 플레이어 모달 닫기
  DOM.ytModalCloseBtn.addEventListener("click", closeYoutubePlayer);
  DOM.youtubeModal.addEventListener("click", (e) => {
    if (e.target === DOM.youtubeModal) closeYoutubePlayer();
  });

  // 카드 클릭 이벤트
  DOM.cardsContainer.addEventListener("click", (e) => {
    const card = e.target.closest(".spot-card");
    if (!card) return;
    
    const id = parseInt(card.dataset.id);
    
    const gbTrigger = e.target.closest(".btn-card-gb-trigger");
    const nearbyPill = e.target.closest(".card-nearby-pill");

    if (gbTrigger) {
      e.stopPropagation();
      selectSpot(id);
      renderGuestbook(id);
      DOM.guestbookModal.classList.add("active");
    } else if (nearbyPill) {
      e.stopPropagation();
      const nearbyId = parseInt(nearbyPill.dataset.id);
      selectSpot(nearbyId);
      openSpotModal(nearbyId);
    } else {
      selectSpot(id);
      openSpotModal(id);
    }
  });

  // 상세정보 모달 내 공식 음악 재생 버튼
  DOM.btnModalPlayMusic.addEventListener("click", () => {
    openYoutubePlayer(AppState.selectedSpotId);
  });

  // 상세정보 모달 내 이동 수단 전환 이벤트
  DOM.routeModes.addEventListener("click", (e) => {
    const tab = e.target.closest(".route-tab");
    if (!tab) return;
    document.querySelectorAll(".route-tab").forEach(t => t.classList.remove("active"));
    tab.classList.add("active");
    AppState.activeTransportMode = tab.dataset.mode;
    
    const spot = KPOP_DATA.spots.find(s => s.id === AppState.selectedSpotId);
    if (spot) {
      const dist = calculateHaversineDistance(
        AppState.userLocation.lat, AppState.userLocation.lng,
        spot.lat, spot.lng
      );
      updateModalRouteInfo(dist, AppState.activeTransportMode);
      drawRouteOnMap(spot);

      // 구글 맵 이동 수단 및 최적 경로 주소 갱신
      let googleTravelMode = "walking";
      if (AppState.activeTransportMode === "transit") {
        googleTravelMode = "transit";
      } else if (AppState.activeTransportMode === "car") {
        googleTravelMode = "driving";
      }
      DOM.btnGoogleMap.href = `https://www.google.com/maps/dir/?api=1&origin=${AppState.userLocation.lat},${AppState.userLocation.lng}&destination=${spot.lat},${spot.lng}&travelmode=${googleTravelMode}`;
    }
  });

  // 상세정보 모달 닫기
  DOM.modalCloseBtn.addEventListener("click", () => {
    DOM.spotModal.classList.remove("active");
    if (AppState.routePolyline) {
      AppState.map.removeLayer(AppState.routePolyline);
      AppState.routePolyline = null;
    }
  });
  DOM.spotModal.addEventListener("click", (e) => {
    if (e.target === DOM.spotModal) {
      DOM.spotModal.classList.remove("active");
      if (AppState.routePolyline) {
        AppState.map.removeLayer(AppState.routePolyline);
        AppState.routePolyline = null;
      }
    }
  });

  // 방명록 모달 열기
  DOM.btnOpenGuestbook.addEventListener("click", () => {
    renderGuestbook(AppState.selectedSpotId);
    DOM.guestbookModal.classList.add("active");
  });

  // 방명록 모달 닫기
  DOM.guestbookCloseBtn.addEventListener("click", () => {
    DOM.guestbookModal.classList.remove("active");
  });
  DOM.guestbookModal.addEventListener("click", (e) => {
    if (e.target === DOM.guestbookModal) {
      DOM.guestbookModal.classList.remove("active");
    }
  });

  // 방명록 내용 등록
  DOM.guestbookForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const nickname = DOM.gbNickname.value.trim();
    const message = DOM.gbMessage.value.trim();
    if (!nickname || !message) return;

    saveGuestbook(AppState.selectedSpotId, nickname, message);
    DOM.gbNickname.value = "";
    DOM.gbMessage.value = "";
    renderGuestbook(AppState.selectedSpotId);
  });

  // 주변 추천 성지 목록 클릭
  DOM.nearbySpotsContainer.addEventListener("click", (e) => {
    const item = e.target.closest(".nearby-spot-item");
    if (item) {
      const id = parseInt(item.dataset.id);
      selectSpot(id);
      openSpotModal(id);
    }
  });

  // 창 크기 변경 시 지도 영역 보정
  window.addEventListener("resize", () => {
    if (AppState.map) AppState.map.invalidateSize();
  });
}
