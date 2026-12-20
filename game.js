/* SPLIT 100 — game.js (index.html 에서 분리됨, 로직 변경 없음) */
(function () {
  'use strict';

  // =========================================================================
  // [GitHub Pages 배포용 Firebase 실시간 리더보드 설정]
  // Firebase 콘솔(console.firebase.google.com)에서 발급받은 웹 앱 설정값을 아래에
  // 입력하면 전 세계·친구 실시간 랭킹(scores_30, scores_50, scores_100)이 자동 활성화됩니다.
  // 비워두면 자동으로 현재 기기의 실제 기록만 저장하는 로컬 모드로 안전하게 작동합니다.
  // =========================================================================
  const CUSTOM_FIREBASE_CONFIG = {
  apiKey: "AIzaSyCr1n5_0Q8ahDweb-W5wy3IA0TKsSE2UBE",
  authDomain: "split100-4378c.firebaseapp.com",
  projectId: "split100-4378c",
  storageBucket: "split100-4378c.firebasestorage.app",
  messagingSenderId: "619054950902",
  appId: "1:619054950902:web:5fbf2d1f376bb6e5077fd7"
  };

  // Apple Developer / Meta 개발자 콘솔 OAuth 설정 완료 후 true로 전환
  const ENABLE_REAL_OAUTH = false;

  // =========================================================================
  // [전면 광고 노출 빈도 및 AdMob 설정]
  // - 완주(성공): 매 판 즉시 3초 전면 광고 노출 + 연속 실패 카운트 초기화
  // - 게임오버(실패): failAdThreshold(3회) 연속 실패 시에만 광고 노출 후 초기화
  //   (1~2회 연속 실패 시 광고 생략 -> 빠른 재도전)
  // =========================================================================
  const AD_CONFIG = {
    enabled: true,
    countdownSec: 3,
    failAdThreshold: 3,
    admobIosInterstitialId: 'ca-app-pub-2394165762753364/1503801588'
  };

  // Daily Challenge: 3 fails per UTC day locks further attempts until the next day
  const DAILY_MAX_FAILS = 3;

  // -------------------- SAFE HELPERS & STORAGE --------------------
  function $(id) { return document.getElementById(id); }
  function on(id, ev, fn) {
    var el = $(id);
    if (el) el.addEventListener(ev, fn);
  }
  function safeStr(v) { return (v === null || v === undefined) ? '' : String(v); }

  const memStore = {};
  const safeStorage = {
    get: function (k, def) {
      try {
        var v = window.localStorage.getItem(k);
        return v === null ? def : v;
      } catch (e) {
        return (k in memStore) ? memStore[k] : def;
      }
    },
    set: function (k, v) {
      memStore[k] = String(v);
      try { window.localStorage.setItem(k, String(v)); } catch (e) {}
    },
    remove: function (k) {
      delete memStore[k];
      try { window.localStorage.removeItem(k); } catch (e) {}
    },
    getJSON: function (k, def) {
      try {
        var raw = this.get(k, '');
        return raw ? JSON.parse(raw) : def;
      } catch (e) {
        return def;
      }
    },
    setJSON: function (k, obj) {
      try { this.set(k, JSON.stringify(obj)); } catch (e) {}
    }
  };

  // 기기당 하나의 유저 ID만 사용: 최초 1회 생성해 localStorage에 고정 저장하고,
  // 닉네임/국가/프로필을 바꿔도 항상 같은 ID를 재사용한다.
  function getDeviceUid() {
    var uid = safeStorage.get('split100_device_uid', '');
    if (uid) return uid;
    // 기존 프로필이 있으면 그 ID를 기기 ID로 승계해 기존 기록과 이어지게 한다.
    var prof = safeStorage.getJSON('split100_profile_v2', null);
    uid = (prof && prof.uid) ? prof.uid
      : ('dv_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4));
    safeStorage.set('split100_device_uid', uid);
    return uid;
  }

  // -------------------- BILINGUAL I18N (KO / EN) --------------------
  const I18N = {
    ko: {
      play: '게임 시작',
      settings: '설정',
      shop: '상점',
      rank: '랭크',
      free: '무료',
      guest: '게스트',
      home: '홈',
      selectBlocks: '블록 수 선택',
      exit: '나가기',
      rem: '남은 블록',
      time: '시간',
      privTitle: '개인정보 수집 및 이용 동의',
      privDesc: 'SPLIT 100은 글로벌 리더보드 기록 저장, 게임 설정 유지 및 맞춤형 광고 제공을 위해 기기 식별 정보와 게임 기록을 처리할 수 있습니다.',
      privMore: '자세히 보기',
      privMoreHtml: '• 필수 항목: 로컬 설정(언어, 테마, 사운드), 게임 기록<br/>• 선택 항목: 프로필 생성 시 닉네임·국가 코드(Firebase 리더보드 전송), 맞춤형 광고를 위한 광고 식별자(AdMob)<br/>• 비맞춤형 광고로 시작하기를 선택하면 광고 식별자 기반 맞춤 광고 없이 광고가 표시됩니다.<br/>• 동의 설정은 [설정 &gt; 개인정보 설정]에서 언제든 변경할 수 있습니다.',
      privAgree: '맞춤형 광고 동의하고 시작하기',
      privEssential: '비맞춤형 광고로 시작하기',
      loginTitle: '로그인 방식 선택',
      close: '닫기',
      loginSub: '랭킹에 기록을 등록하려면 닉네임과 국가를 정해 프로필을 만드세요.',
      btnApple: 'Apple로 로그인',
      btnFb: 'Facebook으로 로그인',
      btnNickname: '닉네임으로 시작하기',
      btnGuest: '게스트로 계속하기 (랭킹 등록 불가)',
      providerApple: 'Apple 계정',
      providerFb: 'Facebook 계정',
      providerLocal: '닉네임 프로필',
      nickLabel: '닉네임 (최대 10자, 공백 불가)',
      nickErr: '공백 없이 1~10자로 입력해 주세요.',
      countryLabel: '국가 선택',
      searchCountry: '국가 검색...',
      back: '이전',
      done: '완료',
      setTitle: '설정',
      setBgm: '배경음악 (BGM)',
      setSfx: '효과음 (SFX)',
      test: '사운드 테스트',
      soundTestOk: '효과음 재생 완료! (소리가 안 나면 미디어 음량을 올려주세요)',
      setLang: '언어',
      setPrivacy: '개인정보 설정',
      edit: '수정',
      logout: '로그아웃',
      shopTitle: '블록 테마 상점',
      shopSub: '현재 모든 테마 무료 적용 가능',
      equipped: '적용 중',
      useFree: '무료 적용',
      rankTitle: '랭크',
      rankTable: '등급표',
      rankList: '순위표',
      global: '글로벌',
      friends: '친구',
      guestBanner: '로그인해야 랭킹에 기록을 등록할 수 있어요.',
      friendPh: '친구 닉네임 입력',
      add: '추가',
      noRecords: '등록된 기록이 아직 없습니다.',
      noFriends: '친구를 추가하면 친구들끼리 순위를 비교할 수 있어요.',
      world1: 'WORLD #1',
      myBest: '내 최고',
      blocksCap: 'BLOCKS',
      adHeadline: 'AdMob 전면 광고 영역',
      adSub: 'App Store 출시 후 실제 AdMob 전면 광고로 자동 연동됩니다.',
      adCta: '자세히 보기',
      adClose: '결과 보기',
      adCtaToast: '테스트 광고 화면입니다.',
      luckLabel: '이번 판 패턴 운',
      luckHot: '역대급 꿀패턴',
      luckBal: '밸런스 패턴',
      luckHard: '극악 지그재그',
      resGuestSubmit: '로그인하고 지금 기록 랭킹 등록하기',
      share: '공유',
      retry: '새 도전',
      failTitle: 'GAME OVER',
      fastRetryHint: '빠른 재도전 · 광고 없음',
      shareTitle: '결과 이미지',
      copyImg: '이미지 복사',
      savePng: 'PNG 저장',
      toastLoggedOut: '로그아웃되었습니다.',
      toastScoreSaved: '랭킹에 기록이 등록되었습니다!',
      toastSaved: 'PNG 이미지를 저장했습니다.',
      toastCopied: '결과 이미지를 클립보드에 복사했습니다.',
      toastCopyFail: '브라우저 제한으로 PNG 저장 버튼을 이용해 주세요.',
      anonymous: '익명',
      dailyBadge: '데일리 챌린지',
      dailyTitle: '오늘의 100블록',
      dailySamePattern: '전 세계 동일 패턴',
      dailyTriesLeft: '남은 기회',
      dailyLocked: '오늘의 도전 종료 · 내일 다시 도전',
      dailyLockedToast: '오늘의 데일리 챌린지 기회(3회)를 모두 사용했습니다.',
      dailyRankTab: '오늘 100',
      dailyFailRemain: '오늘 데일리 남은 기회',
      dailyFailOver: '오늘의 데일리 도전이 종료되었습니다 (내일 다시 도전)'
    },
    en: {
      play: 'PLAY',
      settings: 'Settings',
      shop: 'Shop',
      rank: 'Rank',
      free: 'FREE',
      guest: 'Guest',
      home: 'Home',
      selectBlocks: 'SELECT BLOCKS',
      exit: 'Exit',
      rem: 'LEFT',
      time: 'TIME',
      privTitle: 'Privacy & Data Consent',
      privDesc: 'SPLIT 100 may process device identifiers and game records to save leaderboard scores, preserve preferences, and serve ads.',
      privMore: 'Learn more',
      privMoreHtml: '• Essential: local preferences (language, theme, sound) and game records<br/>• Optional: nickname &amp; country when you create a profile (sent to the Firebase leaderboard), advertising identifier for personalized ads (AdMob)<br/>• Choosing non-personalized ads shows ads without identifier-based personalization.<br/>• You can update consent anytime under [Settings &gt; Privacy].',
      privAgree: 'Agree to personalized ads & start',
      privEssential: 'Start with non-personalized ads',
      loginTitle: 'Choose Sign-in',
      close: 'Close',
      loginSub: 'Create a nickname profile to submit scores to the global leaderboard.',
      btnApple: 'Sign in with Apple',
      btnFb: 'Sign in with Facebook',
      btnNickname: 'Start with a nickname',
      btnGuest: 'Continue as Guest (No Ranking)',
      providerApple: 'Apple Account',
      providerFb: 'Facebook Account',
      providerLocal: 'Nickname profile',
      nickLabel: 'Nickname (Max 10 chars, no spaces)',
      nickErr: 'Enter 1–10 characters without spaces.',
      countryLabel: 'Country',
      searchCountry: 'Search country...',
      back: 'Back',
      done: 'Done',
      setTitle: 'Settings',
      setBgm: 'Music (BGM)',
      setSfx: 'Sound FX (SFX)',
      test: 'Sound Test',
      soundTestOk: 'Sound played! (Check device media volume if muted)',
      setLang: 'Language',
      setPrivacy: 'Privacy',
      edit: 'Edit',
      logout: 'Logout',
      shopTitle: 'Block Theme Shop',
      shopSub: 'All themes are currently FREE to equip',
      equipped: 'In Use',
      useFree: 'Free Equip',
      rankTitle: 'RANK',
      rankTable: 'Rank Table',
      rankList: 'Leaderboard',
      global: 'Global',
      friends: 'Friends',
      guestBanner: 'Sign in to submit your scores to the leaderboard.',
      friendPh: 'Enter friend nickname',
      add: 'Add',
      noRecords: 'No records yet. Be the first!',
      noFriends: 'Add friend nicknames to compare records.',
      world1: 'WORLD #1',
      myBest: 'MY BEST',
      blocksCap: 'BLOCKS',
      adHeadline: 'AdMob Interstitial Slot',
      adSub: 'Automatically connects to live AdMob ads after App Store launch.',
      adCta: 'Learn More',
      adClose: 'View Result',
      adCtaToast: 'This is a test interstitial ad.',
      luckLabel: 'Pattern Luck',
      luckHot: 'Lucky Flow',
      luckBal: 'Balanced Pattern',
      luckHard: 'Chaos Zigzag',
      resGuestSubmit: 'Sign in to Submit This Score',
      share: 'Share',
      retry: 'New Challenge',
      failTitle: 'GAME OVER',
      fastRetryHint: 'Fast Retry · No Ad',
      shareTitle: 'Result Image',
      copyImg: 'Copy Image',
      savePng: 'Save PNG',
      toastLoggedOut: 'Logged out.',
      toastScoreSaved: 'Score submitted to leaderboard!',
      toastSaved: 'PNG image saved.',
      toastCopied: 'Result image copied to clipboard.',
      toastCopyFail: 'Clipboard blocked; please use Save PNG.',
      anonymous: 'Anonymous',
      dailyBadge: 'DAILY CHALLENGE',
      dailyTitle: 'DAILY 100',
      dailySamePattern: 'Same Pattern Worldwide',
      dailyTriesLeft: 'Tries Left',
      dailyLocked: 'Locked Today · Retry Tomorrow',
      dailyLockedToast: 'All 3 Daily Challenge attempts used today.',
      dailyRankTab: 'DAILY',
      dailyFailRemain: 'Daily tries left',
      dailyFailOver: 'Daily Challenge locked until tomorrow'
    }
  };

  // -------------------- DAILY CHALLENGE SEED & ATTEMPT LIMIT --------------------
  function getTodayDateKey() {
    var d = new Date();
    var y = d.getUTCFullYear();
    var m = String(d.getUTCMonth() + 1).padStart(2, '0');
    var day = String(d.getUTCDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  // Deterministic 100-block pattern shared worldwide for each UTC date
  function generateDailyBlocks(dateKey) {
    var seed = 2166136261;
    var str = 'SPLIT100_DAILY_' + dateKey;
    for (var i = 0; i < str.length; i++) {
      seed ^= str.charCodeAt(i);
      seed = Math.imul(seed, 16777619);
    }
    seed = seed >>> 0;
    function nextRand() {
      seed = (seed + 0x6D2B79F5) >>> 0;
      var x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    }
    var arr = [];
    for (var k = 0; k < 100; k++) {
      arr.push(nextRand() < 0.5 ? 'red' : 'blue');
    }
    return arr;
  }

  function getDailyFailCount() {
    var today = getTodayDateKey();
    var rec = safeStorage.getJSON('split100_daily_fails', null);
    if (!rec || rec.date !== today) return 0;
    return Math.max(0, Number(rec.count) || 0);
  }

  function incrementDailyFailCount() {
    var today = getTodayDateKey();
    var next = getDailyFailCount() + 1;
    safeStorage.setJSON('split100_daily_fails', { date: today, count: next });
    return next;
  }

  function isDailyLocked() {
    return getDailyFailCount() >= DAILY_MAX_FAILS;
  }

  function getBlockCountForMode(mode) {
    return mode === 'daily' ? 100 : Number(mode);
  }

  // -------------------- 26 COUNTRIES + HIGH-QUALITY INLINE SVG FLAGS --------------------
  const COUNTRIES = [
    { code: 'KR', ko: '대한민국', en: 'South Korea' },
    { code: 'US', ko: '미국', en: 'United States' },
    { code: 'JP', ko: '일본', en: 'Japan' },
    { code: 'HU', ko: '헝가리', en: 'Hungary' },
    { code: 'DE', ko: '독일', en: 'Germany' },
    { code: 'GB', ko: '영국', en: 'United Kingdom' },
    { code: 'FR', ko: '프랑스', en: 'France' },
    { code: 'CA', ko: '캐나다', en: 'Canada' },
    { code: 'AU', ko: '호주', en: 'Australia' },
    { code: 'CN', ko: '중국', en: 'China' },
    { code: 'TW', ko: '대만', en: 'Taiwan' },
    { code: 'VN', ko: '베트남', en: 'Vietnam' },
    { code: 'TH', ko: '태국', en: 'Thailand' },
    { code: 'SG', ko: '싱가포르', en: 'Singapore' },
    { code: 'PH', ko: '필리핀', en: 'Philippines' },
    { code: 'ID', ko: '인도네시아', en: 'Indonesia' },
    { code: 'IN', ko: '인도', en: 'India' },
    { code: 'BR', ko: '브라질', en: 'Brazil' },
    { code: 'MX', ko: '멕시코', en: 'Mexico' },
    { code: 'ES', ko: '스페인', en: 'Spain' },
    { code: 'IT', ko: '이탈리아', en: 'Italy' },
    { code: 'NL', ko: '네덜란드', en: 'Netherlands' },
    { code: 'SE', ko: '스웨덴', en: 'Sweden' },
    { code: 'CH', ko: '스위스', en: 'Switzerland' },
    { code: 'PL', ko: '폴란드', en: 'Poland' },
    { code: 'UA', ko: '우크라이나', en: 'Ukraine' }
  ];

  function getCountry(code) {
    var c = safeStr(code).toUpperCase();
    return COUNTRIES.find(function (x) { return x.code === c; }) || COUNTRIES[0];
  }

  let flagUidSeq = 0;
  function flagSvg(code, w, h) {
    w = w || 22;
    h = h || 15;
    var c = getCountry(code).code;
    var cid = 'fc' + (++flagUidSeq);
    var b = '';
    switch (c) {
      case 'KR':
        b = '<rect width="36" height="24" fill="#ffffff"/>' +
            '<g transform="translate(18,12) rotate(-33)">' +
              '<path d="M-5.2,0 A5.2,5.2 0 0,1 5.2,0 A2.6,2.6 0 0,1 0,0 A2.6,2.6 0 0,0 -5.2,0 Z" fill="#cd2e3a"/>' +
              '<path d="M5.2,0 A5.2,5.2 0 0,1 -5.2,0 A2.6,2.6 0 0,1 0,0 A2.6,2.6 0 0,0 5.2,0 Z" fill="#0047a0"/>' +
            '</g>' +
            '<g transform="translate(8,6) rotate(-33)" fill="#111827">' +
              '<rect x="-3.2" y="-2.2" width="6.4" height="1"/><rect x="-3.2" y="-0.5" width="6.4" height="1"/><rect x="-3.2" y="1.2" width="6.4" height="1"/>' +
            '</g>' +
            '<g transform="translate(28,6) rotate(33)" fill="#111827">' +
              '<rect x="-3.2" y="-2.2" width="2.8" height="1"/><rect x="0.4" y="-2.2" width="2.8" height="1"/>' +
              '<rect x="-3.2" y="-0.5" width="6.4" height="1"/>' +
              '<rect x="-3.2" y="1.2" width="2.8" height="1"/><rect x="0.4" y="1.2" width="2.8" height="1"/>' +
            '</g>' +
            '<g transform="translate(8,18) rotate(33)" fill="#111827">' +
              '<rect x="-3.2" y="-2.2" width="6.4" height="1"/>' +
              '<rect x="-3.2" y="-0.5" width="2.8" height="1"/><rect x="0.4" y="-0.5" width="2.8" height="1"/>' +
              '<rect x="-3.2" y="1.2" width="6.4" height="1"/>' +
            '</g>' +
            '<g transform="translate(28,18) rotate(-33)" fill="#111827">' +
              '<rect x="-3.2" y="-2.2" width="2.8" height="1"/><rect x="0.4" y="-2.2" width="2.8" height="1"/>' +
              '<rect x="-3.2" y="-0.5" width="2.8" height="1"/><rect x="0.4" y="-0.5" width="2.8" height="1"/>' +
              '<rect x="-3.2" y="1.2" width="2.8" height="1"/><rect x="0.4" y="1.2" width="2.8" height="1"/>' +
            '</g>';
        break;
      case 'US':
        b = '<rect width="36" height="24" fill="#ffffff"/>' +
            '<g fill="#b22234">' +
              '<rect y="0" width="36" height="1.85"/><rect y="3.7" width="36" height="1.85"/><rect y="7.4" width="36" height="1.85"/>' +
              '<rect y="11.1" width="36" height="1.85"/><rect y="14.8" width="36" height="1.85"/><rect y="18.5" width="36" height="1.85"/><rect y="22.15" width="36" height="1.85"/>' +
            '</g>' +
            '<rect width="15.5" height="12.95" fill="#3c3b6e"/>' +
            '<g fill="#ffffff">' +
              '<circle cx="2.5" cy="2.3" r="0.7"/><circle cx="5.8" cy="2.3" r="0.7"/><circle cx="9.1" cy="2.3" r="0.7"/><circle cx="12.4" cy="2.3" r="0.7"/>' +
              '<circle cx="4.1" cy="4.4" r="0.7"/><circle cx="7.4" cy="4.4" r="0.7"/><circle cx="10.7" cy="4.4" r="0.7"/>' +
              '<circle cx="2.5" cy="6.5" r="0.7"/><circle cx="5.8" cy="6.5" r="0.7"/><circle cx="9.1" cy="6.5" r="0.7"/><circle cx="12.4" cy="6.5" r="0.7"/>' +
              '<circle cx="4.1" cy="8.6" r="0.7"/><circle cx="7.4" cy="8.6" r="0.7"/><circle cx="10.7" cy="8.6" r="0.7"/>' +
              '<circle cx="2.5" cy="10.7" r="0.7"/><circle cx="5.8" cy="10.7" r="0.7"/><circle cx="9.1" cy="10.7" r="0.7"/><circle cx="12.4" cy="10.7" r="0.7"/>' +
            '</g>';
        break;
      case 'JP':
        b = '<rect width="36" height="24" fill="#ffffff"/><circle cx="18" cy="12" r="6.4" fill="#bc002d"/>';
        break;
      case 'GB':
        b = '<rect width="36" height="24" fill="#012169"/>' +
            '<path d="M0,0 L36,24 M36,0 L0,24" stroke="#ffffff" stroke-width="4.4"/>' +
            '<path d="M0,0 L36,24 M36,0 L0,24" stroke="#c8102e" stroke-width="1.8"/>' +
            '<path d="M18,0 V24 M0,12 H36" stroke="#ffffff" stroke-width="6.6"/>' +
            '<path d="M18,0 V24 M0,12 H36" stroke="#c8102e" stroke-width="3.8"/>';
        break;
      case 'CA':
        b = '<rect width="36" height="24" fill="#ffffff"/><rect width="9" height="24" fill="#d80621"/><rect x="27" width="9" height="24" fill="#d80621"/>' +
            '<path d="M18,4.8 L19.4,8.2 L22.2,7.2 L21.1,10.8 L24.2,10.5 L22.2,13.2 L23.2,14.8 L19.4,14.5 L18.7,18.8 L17.3,18.8 L16.6,14.5 L12.8,14.8 L13.8,13.2 L11.8,10.5 L14.9,10.8 L13.8,7.2 L16.6,8.2 Z" fill="#d80621"/>';
        break;
      case 'AU':
        b = '<rect width="36" height="24" fill="#00008b"/>' +
            '<rect width="16" height="11" fill="#012169"/>' +
            '<path d="M0,0 L16,11 M16,0 L0,11" stroke="#fff" stroke-width="2.1"/>' +
            '<path d="M0,0 L16,11 M16,0 L0,11" stroke="#c8102e" stroke-width="0.9"/>' +
            '<path d="M8,0 V11 M0,5.5 H16" stroke="#fff" stroke-width="3"/>' +
            '<path d="M8,0 V11 M0,5.5 H16" stroke="#c8102e" stroke-width="1.7"/>' +
            '<g fill="#ffffff"><circle cx="8" cy="17.5" r="2.1"/><circle cx="26.5" cy="5.5" r="1.3"/><circle cx="23.5" cy="11" r="1.3"/><circle cx="30" cy="10" r="1.2"/><circle cx="26.5" cy="17.5" r="1.5"/><circle cx="29" cy="14" r="0.8"/></g>';
        break;
      case 'CN':
        b = '<rect width="36" height="24" fill="#de2910"/>' +
            '<polygon points="7,4.2 8.1,7.4 11.4,7.4 8.7,9.3 9.7,12.4 7,10.5 4.3,12.4 5.3,9.3 2.6,7.4 5.9,7.4" fill="#ffde00"/>' +
            '<g fill="#ffde00"><circle cx="13.5" cy="4.2" r="1.1"/><circle cx="15.5" cy="6.8" r="1.1"/><circle cx="15.5" cy="10.2" r="1.1"/><circle cx="13.5" cy="12.6" r="1.1"/></g>';
        break;
      case 'TW':
        b = '<rect width="36" height="24" fill="#fe0000"/><rect width="18" height="12" fill="#000095"/>' +
            '<circle cx="9" cy="6" r="3.2" fill="#ffffff"/><circle cx="9" cy="6" r="2.1" fill="#000095"/><circle cx="9" cy="6" r="1.7" fill="#ffffff"/>';
        break;
      case 'VN':
        b = '<rect width="36" height="24" fill="#da251d"/>' +
            '<polygon points="18,5.2 19.7,10.2 25,10.2 20.7,13.3 22.3,18.4 18,15.3 13.7,18.4 15.3,13.3 11,10.2 16.3,10.2" fill="#ffff00"/>';
        break;
      case 'TH':
        b = '<rect width="36" height="24" fill="#a51931"/><rect y="4" width="36" height="16" fill="#ffffff"/><rect y="8" width="36" height="8" fill="#2d2a4a"/>';
        break;
      case 'SG':
        b = '<rect width="36" height="12" fill="#ef3340"/><rect y="12" width="36" height="12" fill="#ffffff"/>' +
            '<circle cx="8.5" cy="6" r="3.8" fill="#ffffff"/><circle cx="10.1" cy="6" r="3.2" fill="#ef3340"/>' +
            '<g fill="#ffffff"><circle cx="12.6" cy="4.4" r="0.75"/><circle cx="14.6" cy="5.7" r="0.75"/><circle cx="13.8" cy="8" r="0.75"/><circle cx="11.4" cy="8" r="0.75"/><circle cx="10.8" cy="5.7" r="0.75"/></g>';
        break;
      case 'PH':
        b = '<rect width="36" height="12" fill="#0038a8"/><rect y="12" width="36" height="12" fill="#ce1126"/>' +
            '<polygon points="0,0 15.5,12 0,24" fill="#ffffff"/>' +
            '<circle cx="5.2" cy="12" r="2.4" fill="#fcd116"/>' +
            '<g fill="#fcd116"><circle cx="2" cy="3.8" r="0.9"/><circle cx="2" cy="20.2" r="0.9"/><circle cx="11.5" cy="12" r="0.9"/></g>';
        break;
      case 'IN':
        b = '<rect width="36" height="8" fill="#ff9933"/><rect y="8" width="36" height="8" fill="#ffffff"/><rect y="16" width="36" height="8" fill="#138808"/>' +
            '<circle cx="18" cy="12" r="3.1" fill="none" stroke="#000080" stroke-width="0.9"/><circle cx="18" cy="12" r="0.9" fill="#000080"/>';
        break;
      case 'BR':
        b = '<rect width="36" height="24" fill="#009c3b"/><polygon points="18,2.6 32.5,12 18,21.4 3.5,12" fill="#ffdf00"/>' +
            '<circle cx="18" cy="12" r="5" fill="#002776"/><path d="M13.4,11.2 Q18,9.8 22.8,13.2" fill="none" stroke="#ffffff" stroke-width="1.2"/>';
        break;
      case 'MX':
        b = '<rect width="12" height="24" fill="#006847"/><rect x="12" width="12" height="24" fill="#ffffff"/><rect x="24" width="12" height="24" fill="#ce1126"/>' +
            '<circle cx="18" cy="12" r="2.7" fill="#7c4a1d"/><path d="M15.4,13.8 Q18,15.8 20.6,13.8" fill="none" stroke="#006847" stroke-width="1.1"/>';
        break;
      case 'ES':
        b = '<rect width="36" height="24" fill="#aa151b"/><rect y="6" width="36" height="12" fill="#f1bf00"/>' +
            '<rect x="8.5" y="9" width="4.4" height="6" rx="1" fill="#aa151b"/><rect x="9.5" y="10" width="2.4" height="3.2" fill="#f1bf00"/>';
        break;
      case 'SE':
        b = '<rect width="36" height="24" fill="#006aa7"/><rect x="10.5" width="4.5" height="24" fill="#fecc00"/><rect y="9.75" width="36" height="4.5" fill="#fecc00"/>';
        break;
      case 'CH':
        b = '<rect width="36" height="24" fill="#d52b1e"/><rect x="15.2" y="5.5" width="5.6" height="13" rx="0.6" fill="#ffffff"/><rect x="11.5" y="9.2" width="13" height="5.6" rx="0.6" fill="#ffffff"/>';
        break;
      case 'HU': b = '<rect width="36" height="8" fill="#ce2939"/><rect y="8" width="36" height="8" fill="#ffffff"/><rect y="16" width="36" height="8" fill="#477050"/>'; break;
      case 'DE': b = '<rect width="36" height="8" fill="#111827"/><rect y="8" width="36" height="8" fill="#dd0000"/><rect y="16" width="36" height="8" fill="#ffce00"/>'; break;
      case 'FR': b = '<rect width="12" height="24" fill="#0055a4"/><rect x="12" width="12" height="24" fill="#ffffff"/><rect x="24" width="12" height="24" fill="#ef4135"/>'; break;
      case 'IT': b = '<rect width="12" height="24" fill="#009246"/><rect x="12" width="12" height="24" fill="#ffffff"/><rect x="24" width="12" height="24" fill="#ce2b37"/>'; break;
      case 'NL': b = '<rect width="36" height="8" fill="#ae1c28"/><rect y="8" width="36" height="8" fill="#ffffff"/><rect y="16" width="36" height="8" fill="#21468b"/>'; break;
      case 'PL': b = '<rect width="36" height="12" fill="#ffffff"/><rect y="12" width="36" height="12" fill="#dc143c"/>'; break;
      case 'ID': b = '<rect width="36" height="12" fill="#ce1126"/><rect y="12" width="36" height="12" fill="#ffffff"/>'; break;
      case 'UA': b = '<rect width="36" height="12" fill="#0057b7"/><rect y="12" width="36" height="12" fill="#ffd700"/>'; break;
      default:   b = '<rect width="36" height="24" fill="#334155"/>';
    }
    return '<svg width="' + w + '" height="' + h + '" viewBox="0 0 36 24" style="flex-shrink:0;display:inline-block;vertical-align:middle;">' +
      '<defs><clipPath id="' + cid + '"><rect width="36" height="24" rx="3.2" ry="3.2"/></clipPath>' +
      '<linearGradient id="' + cid + 'g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff" stop-opacity="0.22"/><stop offset="48%" stop-color="#fff" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.16"/></linearGradient></defs>' +
      '<g clip-path="url(#' + cid + ')">' + b + '<rect width="36" height="24" fill="url(#' + cid + 'g)"/></g>' +
      '<rect x="0.5" y="0.5" width="35" height="23" rx="3" ry="3" fill="none" stroke="rgba(255,255,255,0.24)" stroke-width="1"/></svg>';
  }

  // -------------------- 6 FREE THEMES (IAP-READY STRUCTURE) --------------------
  const THEMES = [
    { id: 'classic', cls: 'theme-classic', ko: '클래식 네모', en: 'Classic Square', padL: 'RED', padR: 'BLUE', dotGrad: 'linear-gradient(45deg, #ff5674, #2d7ff9)', price: 0 },
    { id: 'brick', cls: 'theme-brick', ko: '둥근 벽돌', en: 'Rounded Brick', padL: 'CLAY', padR: 'SLATE', dotGrad: 'linear-gradient(45deg, #e57150, #5e82a3)', price: 0 },
    { id: 'leaf', cls: 'theme-leaf', ko: '가을 낙엽', en: 'Autumn Leaf', padL: 'MAPLE', padR: 'GOLD', dotGrad: 'linear-gradient(45deg, #ef4b38, #f7c948)', price: 0 },
    { id: 'crystal', cls: 'theme-crystal', ko: '네온 크리스탈', en: 'Neon Crystal', padL: 'PINK', padR: 'CYAN', dotGrad: 'linear-gradient(45deg, #ff52c2, #22d3ee)', price: 0 },
    { id: 'wood', cls: 'theme-wood', ko: '우드 타일', en: 'Wood Tile', padL: 'CHERRY', padR: 'OAK', dotGrad: 'linear-gradient(45deg, #b83d28, #d9a45b)', price: 0 },
    { id: 'bubble', cls: 'theme-bubble', ko: '버블 젤리', en: 'Bubble Jelly', padL: 'PURPLE', padR: 'BLUE', dotGrad: 'linear-gradient(45deg, #c084fc, #38bdf8)', price: 0 }
  ];
  function getTheme(id) {
    return THEMES.find(function (x) { return x.id === id; }) || THEMES[0];
  }

  // -------------------- 7-TIER ANIMAL SPEED RANK SYSTEM --------------------
  // Proportional Math.floor thresholds derived from 100-block base cuts
  const ANIMALS = [
    { id: 'cheetah', ko: '치타', en: 'Cheetah', color: '#fbbf24', cuts: { 30: 3, 50: 6, 100: 13 } },
    { id: 'panther', ko: '흑표범', en: 'Black Panther', color: '#f43f5e', cuts: { 30: 5, 50: 8, 100: 17 } },
    { id: 'wolf', ko: '늑대', en: 'Wolf', color: '#38bdf8', cuts: { 30: 6, 50: 11, 100: 22 } },
    { id: 'fox', ko: '여우', en: 'Fox', color: '#fb923c', cuts: { 30: 9, 50: 15, 100: 30 } },
    { id: 'rabbit', ko: '토끼', en: 'Rabbit', color: '#a78bfa', cuts: { 30: 12, 50: 20, 100: 40 } },
    { id: 'turtle', ko: '거북이', en: 'Turtle', color: '#34d399', cuts: { 30: 18, 50: 30, 100: 60 } },
    { id: 'sloth', ko: '나무늘보', en: 'Sloth', color: '#94a3b8', cuts: { 30: 999, 50: 999, 100: 999 } }
  ];

  function getAnimalRank(mode, sec) {
    var cutMode = (mode === 'daily') ? 100 : Number(mode);
    for (var i = 0; i < ANIMALS.length; i++) {
      if (sec <= ANIMALS[i].cuts[cutMode]) return ANIMALS[i];
    }
    return ANIMALS[ANIMALS.length - 1];
  }

  // Realistic wild animal portraits (embedded JPEG data URIs) + progressive 7-tier animal rank crests.
  const ANIMAL_PORTRAITS = {
    cheetah: 'data:image/jpeg;base64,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',
    panther: 'data:image/jpeg;base64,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',
    wolf: 'data:image/jpeg;base64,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',
    fox: 'data:image/jpeg;base64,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',
    rabbit: 'data:image/jpeg;base64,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',
    turtle: 'data:image/jpeg;base64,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',
    sloth: 'data:image/jpeg;base64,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'
  };

  const ANIMAL_PORTRAIT_IMGS = {};
  Object.keys(ANIMAL_PORTRAITS).forEach(function (k) {
    try {
      var img = new Image();
      img.src = ANIMAL_PORTRAITS[k];
      ANIMAL_PORTRAIT_IMGS[k] = img;
    } catch (e) {}
  });

  function getAnimalPortraitUrl(id) {
    return ANIMAL_PORTRAITS[id] || ANIMAL_PORTRAITS.sloth;
  }

  let animalUidSeq = 0;
  function animalSvg(id, size) {
    size = size || 34;
    var u = 'an' + (++animalUidSeq);
    var url = getAnimalPortraitUrl(id);
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">' +
      '<defs><clipPath id="' + u + 'c"><circle cx="24" cy="24" r="22.5"/></clipPath>' +
      '<radialGradient id="' + u + 'v" cx="50%" cy="46%" r="54%"><stop offset="68%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="0.45"/></radialGradient></defs>' +
      '<g clip-path="url(#' + u + 'c)">' +
      '<image href="' + url + '" xlink:href="' + url + '" x="1" y="1" width="46" height="46" preserveAspectRatio="xMidYMid slice"/>' +
      '<circle cx="24" cy="24" r="22.5" fill="url(#' + u + 'v)"/>' +
      '</g></svg>';
  }

  // Progressive 7-tier animal rank crest frames wrapping realistic wild animal portraits
  let crestUidSeq = 0;
  function animalBadgeHtml(id, size, isHero) {
    size = size || 48;
    var u = 'cr' + (++crestUidSeq);
    var portraitUrl = getAnimalPortraitUrl(id);
    var defs =
      '<clipPath id="' + u + 'clip"><circle cx="50" cy="52" r="26.8"/></clipPath>' +
      '<radialGradient id="' + u + 'vig" cx="50%" cy="45%" r="55%">' +
        '<stop offset="64%" stop-color="#000" stop-opacity="0"/>' +
        '<stop offset="88%" stop-color="#000" stop-opacity="0.26"/>' +
        '<stop offset="100%" stop-color="#000" stop-opacity="0.58"/>' +
      '</radialGradient>';

    function lg(name, c1, c2, c3, horiz) {
      defs += '<linearGradient id="' + u + name + '" x1="0" y1="0" x2="' + (horiz ? '1' : '0') + '" y2="' + (horiz ? '0' : '1') + '">' +
        '<stop offset="0%" stop-color="' + c1 + '"/><stop offset="52%" stop-color="' + c2 + '"/><stop offset="100%" stop-color="' + c3 + '"/></linearGradient>';
      return 'url(#' + u + name + ')';
    }
    function rg(name, c1, c2) {
      defs += '<radialGradient id="' + u + name + '" cx="50%" cy="38%" r="62%">' +
        '<stop offset="0%" stop-color="' + c1 + '"/><stop offset="100%" stop-color="' + c2 + '"/></radialGradient>';
      return 'url(#' + u + name + ')';
    }
    function both(s) { return s + '<g transform="translate(100 0) scale(-1 1)">' + s + '</g>'; }
    function star(cx, cy, r, fill, cls) {
      var k = r * 0.24;
      return '<path' + (cls ? ' class="' + cls + '"' : '') + ' d="M' + cx + ' ' + (cy - r) +
        'Q' + (cx + k) + ' ' + (cy - k) + ' ' + (cx + r) + ' ' + cy +
        'Q' + (cx + k) + ' ' + (cy + k) + ' ' + cx + ' ' + (cy + r) +
        'Q' + (cx - k) + ' ' + (cy + k) + ' ' + (cx - r) + ' ' + cy +
        'Q' + (cx - k) + ' ' + (cy - k) + ' ' + cx + ' ' + (cy - r) + 'Z" fill="' + fill + '"/>';
    }

    var back = '';
    var med = '';
    var rim = '';
    var front = '';

    if (id === 'cheetah') {
      var g1 = lg('g1', '#fffbeb', '#fbbf24', '#b45309');
      var g2 = lg('g2', '#fde68a', '#d97706', '#78350f');
      var cy = lg('cy', '#ecfeff', '#38bdf8', '#0284c7');
      var bg = rg('bg', '#25203a', '#090d1a');
      back =
        '<circle cx="50" cy="52" r="37" fill="' + cy + '" opacity="0.14"/>' +
        both(
          '<path d="M27 31 L2 10 L13 29 L0 33 L13 44 L1 51 L15 58 L5 68 L19 71 L14 80 L30 75 Z" fill="' + g1 + '" stroke="#78350f" stroke-width="0.9" stroke-linejoin="round"/>' +
          '<path d="M24 35 L8 20 L16 34 L6 38 L17 47 L8 54 L20 60 L14 68 L26 67 Z" fill="' + cy + '" opacity="0.92"/>' +
          '<path d="M22 39 L13 30 L19 42 L12 45 L21 53 L25 50 Z" fill="' + g1 + '"/>'
        ) +
        '<circle cx="50" cy="52" r="35" fill="' + g1 + '" stroke="#78350f" stroke-width="1"/>' +
        '<circle cx="50" cy="52" r="31.4" fill="#0b1224" stroke="' + cy + '" stroke-width="1.2"/>' +
        '<path d="M28 25 L31 5 L41 16 L50 1 L59 16 L69 5 L72 25 L50 20 Z" fill="' + g1 + '" stroke="#78350f" stroke-width="0.9" stroke-linejoin="round"/>' +
        '<path d="M35 21 L37 11 L43 17 M65 21 L63 11 L57 17" stroke="#fffbeb" stroke-width="1" fill="none" opacity="0.8"/>' +
        '<polygon points="50,6 55.5,15 50,23.5 44.5,15" fill="' + cy + '" stroke="#ffffff" stroke-width="0.9"/>' +
        '<polygon points="50,9.5 52.8,15 50,20 47.2,15" fill="#ffffff" opacity="0.75"/>';
      med = '<circle cx="50" cy="52" r="28.2" fill="' + bg + '" stroke="' + g2 + '" stroke-width="2.2"/>';
      rim = '<circle cx="50" cy="52" r="27" fill="none" stroke="#fde68a" stroke-width="1.2" opacity="0.88"/>' +
            '<circle cx="50" cy="52" r="25.6" fill="none" stroke="#7dd3fc" stroke-width="0.65" opacity="0.55"/>';
      front =
        '<path d="M32 74 L42 91 L50 99 L58 91 L68 74 L58 78 L50 82 L42 78 Z" fill="' + g1 + '" stroke="#78350f" stroke-width="0.9" stroke-linejoin="round"/>' +
        '<polygon points="50,76 57.5,84.5 50,95 42.5,84.5" fill="' + cy + '" stroke="#ffffff" stroke-width="0.85"/>' +
        '<path d="M42.5 84.5 H57.5 M50 76 L47 84.5 L50 95 L53 84.5 Z" stroke="#ffffff" stroke-width="0.55" fill="none" opacity="0.8"/>' +
        star(13, 10, 4.2, '#fef08a', 'crest-spark') + star(87, 10, 4.2, '#bae6fd', 'crest-spark') +
        star(9, 78, 3.0, '#bae6fd', 'crest-spark') + star(91, 78, 3.0, '#fef08a', 'crest-spark');
    } else if (id === 'panther') {
      var rb = lg('rb', '#ffe4e6', '#f43f5e', '#881337');
      var ob = lg('ob', '#475569', '#1e1b2e', '#09090f');
      var gd = lg('gd', '#fef3c7', '#f59e0b', '#92400e');
      var bg = rg('bg', '#2f0e1c', '#0d0710');
      back =
        both(
          '<path d="M26 33 L2 14 L12 34 L0 39 L13 49 L2 57 L15 63 L8 75 L28 72 Z" fill="' + ob + '" stroke="' + gd + '" stroke-width="0.95" stroke-linejoin="round"/>' +
          '<path d="M23 37 L7 23 L15 38 L5 43 L16 51 L8 58 L22 63 Z" fill="' + rb + '"/>' +
          '<path d="M18 41 L11 33 L16 44 Z" fill="#ffe4e6" opacity="0.6"/>'
        ) +
        '<circle cx="50" cy="52" r="34.5" fill="' + ob + '" stroke="' + gd + '" stroke-width="1.1"/>' +
        '<circle cx="50" cy="52" r="31.2" fill="none" stroke="' + rb + '" stroke-width="2"/>' +
        '<path d="M30 25 L32 5 L42 16 L50 2 L58 16 L68 5 L70 25 L50 21 Z" fill="' + ob + '" stroke="' + gd + '" stroke-width="0.95" stroke-linejoin="round"/>' +
        '<path d="M35 22 L36 10 L43 18 L50 7 L57 18 L64 10 L65 22 Z" fill="' + rb + '"/>' +
        '<polygon points="50,9 54.5,16.5 50,23 45.5,16.5" fill="#ffe4e6" stroke="#f43f5e" stroke-width="0.85"/>';
      med = '<circle cx="50" cy="52" r="28.2" fill="' + bg + '" stroke="#fb7185" stroke-width="2"/>';
      rim = '<circle cx="50" cy="52" r="27" fill="none" stroke="#fb7185" stroke-width="1.1" opacity="0.85"/>';
      front =
        '<path d="M34 75 L43 91 L50 98 L57 91 L66 75 L50 81 Z" fill="' + ob + '" stroke="' + gd + '" stroke-width="0.9" stroke-linejoin="round"/>' +
        '<polygon points="50,76 57,84 50,94 43,84" fill="' + rb + '" stroke="#ffe4e6" stroke-width="0.8"/>' +
        '<polygon points="50,79 53.5,84 50,89.5 46.5,84" fill="#ffe4e6" opacity="0.55"/>' +
        star(14, 12, 3.3, '#fda4af', 'crest-spark') + star(86, 12, 3.3, '#fda4af', 'crest-spark');
    } else if (id === 'wolf') {
      var d1 = lg('d1', '#f0f9ff', '#7dd3fc', '#0284c7');
      var d2 = lg('d2', '#e0f2fe', '#38bdf8', '#0c4a6e');
      var ic = lg('ic', '#ffffff', '#bae6fd', '#0369a1');
      var bg = rg('bg', '#0e253e', '#07101f');
      back =
        both(
          '<path d="M25 35 L3 18 L12 37 L1 41 L14 51 L4 58 L16 64 L10 73 L27 70 Z" fill="' + d1 + '" stroke="#0c4a6e" stroke-width="0.9" stroke-linejoin="round"/>' +
          '<path d="M22 39 L8 26 L15 41 L7 45 L18 53 L24 50 Z" fill="' + ic + '" opacity="0.85"/>'
        ) +
        '<polygon points="50,16.5 76,27 86,52 76,77 50,87.5 24,77 14,52 24,27" fill="' + d2 + '" stroke="#e0f2fe" stroke-width="1.2" stroke-linejoin="round"/>' +
        '<path d="M33 24 L37 7 L44 16 L50 2 L56 16 L63 7 L67 24 L50 21 Z" fill="' + d1 + '" stroke="#0c4a6e" stroke-width="0.9" stroke-linejoin="round"/>' +
        '<polygon points="50,6 54.5,15 50,23 45.5,15" fill="' + ic + '" stroke="#ffffff" stroke-width="0.7"/>' +
        '<path d="M45.5 15 H54.5 M50 6 V23" stroke="#fff" stroke-width="0.55" opacity="0.7"/>';
      med = '<circle cx="50" cy="52" r="28.2" fill="' + bg + '" stroke="#7dd3fc" stroke-width="1.9"/>';
      rim = '<circle cx="50" cy="52" r="27" fill="none" stroke="#bae6fd" stroke-width="1.1" opacity="0.82"/>';
      front =
        '<polygon points="37,76 50,98 63,76 50,82" fill="' + d2 + '" stroke="#e0f2fe" stroke-width="0.8" stroke-linejoin="round"/>' +
        '<polygon points="50,76 56.5,84.5 50,94.5 43.5,84.5" fill="' + ic + '" stroke="#ffffff" stroke-width="0.75"/>' +
        '<path d="M43.5 84.5 H56.5 M50 76 L47.5 84.5 L50 94.5 L52.5 84.5 Z" stroke="#0284c7" stroke-width="0.5" fill="none" opacity="0.55"/>' +
        star(14, 15, 2.8, '#bae6fd') + star(86, 15, 2.8, '#bae6fd');
    } else if (id === 'fox') {
      var p1 = lg('p1', '#ffffff', '#e2e8f0', '#64748b');
      var ac = lg('ac', '#ffedd5', '#fb923c', '#c2410c');
      var bg = rg('bg', '#291912', '#100c14');
      back =
        both(
          '<path d="M24 38 L5 24 L11 40 L2 44 L14 54 L6 61 L22 66 Z" fill="' + p1 + '" stroke="#334155" stroke-width="0.9" stroke-linejoin="round"/>' +
          '<path d="M21 43 L9 32 L14 44 L21 49 Z" fill="' + ac + '" opacity="0.9"/>'
        ) +
        '<circle cx="50" cy="52" r="33.5" fill="' + p1 + '" stroke="#334155" stroke-width="1"/>' +
        '<circle cx="50" cy="52" r="30.8" fill="none" stroke="' + ac + '" stroke-width="1.3"/>' +
        '<path d="M35 23 L40 9 L46 16 L50 4 L54 16 L60 9 L65 23 L50 20 Z" fill="' + p1 + '" stroke="#334155" stroke-width="0.9" stroke-linejoin="round"/>' +
        '<polygon points="50,9 53,16 50,21 47,16" fill="' + ac + '"/>';
      med = '<circle cx="50" cy="52" r="28.2" fill="' + bg + '" stroke="#fb923c" stroke-width="1.9"/>';
      rim = '<circle cx="50" cy="52" r="27" fill="none" stroke="#fdba74" stroke-width="1" opacity="0.8"/>';
      front =
        '<polygon points="39,77 50,96 61,77 50,82" fill="' + p1 + '" stroke="#334155" stroke-width="0.8" stroke-linejoin="round"/>' +
        '<polygon points="50,77 55.5,84 50,92.5 44.5,84" fill="' + ac + '" stroke="#fff7ed" stroke-width="0.7"/>' +
        '<path d="M47 84 L50 79 L53 84" stroke="#fff" stroke-width="0.7" fill="none" opacity="0.75"/>';
    } else if (id === 'rabbit') {
      var g1 = lg('g1', '#fff7c2', '#fbbf24', '#b45309');
      var g2 = lg('g2', '#fcd34d', '#d97706', '#78350f');
      var am = lg('am', '#ede9fe', '#a78bfa', '#5b21b6');
      var bg = rg('bg', '#211936', '#0d0b18');
      back =
        both(
          '<path d="M22 44 Q12 38 5 33 Q9 45 16 52 Q8 54 6 60 Q15 62 24 62 Z" fill="' + g1 + '" stroke="#78350f" stroke-width="0.9" stroke-linejoin="round"/>' +
          '<path d="M18 46 Q12 42 9 39" stroke="#fffbeb" stroke-width="0.9" fill="none" opacity="0.7" stroke-linecap="round"/>'
        ) +
        '<circle cx="50" cy="52" r="33.5" fill="' + g1 + '" stroke="#78350f" stroke-width="0.95"/>' +
        '<circle cx="50" cy="52" r="30.6" fill="' + g2 + '"/>' +
        '<path d="M36 22 L41 11 L47 17 L50 8 L53 17 L59 11 L64 22 Q50 25 36 22 Z" fill="' + g1 + '" stroke="#78350f" stroke-width="0.9" stroke-linejoin="round"/>';
      med = '<circle cx="50" cy="52" r="28.2" fill="' + bg + '" stroke="#fbbf24" stroke-width="1.8"/>';
      rim = '<circle cx="50" cy="52" r="27" fill="none" stroke="#fde68a" stroke-width="1" opacity="0.78"/>';
      front =
        '<path d="M39 78 Q50 82 61 78 L56 90 L50 94 L44 90 Z" fill="' + g2 + '" stroke="#78350f" stroke-width="0.8" stroke-linejoin="round"/>' +
        '<polygon points="50,77 55.5,84 50,91 44.5,84" fill="' + am + '" stroke="#fffbeb" stroke-width="0.7"/>' +
        '<circle cx="48.8" cy="82.5" r="1.2" fill="#fff" opacity="0.85"/>';
    } else if (id === 'turtle') {
      var s1 = lg('s1', '#f8fafc', '#cbd5e1', '#64748b');
      var s2 = lg('s2', '#94a3b8', '#475569', '#1e293b');
      var em = lg('em', '#a7f3d0', '#10b981', '#065f46');
      var bg = rg('bg', '#132624', '#091114');
      back =
        both('<path d="M18 42 L9 48 L12 56 L19 60 Z" fill="' + s1 + '" stroke="#334155" stroke-width="0.9" stroke-linejoin="round"/>') +
        '<polygon points="50,17 74,27 84.5,52 74,77 50,87 26,77 15.5,52 26,27" fill="' + s2 + '" stroke="' + s1 + '" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<path d="M40 20 L50 11 L60 20 L54 22 L50 17 L46 22 Z" fill="' + s1 + '" stroke="#334155" stroke-width="0.8" stroke-linejoin="round"/>';
      med = '<circle cx="50" cy="52" r="28.2" fill="' + bg + '" stroke="#cbd5e1" stroke-width="1.6"/>';
      rim = '<circle cx="50" cy="52" r="27" fill="none" stroke="#e2e8f0" stroke-width="0.95" opacity="0.75"/>';
      front =
        '<polygon points="50,76 56,83 50,91 44,83" fill="' + s1 + '" stroke="#334155" stroke-width="0.8"/>' +
        '<polygon points="50,78.5 53.6,83 50,88 46.4,83" fill="' + em + '"/>';
    } else {
      var b1 = lg('b1', '#c69265', '#8b5a34', '#4a2d18');
      var bg = rg('bg', '#241c17', '#100d0b');
      back =
        '<path d="M43 83 L50 90 L57 83 Z" fill="' + b1 + '" stroke="#3b2210" stroke-width="0.9" stroke-linejoin="round"/>' +
        '<circle cx="50" cy="52" r="33" fill="' + b1 + '" stroke="#3b2210" stroke-width="1"/>' +
        '<circle cx="50" cy="21" r="2.2" fill="#e2b48a" stroke="#3b2210" stroke-width="0.6"/>' +
        '<circle cx="19" cy="52" r="2.2" fill="#e2b48a" stroke="#3b2210" stroke-width="0.6"/>' +
        '<circle cx="81" cy="52" r="2.2" fill="#e2b48a" stroke="#3b2210" stroke-width="0.6"/>';
      med = '<circle cx="50" cy="52" r="28.2" fill="' + bg + '" stroke="#a8764d" stroke-width="1.5"/>';
      rim = '<circle cx="50" cy="52" r="27" fill="none" stroke="#d4a074" stroke-width="0.9" opacity="0.7"/>';
      front =
        '<circle cx="50" cy="83.5" r="2.6" fill="#d4a074" stroke="#3b2210" stroke-width="0.7"/>';
    }

    var portraitLayer =
      '<g clip-path="url(#' + u + 'clip)">' +
        '<image href="' + portraitUrl + '" xlink:href="' + portraitUrl + '" x="22.8" y="24.8" width="54.4" height="54.4" preserveAspectRatio="xMidYMid slice"/>' +
        '<circle cx="50" cy="52" r="27" fill="url(#' + u + 'vig)"/>' +
      '</g>';

    var svg = '<svg width="' + size + '" height="' + size + '" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" style="display:block;overflow:visible;">' +
      '<defs>' + defs + '</defs>' +
      back + med + portraitLayer + rim + front +
      '</svg>';

    return '<span class="tier-crest tier-' + id + (isHero ? ' is-hero' : '') + '" style="width:' + size + 'px;height:' + size + 'px;">' + svg + '</span>';
  }

  // -------------------- APP STATE --------------------
  const state = {
    lang: safeStorage.get('split100_lang', 'ko'),
    musicOn: safeStorage.get('split100_bgm', '1') === '1',
    soundOn: safeStorage.get('split100_sfx', '1') === '1',
    theme: safeStorage.get('split100_theme', 'classic'),
    privacyDone: safeStorage.get('split100_privacy', '') === '1',
    guestChosen: safeStorage.get('split100_guest_chosen', '') === '1',
    profile: safeStorage.getJSON('split100_profile_v2', null),
    friends: safeStorage.getJSON('split100_friends', []),
    localScores: safeStorage.getJSON('split100_scores_v2', { 30: [], 50: [], 100: [] }),
    remoteScores: { 30: null, 50: null, 100: null, daily: null },
    failStreak: Math.max(0, Number(safeStorage.get('split100_fail_streak', '0')) || 0),
    screen: 'main',
    mode: 30,
    rankMode: 30,
    rankTab: 'global',
    rankFromResult: false,
    showRankTable: false,
    pendingProvider: 'local',
    selectedCountry: 'KR',
    // Gameplay
    playing: false,
    started: false,
    blocks: [],
    idx: 0,
    startTime: 0,
    rafId: null,
    lastRun: null,
    // Ad
    adActive: false,
    adTimerId: null,
    adCallback: null,
    sharePngUrl: '',
    // Firebase
    db: null
  };

  function t(k) { return (I18N[state.lang] || I18N.ko)[k] || k; }
  function isLoggedIn() { return !!(state.profile && state.profile.name); }
  // 기존 프로필 ID가 기기 ID와 다르면 기기 ID로 통일한다.
  if (state.profile && state.profile.uid !== getDeviceUid()) {
    state.profile.uid = getDeviceUid();
    safeStorage.setJSON('split100_profile_v2', state.profile);
  }
  // v1: 소셜 로그인 비활성화 상태에서는 항상 '닉네임 프로필'로 표시. 소셜 로그인 도입(ENABLE_REAL_OAUTH = true) 후 Apple/Facebook 표기로 자동 전환
  function providerLabel(p) {
    if (ENABLE_REAL_OAUTH && p === 'facebook') return t('providerFb');
    if (ENABLE_REAL_OAUTH && p === 'apple') return t('providerApple');
    return t('providerLocal');
  }
  function setFailStreak(n) {
    state.failStreak = Math.max(0, Number(n) || 0);
    safeStorage.set('split100_fail_streak', String(state.failStreak));
  }

  // -------------------- BULLETPROOF AUDIO ENGINE (iOS SILENT-MODE BYPASS) --------------------
  let audioCtx = null;
  let silentAudioEl = null;
  let bgmInterval = null;
  let bgmStep = 0;

  function createSilentWavUrl() {
    var sampleRate = 8000;
    var numSamples = 8000;
    var buf = new ArrayBuffer(44 + numSamples * 2);
    var v = new DataView(buf);
    function ws(o, s) {
      for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
    }
    ws(0, 'RIFF'); v.setUint32(4, 36 + numSamples * 2, true); ws(8, 'WAVE');
    ws(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    ws(36, 'data'); v.setUint32(40, numSamples * 2, true);
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  }

  function unlockAudio() {
    try {
      if (!audioCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (AC) audioCtx = new AC();
      }
      decodePendingSfx();
      if (audioCtx && (audioCtx.state === 'suspended' || audioCtx.state === 'interrupted')) {
        var p = audioCtx.resume();
        if (p && typeof p.catch === 'function') p.catch(function () {});
      }
      // 1-second silent PCM WAV loop keeps iOS in active media playback session
      if (!silentAudioEl && typeof Audio !== 'undefined') {
        silentAudioEl = new Audio(createSilentWavUrl());
        silentAudioEl.loop = true;
        silentAudioEl.volume = 0.001;
        silentAudioEl.setAttribute('playsinline', '');
      }
      if (silentAudioEl && silentAudioEl.paused) {
        var ap = silentAudioEl.play();
        if (ap && typeof ap.catch === 'function') ap.catch(function () {});
      }
    } catch (e) {}
  }

  function playNoise(dur, filterFreq, q, gainVal, delaySec, type) {
    try {
      if (!audioCtx) return;
      var startT = audioCtx.currentTime + (delaySec || 0);
      var len = Math.max(64, Math.floor(audioCtx.sampleRate * dur));
      var buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) {
        var env = Math.pow(1 - i / len, 1.8);
        data[i] = (Math.random() * 2 - 1) * env;
      }
      var src = audioCtx.createBufferSource();
      src.buffer = buf;
      var flt = audioCtx.createBiquadFilter();
      flt.type = type || 'bandpass';
      flt.frequency.setValueAtTime(filterFreq, startT);
      flt.Q.value = q || 1.5;
      var g = audioCtx.createGain();
      g.gain.setValueAtTime(Math.max(0.001, gainVal), startT);
      g.gain.exponentialRampToValueAtTime(0.0008, startT + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(audioCtx.destination);
      src.start(startT);
    } catch (e) {}
  }

  function playTone(type, f0, f1, dur, gainVal, delaySec) {
    try {
      if (!audioCtx) return;
      var startT = audioCtx.currentTime + (delaySec || 0);
      var osc = audioCtx.createOscillator();
      var g = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, startT);
      if (f1 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1, startT + dur);
      g.gain.setValueAtTime(0.0008, startT);
      g.gain.linearRampToValueAtTime(Math.max(0.001, gainVal), startT + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0008, startT + dur);
      osc.connect(g);
      g.connect(audioCtx.destination);
      osc.start(startT);
      osc.stop(startT + dur + 0.01);
    } catch (e) {}
  }

  // -------------------- REAL SFX FILES (여기에 등록된 테마만 녹음된 소리 사용, 나머지는 합성음 유지) --------------------
  // 파일이 없거나 불러오지 못하면(예: index.html을 더블클릭해서 연 경우) playSfx() 의 합성음으로 자동 대체됩니다.
  // gain: 음량 보정, red/blue: 재생 속도(음 높이)로 RED/BLUE 구분
  const SFX_FILES = {
    brick:  { url: 'sounds/tap_brick.wav',  gain: 0.55, red: 0.94, blue: 1.08 },
    bubble: { url: 'sounds/tap_bubble.wav', gain: 1.0,  red: 0.94, blue: 1.08 },
    leaf:   { url: 'sounds/tap_leaf.wav',   gain: 1.4,  red: 0.94, blue: 1.08 },
    wood:   { url: 'sounds/tap_wood.wav',   gain: 1.45, red: 0.94, blue: 1.08 }
  };
  const sfxRaw = {};      // 내려받았지만 아직 디코딩 전
  const sfxBuffers = {};  // 디코딩 완료된 AudioBuffer

  function preloadSfxFiles() {
    try {
      if (typeof fetch !== 'function') return;
      Object.keys(SFX_FILES).forEach(function (th) {
        fetch(SFX_FILES[th].url)
          .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
          .then(function (ab) { sfxRaw[th] = ab; decodePendingSfx(); })
          .catch(function () {});
      });
    } catch (e) {}
  }

  function decodePendingSfx() {
    try {
      if (!audioCtx) return;
      Object.keys(sfxRaw).forEach(function (th) {
        var ab = sfxRaw[th];
        delete sfxRaw[th];
        var p = audioCtx.decodeAudioData(ab, function (buf) { sfxBuffers[th] = buf; }, function () {});
        if (p && typeof p.catch === 'function') p.catch(function () {});
      });
    } catch (e) {}
  }

  function playSfxFile(th, isRed) {
    try {
      var cfg = SFX_FILES[th];
      var buf = sfxBuffers[th];
      if (!cfg || !buf || !audioCtx) return false;
      var srcNode = audioCtx.createBufferSource();
      srcNode.buffer = buf;
      srcNode.playbackRate.value = (isRed ? cfg.red : cfg.blue) * (1 + (Math.random() * 0.05 - 0.025));
      var g = audioCtx.createGain();
      g.gain.value = cfg.gain;
      srcNode.connect(g);
      g.connect(audioCtx.destination);
      srcNode.start();
      return true;
    } catch (e) { return false; }
  }

  function playSfx(kind, themeOverride) {
    try {
      if (!state.soundOn) return;
      unlockAudio();
      if (!audioCtx) return;

      var th = themeOverride || state.theme;
      if (kind === 'ui') {
        playNoise(0.012, 3200, 2.0, 0.06);
        playTone('sine', 640, 820, 0.04, 0.07);
        return;
      }
      if (kind === 'fail') {
        playNoise(0.08, 420, 1.0, 0.16, 0, 'lowpass');
        playTone('triangle', 175, 62, 0.24, 0.22);
        playTone('sawtooth', 110, 48, 0.22, 0.08);
        return;
      }
      if (kind === 'clear') {
        [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
          playTone('triangle', f, f, 0.24, 0.13, i * 0.065);
          playTone('sine', f * 2, f * 2, 0.18, 0.04, i * 0.065);
        });
        return;
      }

      // Subtle ±2.5% organic micro-pitch variation per tap
      var h = 1 + (Math.random() * 0.05 - 0.025);
      var isRed = (kind === 'red');
      if (playSfxFile(th, isRed)) return;   // 녹음된 소리가 준비된 테마면 그걸 재생

      if (th === 'classic') {
        // Crisp mechanical keycap tap
        playNoise(0.012, 2600 * h, 2.2, 0.14);
        playTone('triangle', (isRed ? 320 : 390) * h, (isRed ? 190 : 235) * h, 0.062, 0.25);
        playTone('sine', (isRed ? 128 : 148) * h, 72, 0.052, 0.18);
      } else if (th === 'brick') {
        // Ceramic / stone clack
        playNoise(0.018, (isRed ? 1900 : 2700) * h, 1.8, 0.22);
        playTone('triangle', (isRed ? 520 : 610) * h, (isRed ? 480 : 565) * h, 0.072, 0.13);
        playTone('sine', (isRed ? 1180 : 1340) * h, (isRed ? 1120 : 1280) * h, 0.055, 0.08);
        playTone('sine', 130 * h, 68, 0.065, 0.18);
      } else if (th === 'leaf') {
        // 3-layer dry autumn leaf rustle / crunch
        var baseF = isRed ? 2200 : 2850;
        playNoise(0.045, baseF * h, 1.4, 0.20, 0, 'bandpass');
        playNoise(0.052, (baseF + 2100) * h, 1.2, 0.16, 0.014, 'highpass');
        playNoise(0.060, (baseF + 900) * h, 1.8, 0.14, 0.032, 'bandpass');
      } else if (th === 'crystal') {
        // Clear glass chime with authentic partials
        var f0 = (isRed ? 1046 : 1318) * h;
        playNoise(0.008, 6000, 1.2, 0.09, 0, 'highpass');
        playTone('sine', f0, f0, 0.26, 0.13);
        playTone('sine', f0 * 2.756, f0 * 2.756, 0.17, 0.055);
        playTone('sine', f0 * 5.404, f0 * 5.404, 0.09, 0.025);
      } else if (th === 'wood') {
        // Warm hardwood knock / chop
        playNoise(0.014, 1900 * h, 2.4, 0.18);
        playTone('triangle', (isRed ? 440 : 540) * h, (isRed ? 390 : 480) * h, 0.082, 0.17);
        playTone('sine', (isRed ? 890 : 1080) * h, (isRed ? 840 : 1020) * h, 0.055, 0.08);
        playTone('sine', 165 * h, 105, 0.05, 0.15);
      } else if (th === 'bubble') {
        // Bouncy water-drop bubble pop
        playNoise(0.010, 3600 * h, 2.0, 0.08, 0, 'highpass');
        playTone('sine', (isRed ? 260 : 330) * h, (isRed ? 680 : 860) * h, 0.055, 0.21);
        playNoise(0.065, (isRed ? 2400 : 3100) * h, 2.8, 0.05, 0.018, 'bandpass');
      }
    } catch (e) {}
  }

  const BGM_NOTES = [261.63, 329.63, 392.0, 329.63, 293.66, 349.23, 440.0, 349.23];
  function startBgm() {
    try {
      if (!state.musicOn || state.adActive || bgmInterval) return;
      bgmInterval = setInterval(function () {
        try {
          if (!state.musicOn || state.adActive || !audioCtx || audioCtx.state !== 'running') return;
          var now = audioCtx.currentTime;
          var f = BGM_NOTES[bgmStep % BGM_NOTES.length];
          bgmStep++;
          var osc = audioCtx.createOscillator();
          var g = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, now);
          g.gain.setValueAtTime(0.028, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
          osc.connect(g);
          g.connect(audioCtx.destination);
          osc.start(now);
          osc.stop(now + 0.34);
        } catch (e) {}
      }, 390);
    } catch (e) {}
  }

  function stopBgm() {
    try {
      if (bgmInterval) {
        clearInterval(bgmInterval);
        bgmInterval = null;
      }
    } catch (e) {}
  }

  // -------------------- FIREBASE + RECORD NORMALIZATION --------------------
  function normalizeRecord(raw, mode) {
    if (!raw || typeof raw !== 'object') return null;
    var timeVal = Number(raw.time);
    if (!isFinite(timeVal) || timeVal <= 0) return null;
    var nameCandidate =
      raw.name ||
      raw.nickname ||
      raw.userId ||
      raw.playerName ||
      raw.username ||
      raw.handle ||
      raw.displayName ||
      raw.id ||
      raw.player ||
      '';
    var cleanName = safeStr(nameCandidate).trim();
    if (!cleanName || cleanName.toLowerCase() === 'undefined' || cleanName.toLowerCase() === 'null') {
      cleanName = t('anonymous');
    }
    return {
      name: cleanName.slice(0, 12),
      country: safeStr(raw.country || 'KR').toUpperCase(),
      userId: safeStr(raw.userId || raw.uid || ''),
      time: Number(timeVal.toFixed(2)),
      mode: (mode === 'daily' || raw.mode === 'daily') ? 'daily' : Number(raw.mode || mode || 30)
    };
  }

  function getLocalScoreKey(mode) {
    return mode === 'daily' ? ('daily_' + getTodayDateKey()) : String(mode);
  }

  function getFirestoreCollection(mode) {
    return mode === 'daily' ? ('scores_daily_' + getTodayDateKey()) : ('scores_' + mode);
  }

  function getModeRecords(mode) {
    var src = state.remoteScores[mode];
    var combined = [];
if (Array.isArray(src)) {
  combined = src;
} else {
    var lKey = getLocalScoreKey(mode);
      var loc = Array.isArray(state.localScores[lKey]) ? state.localScores[lKey] : [];
      combined = loc;
    }
    var bestByUser = {};
    combined.forEach(function (r) {
      var nr = normalizeRecord(r, mode);
      if (!nr) return;
      var key = nr.userId ? ('uid:' + nr.userId) : ('name:' + nr.name.toLowerCase());
      if (!bestByUser[key] || nr.time < bestByUser[key].time) bestByUser[key] = nr;
    });
    return Object.keys(bestByUser)
      .map(function (k) { return bestByUser[k]; })
      .sort(function (a, b) { return a.time - b.time; });
  }

  function saveScoreRecord(mode, timeSec) {
    if (!isLoggedIn()) return;
    var rec = {
      name: state.profile.name,
      nickname: state.profile.name,
      userId: state.profile.uid,
      playerName: state.profile.name,
      id: state.profile.name,
      country: state.profile.country,
      time: Number(timeSec.toFixed(2)),
      mode: mode,
      updatedAt: Date.now()
    };
    if (mode === 'daily') rec.dateKey = getTodayDateKey();
    var lKey = getLocalScoreKey(mode);
    if (!Array.isArray(state.localScores[lKey])) state.localScores[lKey] = [];
    state.localScores[lKey].push(rec);
    safeStorage.setJSON('split100_scores_v2', state.localScores);

    if (state.db) {
      try {
        state.db.collection(getFirestoreCollection(mode)).add(rec).then(function () {
          fetchRemoteScores(mode);
        }).catch(function () {});
      } catch (e) {}
    }
  }

  function fetchRemoteScores(mode) {
    if (!state.db) return;
    try {
      state.db.collection(getFirestoreCollection(mode)).orderBy('time', 'asc').limit(60).get()
        .then(function (snap) {
          var arr = [];
          snap.forEach(function (doc) {
            var nr = normalizeRecord(doc.data(), mode);
            if (nr) arr.push(nr);
          });
          state.remoteScores[mode] = arr;
          if (state.screen === 'mode') renderModeCards();
          if (!$('modalRank').classList.contains('hidden')) renderRankContent();
        }).catch(function () {});
    } catch (e) {}
  }

  function initFirebaseIfConfigured() {
    if (!CUSTOM_FIREBASE_CONFIG || !CUSTOM_FIREBASE_CONFIG.apiKey) return;
    try {
      var s1 = document.createElement('script');
      s1.src = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js';
      s1.onload = function () {
        var s2 = document.createElement('script');
        s2.src = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js';
        s2.onload = function () {
          var finishInit = function () {
            try {
              if (!window.firebase.apps.length) window.firebase.initializeApp(CUSTOM_FIREBASE_CONFIG);
              state.db = window.firebase.firestore();
              [30, 50, 100, 'daily'].forEach(fetchRemoteScores);
            } catch (e) {}
          };
          if (ENABLE_REAL_OAUTH) {
            var s3 = document.createElement('script');
            s3.src = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js';
            s3.onload = finishInit;
            s3.onerror = finishInit;
            document.head.appendChild(s3);
          } else {
            finishInit();
          }
        };
        document.head.appendChild(s2);
      };
      document.head.appendChild(s1);
    } catch (e) {}
  }

  // -------------------- TOAST --------------------
  let toastTimer = null;
  function showToast(msg) {
    var el = $('toastBox');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  // -------------------- UI RENDERING --------------------
  function showScreen(name) {
    state.screen = name;
    ['main', 'mode', 'play'].forEach(function (s) {
      var el = $('screen' + s.charAt(0).toUpperCase() + s.slice(1));
      if (el) el.classList.toggle('hidden', s !== name);
    });
    if (name === 'mode') renderModeCards();
  }

  function applyThemeToHero() {
    var th = getTheme(state.theme);
    ['heroBlockLeft', 'heroBlockRight'].forEach(function (id, idx) {
      var el = $(id);
      if (!el) return;
      el.className = 'game-block ' + (idx === 0 ? 'is-red hero-block-l' : 'is-blue hero-block-r') + ' ' + th.cls + ' w-16 h-12';
    });
    var tn = $('mainThemeName');
    if (tn) tn.textContent = state.lang === 'ko' ? th.ko : th.en;
    var pillBtn = $('btnMainThemePill');
    var pillDot = pillBtn ? pillBtn.querySelector('span') : null;
    if (pillDot && th.dotGrad) {
      pillDot.style.backgroundImage = th.dotGrad;
    }
    var padL = $('btnPadRed');
    var padR = $('btnPadBlue');
    if (padL) {
      padL.className = 'pad-btn is-red ' + th.cls + ' h-20 sm:h-24 rounded-2xl flex items-center justify-center';
      var spL = padL.querySelector('span');
      if (spL) spL.textContent = th.padL || 'RED';
    }
    if (padR) {
      padR.className = 'pad-btn is-blue ' + th.cls + ' h-20 sm:h-24 rounded-2xl flex items-center justify-center';
      var spR = padR.querySelector('span');
      if (spR) spR.textContent = th.padR || 'BLUE';
    }
  }

  function updatePlayerPills() {
    var logged = isLoggedIn();
    var flagHtml = logged ? flagSvg(state.profile.country, 18, 12) : '<span class="w-2 h-2 rounded-full bg-slate-500"></span>';
    var label = logged ? state.profile.name : t('guest');
    $('mainPlayerFlag').innerHTML = flagHtml;
    $('mainPlayerName').textContent = label;
    $('modePlayerFlag').innerHTML = flagHtml;
    $('modePlayerName').textContent = label;
  }

  function updateSettingsUI() {
    var b = $('toggleBgm');
    var s = $('toggleSfx');
    if (b) { b.classList.toggle('is-on', state.musicOn); b.classList.toggle('is-off', !state.musicOn); }
    if (s) { s.classList.toggle('is-on', state.soundOn); s.classList.toggle('is-off', !state.soundOn); }
    var ko = $('btnLangKo');
    var en = $('btnLangEn');
    if (ko && en) {
      ko.className = 'px-3 py-1 rounded-md ' + (state.lang === 'ko' ? 'bg-blue-600 text-white' : 'text-slate-400');
      en.className = 'px-3 py-1 rounded-md ' + (state.lang === 'en' ? 'bg-blue-600 text-white' : 'text-slate-400');
    }
    var logged = isLoggedIn();
    $('setAccountGuest').classList.toggle('hidden', logged);
    $('setAccountLogged').classList.toggle('hidden', !logged);
    if (logged) {
      $('setProfileFlag').innerHTML = flagSvg(state.profile.country, 22, 15);
      $('setProfileName').textContent = state.profile.name;
      $('setProfileProvider').textContent = providerLabel(state.profile.provider);
      $('txtSetUserId').textContent = 'UserId: ' + state.profile.uid;
    } else {
      $('txtSetUserId').textContent = 'UserId: guest';
    }
  }

  function applyLanguage() {
    function setText(id, val) {
      var el = $(id);
      if (el) el.textContent = val;
    }
    setText('txtMainPlay', t('play'));
    setText('txtDockSettings', t('settings'));
    setText('txtDockShop', t('shop'));
    setText('txtDockRank', t('rank'));
    setText('txtShopBadge', t('free'));
    setText('txtModeHome', t('home'));
    setText('txtModeTitle', t('selectBlocks'));
    setText('txtPlayExit', t('exit'));
    setText('txtHudRemLabel', t('rem'));
    setText('txtHudTimeLabel', t('time'));
    setText('txtPrivTitle', t('privTitle'));
    setText('txtPrivDesc', t('privDesc'));
    setText('txtPrivMoreLabel', t('privMore'));
    var pMore = $('privMoreBody');
    if (pMore) pMore.innerHTML = t('privMoreHtml');
    setText('btnPrivAgree', t('privAgree'));
    setText('btnPrivEssential', t('privEssential'));
    var pKo = $('btnPrivKo');
    var pEn = $('btnPrivEn');
    if (pKo && pEn) {
      pKo.className = 'px-2 py-1 rounded-md ' + (state.lang === 'ko' ? 'bg-blue-600 text-white' : 'text-slate-400');
      pEn.className = 'px-2 py-1 rounded-md ' + (state.lang === 'en' ? 'bg-blue-600 text-white' : 'text-slate-400');
    }
    setText('txtLoginTitle', t('loginTitle'));
    setText('btnLoginClose', t('close'));
    setText('txtLoginSub', t('loginSub'));
    setText('txtBtnApple', t('btnApple'));
    setText('txtBtnFacebook', t('btnFb'));
    setText('txtBtnNickname', t('btnNickname'));
    setText('btnLoginGuest', t('btnGuest'));
    setText('txtNickLabel', t('nickLabel'));
    setText('txtCountryLabel', t('countryLabel'));
    var cs = $('inputCountrySearch');
    if (cs) cs.placeholder = t('searchCountry');
    setText('btnProfileBack', t('back'));
    setText('btnProfileSave', t('done'));
    setText('txtSettingsTitle', t('setTitle'));
    setText('btnSettingsClose', t('close'));
    setText('txtSetBgm', t('setBgm'));
    setText('txtSetSfx', t('setSfx'));
    setText('btnSoundTest', t('test'));
    setText('txtSetLang', t('setLang'));
    setText('btnOpenPrivacy', t('setPrivacy'));
    setText('btnSetFacebook', t('btnFb'));
    setText('btnSetApple', t('btnApple'));
    setText('btnSetNickname', t('btnNickname'));
    setText('btnSetEditProfile', t('edit'));
    setText('btnSetLogout', t('logout'));
    setText('btnAboutClose', t('close'));
    setText('txtShopTitle', t('shopTitle'));
    setText('txtShopSub', t('shopSub'));
    setText('btnShopClose', t('close'));
    setText('txtRankTitle', t('rankTitle'));
    setText('btnRankClose', t('close'));
    setText('btnRankGlobal', t('global'));
    setText('btnRankFriends', t('friends'));
    setText('btnRankGuestBanner', t('guestBanner'));
    var fi = $('inputFriendId');
    if (fi) fi.placeholder = t('friendPh');
    setText('btnAddFriend', t('add'));
    setText('txtAdHeadline', t('adHeadline'));
    setText('txtAdSub', t('adSub'));
    setText('btnAdCta', t('adCta'));
    setText('txtResLuckLabel', t('luckLabel'));
    setText('btnResLoginSubmit', t('resGuestSubmit'));
    setText('btnResShare', t('share'));
    setText('btnResRetry', t('retry'));
    setText('btnResRank', t('rank'));
    setText('txtFailTitle', t('failTitle'));
    setText('btnFailHome', t('home'));
    setText('btnFailRetry', t('retry'));
    setText('txtShareTitle', t('shareTitle'));
    setText('btnShareClose', t('close'));
    setText('btnShareCopy', t('copyImg'));
    setText('btnShareDownload', t('savePng'));

    applyThemeToHero();
    updatePlayerPills();
    updateSettingsUI();
    renderShopGrid();
    if (state.screen === 'mode') renderModeCards();
    if ($('modalRank') && !$('modalRank').classList.contains('hidden')) renderRankContent();
    if ($('modalLogin') && !$('modalLogin').classList.contains('hidden') && $('loginStepProfile') && !$('loginStepProfile').classList.contains('hidden')) {
      setText('profileProviderBadge', providerLabel(state.pendingProvider));
      renderSelectedCountryBtn();
      renderCountryList($('inputCountrySearch') ? $('inputCountrySearch').value : '');
    }
  }

  // -------------------- MODE CARDS (DAILY 100 + 30 / 50 / 100, NO RIGHT ARROWS) --------------------
  function renderModeCards() {
    var wrap = $('modeCardsWrap');
    if (!wrap) return;

    // 1) Daily Challenge (Today's 100 Blocks) Card
    var todayKey = getTodayDateKey();
    var dailyFails = getDailyFailCount();
    var dailyLeft = Math.max(0, DAILY_MAX_FAILS - dailyFails);
    var dailyLocked = dailyLeft <= 0;
    var dailyRecs = getModeRecords('daily');
    var dailyTop = dailyRecs[0] || null;
    var dailyMyBest = null;
    if (isLoggedIn()) {
      var dMine = dailyRecs.find(function (r) { return r.name.toLowerCase() === state.profile.name.toLowerCase(); });
      if (dMine) dailyMyBest = dMine.time;
    } else {
      var dLoc = (state.localScores[getLocalScoreKey('daily')] || []).map(function (x) { return Number(x.time); }).filter(isFinite);
      if (dLoc.length) dailyMyBest = Math.min.apply(null, dLoc);
    }

    var dailyTopHtml = '';
    if (dailyTop) {
      var dAni = getAnimalRank('daily', dailyTop.time);
      var dCt = getCountry(dailyTop.country);
      dailyTopHtml =
        '<div class="flex items-center justify-between gap-2 pt-2.5 mt-2.5 border-t border-amber-400/20">' +
          '<div class="flex items-center gap-2.5 min-w-0">' +
            animalBadgeHtml(dAni.id, 48, false) +
            '<div class="min-w-0">' +
              '<div class="text-[10px] font-extrabold text-amber-300 tracking-wider">' + t('world1') + '</div>' +
              '<div class="flex items-center gap-1.5 text-xs font-bold text-slate-200 truncate">' +
                flagSvg(dailyTop.country, 18, 12) +
                '<span class="truncate">' + (state.lang === 'ko' ? dCt.ko : dCt.en) + ' · ' + dailyTop.name + '</span>' +
              '</div>' +
            '</div>' +
          '</div>' +
          '<div class="text-lg font-black tabular-nums text-white shrink-0">' + dailyTop.time.toFixed(2) + 's</div>' +
        '</div>';
    }

    var dailyCardHtml =
      '<button type="button" data-mode="daily" class="w-full text-left p-4 rounded-2xl border transition ' +
        (dailyLocked
          ? 'bg-slate-900/70 border-rose-500/30 opacity-80'
          : 'bg-gradient-to-br from-amber-500/15 via-[#171d31] to-[#141928] border-amber-400/45 hover:border-amber-300 active:scale-[0.98]') + '">' +
        '<div class="flex items-center justify-between gap-2 mb-1">' +
          '<div class="flex items-center gap-1.5">' +
            '<span class="px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-black tracking-wide">' + t('dailyBadge') + '</span>' +
            '<span class="text-[10px] font-bold text-slate-400 font-mono">' + todayKey + '</span>' +
          '</div>' +
          (dailyMyBest !== null ? '<span class="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-[10px] font-extrabold text-emerald-300 tabular-nums">' + t('myBest') + ' ' + dailyMyBest.toFixed(2) + 's</span>' : '') +
        '</div>' +
        '<div class="flex items-center justify-between gap-2">' +
          '<div>' +
            '<div class="text-lg font-black text-white tracking-tight">' + t('dailyTitle') + '</div>' +
            '<div class="text-[11px] font-semibold text-slate-400">' + t('dailySamePattern') + '</div>' +
          '</div>' +
          (dailyLocked
            ? '<span class="px-2.5 py-1 rounded-xl bg-rose-500/20 border border-rose-400/40 text-[10px] font-black text-rose-300 shrink-0">🔒 0/' + DAILY_MAX_FAILS + '</span>'
            : '<span class="px-2.5 py-1 rounded-xl bg-amber-500/20 border border-amber-400/40 text-[11px] font-black text-amber-300 shrink-0">' + t('dailyTriesLeft') + ' ' + dailyLeft + '/' + DAILY_MAX_FAILS + '</span>') +
        '</div>' +
        (dailyLocked ? '<div class="mt-2 text-[11px] font-bold text-rose-300">' + t('dailyLocked') + '</div>' : '') +
        dailyTopHtml +
      '</button>';

    // 2) Standard 30 / 50 / 100 Block Cards
    var standardHtml = [30, 50, 100].map(function (m) {
      var recs = getModeRecords(m);
      var top = recs[0] || null;
      var myBest = null;
      if (isLoggedIn()) {
        var mine = recs.find(function (r) { return r.name.toLowerCase() === state.profile.name.toLowerCase(); });
        if (mine) myBest = mine.time;
      } else {
        var loc = (state.localScores[getLocalScoreKey(m)] || []).map(function (x) { return Number(x.time); }).filter(isFinite);
        if (loc.length) myBest = Math.min.apply(null, loc);
      }
      var topHtml = '';
      if (top) {
        var ani = getAnimalRank(m, top.time);
        var ct = getCountry(top.country);
        topHtml =
          '<div class="flex items-center justify-between gap-2 pt-2.5 mt-2.5 border-t border-white/10">' +
            '<div class="flex items-center gap-2.5 min-w-0">' +
              animalBadgeHtml(ani.id, 52, false) +
              '<div class="min-w-0">' +
                '<div class="text-[10px] font-extrabold text-amber-400 tracking-wider">' + t('world1') + '</div>' +
                '<div class="flex items-center gap-1.5 text-xs font-bold text-slate-200 truncate">' +
                  flagSvg(top.country, 18, 12) +
                  '<span class="truncate">' + (state.lang === 'ko' ? ct.ko : ct.en) + ' · ' + top.name + '</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="text-lg font-black tabular-nums text-white shrink-0">' + top.time.toFixed(2) + 's</div>' +
          '</div>';
      }
      return (
        '<button type="button" data-mode="' + m + '" class="w-full text-left p-4 rounded-2xl bg-[#141928] border border-white/10 hover:border-white/25 active:scale-[0.98] transition">' +
          '<div class="flex items-center justify-between">' +
            '<div class="text-xl font-black text-white tracking-tight">' + m + ' ' + t('blocksCap') + '</div>' +
            (myBest !== null ? '<span class="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-extrabold text-emerald-300 tabular-nums">' + t('myBest') + ' ' + myBest.toFixed(2) + 's</span>' : '') +
          '</div>' +
          topHtml +
        '</button>'
      );
    }).join('');
    wrap.innerHTML = dailyCardHtml + standardHtml;
  }

  // -------------------- SHOP --------------------
  function renderShopGrid() {
    var grid = $('shopGrid');
    if (!grid) return;
    grid.innerHTML = THEMES.map(function (th) {
      var active = state.theme === th.id;
      return (
        '<button type="button" data-theme="' + th.id + '" class="p-3 rounded-2xl bg-slate-900/90 border ' + (active ? 'border-emerald-400 ring-1 ring-emerald-400/40' : 'border-white/10') + ' flex flex-col items-center gap-2.5 active:scale-95 transition">' +
          '<div class="flex items-center gap-2 py-2">' +
            '<div class="game-block is-red ' + th.cls + ' shop-preview-block w-11 h-8"></div>' +
            '<div class="game-block is-blue ' + th.cls + ' shop-preview-block w-11 h-8"></div>' +
          '</div>' +
          '<div class="text-xs font-extrabold text-white">' + (state.lang === 'ko' ? th.ko : th.en) + '</div>' +
          '<span class="px-2.5 py-1 rounded-full text-[10px] font-black ' + (active ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300') + '">' + (active ? t('equipped') : t('useFree')) + '</span>' +
        '</button>'
      );
    }).join('');
  }

  // -------------------- RANK MODAL (GLOBAL & FRIENDS ONLY) --------------------
  function openRankModal(mode, fromResult) {
    state.rankFromResult = !!fromResult;
    state.rankMode = mode || state.mode || 30;
    state.showRankTable = false;
    $('modalRank').classList.remove('hidden');
    renderRankContent();
    if (state.db) fetchRemoteScores(state.rankMode);
  }

  function renderRankContent() {
    var btnDaily = $('btnRankModeDaily');
    if (btnDaily) {
      btnDaily.textContent = t('dailyRankTab');
      btnDaily.className = 'py-1.5 rounded-lg ' + (state.rankMode === 'daily' ? 'bg-amber-400 text-slate-950' : 'text-amber-300/80');
    }
    [30, 50, 100].forEach(function (m) {
      var btn = $('btnRankMode' + m);
      if (btn) {
        btn.textContent = m + (state.lang === 'ko' ? '개' : ' BLK');
        btn.className = 'py-1.5 rounded-lg ' + (state.rankMode === m ? 'bg-white text-slate-950' : 'text-slate-400');
      }
    });
    $('btnToggleRankTable').textContent = state.showRankTable ? t('rankList') : t('rankTable');
    $('rankScopeRow').classList.toggle('hidden', state.showRankTable);
    $('btnRankGuestBanner').classList.toggle('hidden', state.showRankTable || isLoggedIn());
    $('rankFriendsBar').classList.toggle('hidden', state.showRankTable || state.rankTab !== 'friends');

    $('btnRankGlobal').className = 'py-2 rounded-xl border ' + (state.rankTab === 'global' ? 'bg-blue-600/25 border-blue-400 text-white' : 'bg-slate-900 border-white/10 text-slate-400');
    $('btnRankFriends').className = 'py-2 rounded-xl border ' + (state.rankTab === 'friends' ? 'bg-blue-600/25 border-blue-400 text-white' : 'bg-slate-900 border-white/10 text-slate-400');

    var wrap = $('rankContentWrap');
    if (state.showRankTable) {
      var tableCutMode = state.rankMode === 'daily' ? 100 : state.rankMode;
      wrap.innerHTML = ANIMALS.map(function (a, i) {
        var cut = a.cuts[tableCutMode];
        var prev = i > 0 ? ANIMALS[i - 1].cuts[tableCutMode] : 0;
        var rangeTxt = cut >= 999 ? ('> ' + prev + 's') : ('≤ ' + cut + 's');
        return (
          '<div class="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900/90 border border-white/5">' +
            '<div class="flex items-center gap-2.5">' +
              animalBadgeHtml(a.id, 48, false) +
              '<div class="text-sm font-extrabold text-white">' + (state.lang === 'ko' ? a.ko : a.en) + '</div>' +
            '</div>' +
            '<div class="text-xs font-black tabular-nums text-slate-200">' + rangeTxt + '</div>' +
          '</div>'
        );
      }).join('');
      return;
    }

    if (state.rankTab === 'friends') {
      $('friendChipsWrap').innerHTML = state.friends.map(function (f) {
        return '<button type="button" data-rm-friend="' + f + '" class="px-2 py-0.5 rounded-full bg-slate-800 text-[11px] font-bold text-slate-200">' + f + ' ✕</button>';
      }).join('');
    }

    var recs = getModeRecords(state.rankMode);
    if (state.rankTab === 'friends') {
      var set = state.friends.map(function (f) { return f.toLowerCase(); });
      if (isLoggedIn()) set.push(state.profile.name.toLowerCase());
      recs = recs.filter(function (r) { return set.indexOf(r.name.toLowerCase()) !== -1; });
    }

    if (!recs.length) {
      wrap.innerHTML = '<div class="py-12 text-center text-xs text-slate-400 font-semibold">' + (state.rankTab === 'friends' ? t('noFriends') : t('noRecords')) + '</div>';
      return;
    }

    wrap.innerHTML = recs.map(function (r, idx) {
      var ani = getAnimalRank(state.rankMode, r.time);
      var isMe = isLoggedIn() && r.name.toLowerCase() === state.profile.name.toLowerCase();
      return (
        '<div class="flex items-center justify-between px-3 py-2 rounded-xl ' + (isMe ? 'bg-blue-600/20 border border-blue-400/40' : 'bg-slate-900/90 border border-white/5') + '">' +
          '<div class="flex items-center gap-2.5 min-w-0">' +
            '<span class="w-6 text-center text-xs font-black ' + (idx < 3 ? 'text-amber-400' : 'text-slate-400') + '">' + (idx + 1) + '</span>' +
            flagSvg(r.country, 22, 15) +
            '<span class="text-xs font-extrabold text-white truncate">' + r.name + '</span>' +
          '</div>' +
          '<div class="flex items-center gap-2 shrink-0">' +
            animalBadgeHtml(ani.id, 38, false) +
            '<span class="text-xs font-black tabular-nums text-white w-14 text-right">' + r.time.toFixed(2) + 's</span>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  // -------------------- LOGIN / COUNTRY DROPDOWN --------------------
  function renderSelectedCountryBtn() {
    var ct = getCountry(state.selectedCountry);
    $('selectedCountryDisplay').innerHTML = flagSvg(ct.code, 22, 15) + '<span>' + (state.lang === 'ko' ? ct.ko : ct.en) + '</span>';
  }

  function renderCountryList(query) {
    var q = safeStr(query).trim().toLowerCase();
    var filtered = COUNTRIES.filter(function (c) {
      return !q || c.ko.toLowerCase().indexOf(q) !== -1 || c.en.toLowerCase().indexOf(q) !== -1 || c.code.toLowerCase().indexOf(q) !== -1;
    });
    $('countryListWrap').innerHTML = filtered.map(function (c) {
      return '<button type="button" data-cc="' + c.code + '" class="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-slate-800 text-left text-xs font-bold text-slate-200">' +
        flagSvg(c.code, 20, 14) + '<span>' + (state.lang === 'ko' ? c.ko : c.en) + '</span></button>';
    }).join('');
  }

  function openLoginModal(editProfile, allowClose) {
    $('modalLogin').style.zIndex = '90';
    $('modalLogin').classList.remove('hidden');
    $('btnLoginClose').classList.toggle('hidden', !allowClose);
    $('countryDropdownPanel').classList.add('hidden');
    $('txtNickError').classList.add('hidden');
    if (editProfile && isLoggedIn()) {
      state.pendingProvider = state.profile.provider || 'local';
      state.selectedCountry = state.profile.country || 'KR';
      $('inputNickname').value = state.profile.name;
      showLoginStep('profile');
    } else {
      showLoginStep('choice');
    }
  }

  function showLoginStep(step) {
    var isProf = (step === 'profile');
    $('loginStepChoice').classList.toggle('hidden', isProf);
    $('loginStepProfile').classList.toggle('hidden', !isProf);
    if (isProf) {
      $('loginStepProfile').style.display = 'flex';
      $('profileProviderBadge').textContent = providerLabel(state.pendingProvider);
      renderSelectedCountryBtn();
      renderCountryList('');
    }
  }

  function triggerSocialProvider(provider) {
    playSfx('ui');
    state.pendingProvider = provider;
    if (provider !== 'local' && ENABLE_REAL_OAUTH && window.firebase && window.firebase.auth) {
      try {
        var authProvider = provider === 'facebook'
          ? new window.firebase.auth.FacebookAuthProvider()
          : new window.firebase.auth.OAuthProvider('apple.com');
        window.firebase.auth().signInWithPopup(authProvider).then(function (res) {
          var u = res && res.user ? res.user : null;
          if (u && u.displayName) {
            $('inputNickname').value = safeStr(u.displayName).replace(/\s+/g, '').slice(0, 10);
          }
          $('modalSettings').classList.add('hidden');
          $('modalLogin').style.zIndex = '90';
          $('modalLogin').classList.remove('hidden');
          $('btnLoginClose').classList.remove('hidden');
          showLoginStep('profile');
        }).catch(function () {
          showToast('OAuth error');
        });
        return;
      } catch (e) {}
    }
    $('modalSettings').classList.add('hidden');
    $('modalLogin').style.zIndex = '90';
    $('modalLogin').classList.remove('hidden');
    $('btnLoginClose').classList.remove('hidden');
    if (isLoggedIn()) {
      $('inputNickname').value = state.profile.name;
      state.selectedCountry = state.profile.country;
    }
    showLoginStep('profile');
  }

  // -------------------- GAMEPLAY ENGINE (AUDIO-INDEPENDENT CORE LOOP) --------------------
  function startMode(mode) {
    if (mode === 'daily' && isDailyLocked()) {
      showToast(t('dailyLockedToast'));
      try { playSfx('fail'); } catch (e) {}
      return;
    }

    var blockCount = getBlockCountForMode(mode);
    state.mode = mode;
    state.playing = true;
    state.started = false;
    state.idx = 0;
    state.startTime = 0;
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }

    if (mode === 'daily') {
      state.blocks = generateDailyBlocks(getTodayDateKey());
      var leftTries = Math.max(0, DAILY_MAX_FAILS - getDailyFailCount());
      $('txtHudRemLabel').textContent = t('dailyRankTab') + ' · ' + leftTries + '/' + DAILY_MAX_FAILS;
    } else {
      state.blocks = [];
      for (var i = 0; i < blockCount; i++) {
        state.blocks.push(Math.random() < 0.5 ? 'red' : 'blue');
      }
      $('txtHudRemLabel').textContent = t('rem');
    }

    $('hudRemaining').textContent = String(blockCount);
    $('hudTimer').textContent = '0.00s';
    $('ghostLayer').innerHTML = '';
    showScreen('play');
    renderBlockStack();

    // Isolate audio calls AFTER core gameplay state is ready
    try {
      unlockAudio();
      if (state.musicOn) startBgm();
      playSfx('ui');
    } catch (e) {}
  }

  function renderBlockStack() {
    var stack = $('blockStack');
    if (!stack) return;
    var th = getTheme(state.theme);
    var html = '';
    // Render active bottom block + uniform-size waiting blocks above it
    for (var k = 0; k < 7; k++) {
      var bi = state.idx + k;
      if (bi >= state.blocks.length) break;
      var color = state.blocks[bi];
      var cls = 'game-block ' + (color === 'red' ? 'is-red' : 'is-blue') + ' ' + th.cls + ' uniform-block-size' + (k === 0 ? ' active-focus-ring' : '');
      var op = k === 0 ? 1 : Math.max(0.84, 0.94 - k * 0.016);
      html += '<div class="' + cls + '" style="opacity:' + op + ';"></div>';
    }
    stack.innerHTML = html;
  }

  function spawnAfterimage(color, dir) {
    var layer = $('ghostLayer');
    if (!layer) return;
    var th = getTheme(state.theme);
    var el = document.createElement('div');
    var animCls = (th.id === 'leaf')
      ? (dir === 'left' ? 'fly-leaf-left' : 'fly-leaf-right')
      : (dir === 'left' ? 'fly-left' : 'fly-right');
    el.className = 'game-block ' + (color === 'red' ? 'is-red' : 'is-blue') + ' ' + th.cls + ' uniform-block-size fly-ghost ' + animCls;
    layer.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 300);
  }

  function tickTimer() {
    if (!state.playing || !state.started) return;
    var sec = (performance.now() - state.startTime) / 1000;
    $('hudTimer').textContent = sec.toFixed(2) + 's';
    state.rafId = requestAnimationFrame(tickTimer);
  }

  function calcPatternLuck(blocks) {
    var switches = 0;
    for (var i = 1; i < blocks.length; i++) {
      if (blocks[i] !== blocks[i - 1]) switches++;
    }
    var ratio = switches / Math.max(1, blocks.length - 1);
    if (ratio < 0.43) return { key: 'hot', label: t('luckHot') };
    if (ratio > 0.57) return { key: 'hard', label: t('luckHard') };
    return { key: 'bal', label: t('luckBal') };
  }

  function handleTap(color) {
    if (!state.playing) return;

    // 1) Core State & Timer Update FIRST (completely independent of audio)
    if (!state.started) {
      state.started = true;
      state.startTime = performance.now();
      state.rafId = requestAnimationFrame(tickTimer);
    }

    var expected = state.blocks[state.idx];

    // ---- FAIL (Game Over): Only show interstitial ad on every Nth consecutive fail ----
    if (color !== expected) {
      state.playing = false;
      if (state.rafId) {
        cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
      var threshold = Math.max(1, Number(AD_CONFIG.failAdThreshold) || 3);
      var nextStreak = state.failStreak + 1;
      var triggerAd = AD_CONFIG.enabled && nextStreak >= threshold;

      if (triggerAd) {
        setFailStreak(0);
      } else {
        setFailStreak(nextStreak);
      }

      var dailyFailsAfter = (state.mode === 'daily') ? incrementDailyFailCount() : 0;

      state.lastRun = {
        cleared: false,
        mode: state.mode,
        count: state.idx,
        adTriggered: triggerAd,
        failStreakSnapshot: triggerAd ? threshold : nextStreak,
        dailyFailsAfter: dailyFailsAfter
      };

      if (triggerAd) {
        setTimeout(function () { showInterstitialAd(openResultModal); }, 380);
      } else {
        // Skip ad completely on 1st & 2nd consecutive fails for instant fast retry
        setTimeout(openResultModal, 180);
      }

      try { playSfx('fail'); } catch (e) {}
      return;
    }

    // ---- CORRECT TAP ----
    state.idx++;
    var rem = state.blocks.length - state.idx;
    $('hudRemaining').textContent = String(rem);

    // ---- CLEAR (Success): ALWAYS reset failStreak = 0 & show interstitial ad on EVERY clear ----
    if (rem <= 0) {
      state.playing = false;
      if (state.rafId) {
        cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
      setFailStreak(0);

      var finalTime = Number(((performance.now() - state.startTime) / 1000).toFixed(2));
      $('hudTimer').textContent = finalTime.toFixed(2) + 's';

      // Immediately clear stack completely so ZERO blocks remain visible behind ad/result modal
      var stackEl = $('blockStack');
      if (stackEl) stackEl.innerHTML = '';
      spawnAfterimage(color, color === 'red' ? 'left' : 'right');

      var luck = calcPatternLuck(state.blocks);
      state.lastRun = {
        cleared: true,
        mode: state.mode,
        dateKey: state.mode === 'daily' ? getTodayDateKey() : '',
        time: finalTime,
        luck: luck,
        submitted: false
      };
      if (isLoggedIn()) {
        saveScoreRecord(state.mode, finalTime);
        state.lastRun.submitted = true;
      }

      setTimeout(function () { showInterstitialAd(openResultModal); }, 400);
      try {
        playSfx(color);
        playSfx('clear');
      } catch (e) {}
    } else {
      renderBlockStack();
      spawnAfterimage(color, color === 'red' ? 'left' : 'right');
      try { playSfx(color); } catch (e) {}
    }
  }

  // -------------------- INTERSTITIAL AD (CAPACITOR ADMOB + 3s FALLBACK) --------------------
  var admobReady = null; // Promise<boolean>, runs consent flow once
  function admobPlugin() {
    return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob) || null;
  }
  function personalizedAdsAllowed() {
    return safeStorage.get('split100_ads_personalized', '0') === '1';
  }
  function initAdMobOnce() {
    if (admobReady) return admobReady;
    var AdMob = admobPlugin();
    if (!AdMob || !AD_CONFIG.admobIosInterstitialId) { admobReady = Promise.resolve(false); return admobReady; }
    admobReady = (async function () {
      try {
        await AdMob.initialize();
        // UMP consent (EEA): show form only when required
        var consentInfo = await AdMob.requestConsentInfo();
        if (consentInfo && consentInfo.isConsentFormAvailable && consentInfo.status === 'REQUIRED') {
          consentInfo = await AdMob.showConsentForm();
        }
        if (consentInfo && consentInfo.canRequestAds === false) return false;
        // ATT on iOS, only if user chose personalized ads in our privacy modal
        if (personalizedAdsAllowed() && typeof AdMob.requestTrackingAuthorization === 'function') {
          try {
            var tracking = (typeof AdMob.trackingAuthorizationStatus === 'function')
              ? await AdMob.trackingAuthorizationStatus() : null;
            if (!tracking || tracking.status === 'notDetermined') {
              await AdMob.requestTrackingAuthorization();
            }
          } catch (e) {}
        }
        return true;
      } catch (e) { return false; }
    })();
    return admobReady;
  }
  function showInterstitialAd(onDone) {
    if (!AD_CONFIG.enabled) { onDone(); return; }
    var AdMob = admobPlugin();
    if (AdMob && AD_CONFIG.admobIosInterstitialId) {
      state.adActive = true;
      stopBgm();
      var finished = false;
      var doneNative = function () {
        if (finished) return; finished = true;
        state.adActive = false;
        if (state.musicOn) startBgm();
        onDone();
      };
      // Safety timeout so the game never blocks on a hung ad
      setTimeout(doneNative, 30000);
      initAdMobOnce().then(function (ok) {
        if (!ok) throw new Error('admob not ready');
        return AdMob.prepareInterstitial({
          adId: AD_CONFIG.admobIosInterstitialId,
          npa: !personalizedAdsAllowed()
        });
      }).then(function () {
        return AdMob.showInterstitial();
      }).then(doneNative).catch(function () {
        // No ad filled (e.g. AdMob app review pending): skip straight
        // to the result instead of showing a placeholder ad modal.
        doneNative();
      });
      return;
    }
    onDone();
  }
  function showFallbackAdModal(onDone) {
    state.adActive = true;
    state.adCallback = onDone;
    stopBgm();
    $('modalAd').classList.remove('hidden');

    var sec = AD_CONFIG.countdownSec || 3;
    var btn = $('btnAdClose');
    btn.disabled = true;
    btn.className = 'px-3 py-1 rounded-full bg-slate-800 text-xs font-bold text-slate-400';
    btn.textContent = sec + 's';

    clearInterval(state.adTimerId);
    state.adTimerId = setInterval(function () {
      sec--;
      if (sec <= 0) {
        clearInterval(state.adTimerId);
        btn.disabled = false;
        btn.className = 'px-3.5 py-1 rounded-full bg-white text-slate-950 text-xs font-black active:scale-95';
        btn.textContent = '× ' + t('adClose');
      } else {
        btn.textContent = sec + 's';
      }
    }, 1000);
  }

  function closeInterstitialAd() {
    var btn = $('btnAdClose');
    if (btn && btn.disabled) return;
    clearInterval(state.adTimerId);
    state.adActive = false;
    $('modalAd').classList.add('hidden');
    if (state.musicOn) startBgm();
    if (typeof state.adCallback === 'function') {
      var cb = state.adCallback;
      state.adCallback = null;
      cb();
    }
  }

  // -------------------- RESULT MODAL + 760x1040 PNG SHARE CARD --------------------
  function luckIconSvg(key) {
    if (key === 'hot') return '<svg width="16" height="16" viewBox="0 0 24 24" fill="#f97316"><path d="M12 2c2 3.5 5 5.5 5 10a5 5 0 1 1-10 0c0-2.4 1.2-4.4 2.5-6 .3 1.7 1.3 2.5 2.5 2.5C11 6.5 11.2 4 12 2z"/></svg>';
    if (key === 'hard') return '<svg width="16" height="16" viewBox="0 0 24 24" fill="#fbbf24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>';
    return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2.2"><path d="M12 3v18M5 7h14M5 7l-2 6h4l-2-6zm14 0l-2 6h4l-2-6z"/></svg>';
  }

  function openResultModal() {
    var run = state.lastRun;
    if (!run) return;
    $('modalResult').classList.remove('hidden');
    $('resClearView').classList.toggle('hidden', !run.cleared);
    $('resFailView').classList.toggle('hidden', run.cleared);

    var totalBlocks = getBlockCountForMode(run.mode);

    if (!run.cleared) {
      $('resFailProgress').textContent = run.count + ' / ' + totalBlocks + (state.lang === 'ko' ? '개' : ' BLOCKS');
      var hintEl = $('resFailStreakHint');
      if (hintEl) {
        if (run.mode === 'daily') {
          var remain = Math.max(0, DAILY_MAX_FAILS - (run.dailyFailsAfter || getDailyFailCount()));
          if (remain <= 0) {
            hintEl.className = 'text-[11px] font-bold text-rose-400 mb-5 min-h-[16px]';
            hintEl.textContent = t('dailyFailOver');
          } else {
            hintEl.className = 'text-[11px] font-bold text-amber-300 mb-5 min-h-[16px]';
            hintEl.textContent = t('dailyFailRemain') + ': ' + remain + '/' + DAILY_MAX_FAILS;
          }
        } else if (!run.adTriggered && AD_CONFIG.enabled) {
          var threshold = Math.max(1, Number(AD_CONFIG.failAdThreshold) || 3);
          hintEl.className = 'text-[11px] font-semibold text-emerald-400/90 mb-5 min-h-[16px]';
          hintEl.textContent = t('fastRetryHint') + ' (' + run.failStreakSnapshot + '/' + threshold + ')';
        } else {
          hintEl.textContent = '';
        }
      }
      return;
    }

    var ani = getAnimalRank(run.mode, run.time);
    var bps = (totalBlocks / Math.max(0.01, run.time)).toFixed(1);
    var recs = getModeRecords(run.mode);
    var rankNum = recs.filter(function (r) { return r.time < run.time; }).length + 1;

    $('resModeTag').textContent = run.mode === 'daily'
      ? ('DAILY 100 CLEAR · ' + (run.dateKey || getTodayDateKey()))
      : (run.mode + ' ' + t('blocksCap') + ' CLEAR');
    var ringEl = $('resAnimalRing');
    ringEl.className = 'w-32 h-32 mx-auto flex items-center justify-center mb-2';
    ringEl.style.borderColor = '';
    ringEl.innerHTML = animalBadgeHtml(ani.id, 128, true);
    $('resAnimalTitle').textContent = (state.lang === 'ko' ? ani.ko : ani.en);
    $('resTimeText').textContent = run.time.toFixed(2) + 's';
    $('resSubStats').textContent = bps + '/s  ·  #' + rankNum;

    if (isLoggedIn()) {
      var ct = getCountry(state.profile.country);
      $('resPlayerLine').innerHTML = flagSvg(ct.code, 20, 14) + '<span>' + (state.lang === 'ko' ? ct.ko : ct.en) + ' · ' + state.profile.name + '</span>';
    } else {
      $('resPlayerLine').innerHTML = '<span>' + t('guest') + '</span>';
    }

    $('resLuckValue').innerHTML = '<span>' + run.luck.label + '</span>' + luckIconSvg(run.luck.key);
    $('btnResLoginSubmit').classList.toggle('hidden', isLoggedIn());
  }

  function drawRoundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // Exact textAlign='left' + measureText centering (prevents iOS WebKit emoji right-shift bug)
  function drawCenteredText(ctx, text, cx, y, font, color, maxW) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    var w = ctx.measureText(text).width;
    if (maxW && w > maxW) {
      var ratio = maxW / w;
      var m = font.match(/(\d+)px/);
      if (m) {
        ctx.font = font.replace(m[0], Math.max(16, Math.floor(Number(m[1]) * ratio)) + 'px');
        w = ctx.measureText(text).width;
      }
    }
    ctx.fillText(text, Math.round(cx - w / 2), y);
  }

  function drawCanvasFlag(ctx, code, x, y, w, h) {
    var cc = getCountry(code).code;
    ctx.save();
    drawRoundRectPath(ctx, x, y, w, h, 5);
    ctx.clip();

    if (cc === 'KR') {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#cd2e3a'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.28, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#0047a0'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.28, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.fillRect(x + 5, y + 4, 6, 2); ctx.fillRect(x + w - 11, y + 4, 6, 2);
      ctx.fillRect(x + 5, y + h - 6, 6, 2); ctx.fillRect(x + w - 11, y + h - 6, 6, 2);
    } else if (cc === 'US') {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#b22234';
      for (var i = 0; i < 7; i++) ctx.fillRect(x, y + i * (h / 6.5), w, h / 13);
      ctx.fillStyle = '#3c3b6e'; ctx.fillRect(x, y, w * 0.44, h * 0.54);
    } else if (cc === 'JP') {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#bc002d'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, h * 0.28, 0, Math.PI * 2); ctx.fill();
    } else if (cc === 'GB') {
      ctx.fillStyle = '#012169'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h); ctx.stroke();
      ctx.strokeStyle = '#c8102e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + w / 2 - 3.5, y, 7, h); ctx.fillRect(x, y + h / 2 - 3.5, w, 7);
      ctx.fillStyle = '#c8102e'; ctx.fillRect(x + w / 2 - 2, y, 4, h); ctx.fillRect(x, y + h / 2 - 2, w, 4);
    } else if (cc === 'HU') {
      ctx.fillStyle = '#ce2939'; ctx.fillRect(x, y, w, h / 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y + h / 3, w, h / 3);
      ctx.fillStyle = '#477050'; ctx.fillRect(x, y + (2 * h) / 3, w, h / 3);
    } else if (cc === 'DE') {
      ctx.fillStyle = '#111827'; ctx.fillRect(x, y, w, h / 3);
      ctx.fillStyle = '#dd0000'; ctx.fillRect(x, y + h / 3, w, h / 3);
      ctx.fillStyle = '#ffce00'; ctx.fillRect(x, y + (2 * h) / 3, w, h / 3);
    } else if (cc === 'FR') {
      ctx.fillStyle = '#0055a4'; ctx.fillRect(x, y, w / 3, h);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + w / 3, y, w / 3, h);
      ctx.fillStyle = '#ef4135'; ctx.fillRect(x + (2 * w) / 3, y, w / 3, h);
    } else if (cc === 'IT') {
      ctx.fillStyle = '#009246'; ctx.fillRect(x, y, w / 3, h);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + w / 3, y, w / 3, h);
      ctx.fillStyle = '#ce2b37'; ctx.fillRect(x + (2 * w) / 3, y, w / 3, h);
    } else if (cc === 'CA') {
      ctx.fillStyle = '#d80621'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + w * 0.25, y, w * 0.5, h);
      ctx.fillStyle = '#d80621'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 4.5, 0, Math.PI * 2); ctx.fill();
    } else if (cc === 'NL') {
      ctx.fillStyle = '#ae1c28'; ctx.fillRect(x, y, w, h / 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y + h / 3, w, h / 3);
      ctx.fillStyle = '#21468b'; ctx.fillRect(x, y + (2 * h) / 3, w, h / 3);
    } else if (cc === 'SE') {
      ctx.fillStyle = '#006aa7'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#fecc00'; ctx.fillRect(x + w * 0.28, y, 5, h); ctx.fillRect(x, y + h / 2 - 2.5, w, 5);
    } else if (cc === 'CH') {
      ctx.fillStyle = '#d52b1e'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + w / 2 - 2.5, y + 5, 5, h - 10); ctx.fillRect(x + w / 2 - 7, y + h / 2 - 2.5, 14, 5);
    } else if (cc === 'PL') {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, h / 2);
      ctx.fillStyle = '#dc143c'; ctx.fillRect(x, y + h / 2, w, h / 2);
    } else if (cc === 'ID') {
      ctx.fillStyle = '#ce1126'; ctx.fillRect(x, y, w, h / 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y + h / 2, w, h / 2);
    } else if (cc === 'UA') {
      ctx.fillStyle = '#0057b7'; ctx.fillRect(x, y, w, h / 2);
      ctx.fillStyle = '#ffd700'; ctx.fillRect(x, y + h / 2, w, h / 2);
    } else if (cc === 'CN' || cc === 'VN') {
      ctx.fillStyle = '#de2910'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#ffde00'; ctx.beginPath(); ctx.arc(x + (cc === 'VN' ? w / 2 : 10), y + (cc === 'VN' ? h / 2 : 9), 4.5, 0, Math.PI * 2); ctx.fill();
    } else if (cc === 'BR') {
      ctx.fillStyle = '#009c3b'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#ffdf00'; ctx.beginPath(); ctx.moveTo(x + w / 2, y + 3); ctx.lineTo(x + w - 4, y + h / 2); ctx.lineTo(x + w / 2, y + h - 3); ctx.lineTo(x + 4, y + h / 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#002776'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 5, 0, Math.PI * 2); ctx.fill();
    } else if (cc === 'IN') {
      ctx.fillStyle = '#ff9933'; ctx.fillRect(x, y, w, h / 3);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y + h / 3, w, h / 3);
      ctx.fillStyle = '#138808'; ctx.fillRect(x, y + (2 * h) / 3, w, h / 3);
      ctx.strokeStyle = '#000080'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 3, 0, Math.PI * 2); ctx.stroke();
    } else if (cc === 'ES') {
      ctx.fillStyle = '#aa151b'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#f1bf00'; ctx.fillRect(x, y + h * 0.25, w, h * 0.5);
    } else if (cc === 'MX') {
      ctx.fillStyle = '#006847'; ctx.fillRect(x, y, w / 3, h);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + w / 3, y, w / 3, h);
      ctx.fillStyle = '#ce1126'; ctx.fillRect(x + (2 * w) / 3, y, w / 3, h);
      ctx.fillStyle = '#7c4a1d'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 3, 0, Math.PI * 2); ctx.fill();
    } else if (cc === 'TH') {
      ctx.fillStyle = '#a51931'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y + h * 0.17, w, h * 0.66);
      ctx.fillStyle = '#2d2a4a'; ctx.fillRect(x, y + h * 0.34, w, h * 0.32);
    } else if (cc === 'SG') {
      ctx.fillStyle = '#ef3340'; ctx.fillRect(x, y, w, h / 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y + h / 2, w, h / 2);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + 10, y + 6, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ef3340'; ctx.beginPath(); ctx.arc(x + 11.5, y + 6, 3, 0, Math.PI * 2); ctx.fill();
    } else if (cc === 'PH') {
      ctx.fillStyle = '#0038a8'; ctx.fillRect(x, y, w, h / 2);
      ctx.fillStyle = '#ce1126'; ctx.fillRect(x, y + h / 2, w, h / 2);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.42, y + h / 2); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fcd116'; ctx.beginPath(); ctx.arc(x + 6, y + h / 2, 2.5, 0, Math.PI * 2); ctx.fill();
    } else if (cc === 'TW') {
      ctx.fillStyle = '#fe0000'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#000095'; ctx.fillRect(x, y, w / 2, h / 2);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + w / 4, y + h / 4, 3.2, 0, Math.PI * 2); ctx.fill();
    } else if (cc === 'AU') {
      ctx.fillStyle = '#00008b'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#c8102e'; ctx.fillRect(x, y + 4, 15, 2.5); ctx.fillRect(x + 6, y, 2.5, 11);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + w * 0.75, y + h * 0.55, 2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#334155'; ctx.fillRect(x, y, w, h);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.4;
    drawRoundRectPath(ctx, x, y, w, h, 5);
    ctx.stroke();
  }

  function drawCanvasLuckIcon(ctx, key, cx, cy) {
    ctx.save();
    if (key === 'hot') {
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 14);
      ctx.quadraticCurveTo(cx + 12, cy - 2, cx + 9, cy + 8);
      ctx.arc(cx, cy + 5, 9, 0.25, Math.PI - 0.25);
      ctx.quadraticCurveTo(cx - 12, cy - 2, cx, cy - 14);
      ctx.fill();
    } else if (key === 'hard') {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(cx + 2, cy - 14);
      ctx.lineTo(cx - 10, cy + 2);
      ctx.lineTo(cx - 1, cy + 2);
      ctx.lineTo(cx - 3, cy + 14);
      ctx.lineTo(cx + 10, cy - 2);
      ctx.lineTo(cx + 1, cy - 2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 12); ctx.lineTo(cx, cy + 12);
      ctx.moveTo(cx - 11, cy - 6); ctx.lineTo(cx + 11, cy - 6);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(cx - 9, cy + 3, 4, 0, Math.PI); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 9, cy + 3, 4, 0, Math.PI); ctx.fill();
    }
    ctx.restore();
  }

  function drawCanvasTierCrest(ctx, ani, cx, cy, r) {
    ctx.save();
    ctx.translate(cx, cy);
    var id = ani.id;

    // 1) Tier Wings & Aura
    var wingCount = id === 'cheetah' ? 3 : (id === 'panther' || id === 'wolf') ? 2 : (id === 'fox' || id === 'rabbit') ? 1 : 0;
    if (id === 'cheetah' || id === 'panther' || id === 'wolf') {
      var glow = ctx.createRadialGradient(0, 0, r * 0.7, 0, 0, r * 1.55);
      glow.addColorStop(0, id === 'cheetah' ? 'rgba(56,189,248,0.32)' : id === 'panther' ? 'rgba(244,63,94,0.30)' : 'rgba(56,189,248,0.24)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
      ctx.fill();
    }

    if (wingCount > 0) {
      [-1, 1].forEach(function (dir) {
        ctx.save();
        ctx.scale(dir, 1);
        for (var w = 0; w < wingCount; w++) {
          var spread = r * (1.28 + w * 0.14);
          var topY = -r * (0.68 - w * 0.24);
          var botY = r * (0.28 + w * 0.18);
          ctx.beginPath();
          ctx.moveTo(r * 0.72, topY + 14);
          ctx.lineTo(spread, topY - 12);
          ctx.lineTo(spread - 18, (topY + botY) * 0.5);
          ctx.lineTo(spread - 8, botY);
          ctx.lineTo(r * 0.72, botY + 8);
          ctx.closePath();
          ctx.fillStyle = (id === 'cheetah' && w === 1) ? '#38bdf8' : (id === 'panther' && w === 0) ? '#1e1b2e' : ani.color;
          ctx.fill();
          ctx.strokeStyle = id === 'panther' ? '#fbbf24' : 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
        ctx.restore();
      });
    } else if (id === 'turtle') {
      [-1, 1].forEach(function (dir) {
        ctx.beginPath();
        ctx.moveTo(dir * r * 0.85, -24);
        ctx.lineTo(dir * r * 1.22, -6);
        ctx.lineTo(dir * r * 1.15, 18);
        ctx.lineTo(dir * r * 0.85, 24);
        ctx.closePath();
        ctx.fillStyle = '#cbd5e1';
        ctx.fill();
      });
    }

    // 2) Top Crown / Crest
    if (id !== 'sloth') {
      ctx.beginPath();
      if (id === 'cheetah' || id === 'panther' || id === 'wolf') {
        ctx.moveTo(-46, -r + 12);
        ctx.lineTo(-40, -r - 36);
        ctx.lineTo(-16, -r - 12);
        ctx.lineTo(0, -r - 48);
        ctx.lineTo(16, -r - 12);
        ctx.lineTo(40, -r - 36);
        ctx.lineTo(46, -r + 12);
      } else {
        ctx.moveTo(-34, -r + 10);
        ctx.lineTo(-22, -r - 22);
        ctx.lineTo(0, -r - 34);
        ctx.lineTo(22, -r - 22);
        ctx.lineTo(34, -r + 10);
      }
      ctx.closePath();
      ctx.fillStyle = id === 'panther' ? '#1e1b2e' : id === 'turtle' ? '#cbd5e1' : ani.color;
      ctx.fill();
      ctx.strokeStyle = id === 'cheetah' ? '#fffbeb' : id === 'panther' ? '#fbbf24' : '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // 3) Outer Metallic Bezel + Inner Medallion
    ctx.beginPath();
    ctx.arc(0, 0, r + 10, 0, Math.PI * 2);
    ctx.fillStyle = id === 'sloth' ? '#8b5a34' : id === 'turtle' ? '#94a3b8' : id === 'panther' ? '#1e1b2e' : ani.color;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = id === 'cheetah' ? '#fbbf24' : ani.color;
    ctx.stroke();

    // 3.5) Realistic Animal Portrait clipped inside medallion
    var pImg = ANIMAL_PORTRAIT_IMGS[id];
    if (pImg && pImg.complete && pImg.naturalWidth > 0) {
      var pr = r - 4;
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, pr, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(pImg, -pr, -pr, pr * 2, pr * 2);
      var vig = ctx.createRadialGradient(0, -pr * 0.08, pr * 0.55, 0, 0, pr);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,0,0,0.52)');
      ctx.fillStyle = vig;
      ctx.fillRect(-pr, -pr, pr * 2, pr * 2);
      ctx.restore();
    } else {
      ctx.fillStyle = ani.color;
      ctx.beginPath(); ctx.arc(0, 4, 38, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-30, -14); ctx.lineTo(-22, -40); ctx.lineTo(-6, -24); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(30, -14); ctx.lineTo(22, -40); ctx.lineTo(6, -24); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#0b0e17';
      ctx.beginPath(); ctx.arc(-13, 0, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(13, 0, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-6, 12); ctx.lineTo(6, 12); ctx.lineTo(0, 20); ctx.closePath(); ctx.fill();
    }

    // Inner metallic rim highlight
    ctx.beginPath();
    ctx.arc(0, 0, r - 4, 0, Math.PI * 2);
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = id === 'cheetah' ? '#fde68a' : ani.color;
    ctx.stroke();

    if (id === 'cheetah' || id === 'wolf') {
      ctx.beginPath();
      ctx.arc(0, 0, r - 8, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#7dd3fc';
      ctx.stroke();
    }

    // 4) Bottom Tier Jewel
    ctx.beginPath();
    ctx.moveTo(0, r - 12);
    ctx.lineTo(18, r + 10);
    ctx.lineTo(0, r + 34);
    ctx.lineTo(-18, r + 10);
    ctx.closePath();
    ctx.fillStyle = id === 'cheetah' ? '#38bdf8' : id === 'sloth' ? '#c69265' : ani.color;
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.restore();
  }

  function generateSharePng() {
    var run = state.lastRun;
    if (!run || !run.cleared) return '';
    var c = document.createElement('canvas');
    c.width = 760;
    c.height = 1040;
    var ctx = c.getContext('2d');
    var cx = 380;

    // Background
    ctx.fillStyle = '#0b0e17';
    ctx.fillRect(0, 0, 760, 1040);

    // Card Container
    ctx.fillStyle = '#141928';
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    drawRoundRectPath(ctx, 48, 48, 664, 944, 42);
    ctx.fill();
    ctx.stroke();

    var ani = getAnimalRank(run.mode, run.time);
    var totalBlocks = getBlockCountForMode(run.mode);
    var bps = (totalBlocks / Math.max(0.01, run.time)).toFixed(1);
    var recs = getModeRecords(run.mode);
    var rankNum = recs.filter(function (r) { return r.time < run.time; }).length + 1;

    drawCenteredText(ctx, 'SPLIT 100', cx, 134, '900 56px Inter, sans-serif', '#ffffff');
    var subHeader = run.mode === 'daily'
      ? ('DAILY 100 · ' + (run.dateKey || getTodayDateKey()))
      : (run.mode + ' BLOCKS');
    drawCenteredText(ctx, subHeader, cx, 192, '700 24px Inter, sans-serif', '#94a3b8');

    // Animal Crest Ring
    drawCanvasTierCrest(ctx, ani, cx, 340, 86);

    // Portrait is rendered directly inside drawCanvasTierCrest

    var aniLabel = state.lang === 'ko' ? ani.ko : ani.en;
    drawCenteredText(ctx, aniLabel, cx, 480, '800 36px Inter, sans-serif', '#ffffff', 580);
    drawCenteredText(ctx, run.time.toFixed(2) + 's', cx, 586, '900 100px Inter, sans-serif', '#ffffff');
    drawCenteredText(ctx, bps + '/s   ·   #' + rankNum, cx, 670, '800 32px Inter, sans-serif', '#fbbf24');

    // Country Flag + Name (exact textAlign='left' math centering)
    if (isLoggedIn()) {
      var ct = getCountry(state.profile.country);
      var playerTxt = (state.lang === 'ko' ? ct.ko : ct.en) + ' · ' + state.profile.name;
      ctx.font = '700 28px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      var pw = ctx.measureText(playerTxt).width;
      if (pw > 500) {
        ctx.font = '700 22px Inter, sans-serif';
        pw = ctx.measureText(playerTxt).width;
      }
      var fw = 40;
      var fh = 26;
      var gap = 14;
      var startPX = Math.round(cx - (fw + gap + pw) / 2);
      drawCanvasFlag(ctx, ct.code, startPX, 742 - fh / 2, fw, fh);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(playerTxt, startPX + fw + gap, 742);
    } else {
      drawCenteredText(ctx, t('guest'), cx, 742, '700 28px Inter, sans-serif', '#e2e8f0', 580);
    }

    // Pattern Luck Box (exact textAlign='left' centering + drawn vector icon)
    ctx.fillStyle = '#0f1422';
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    drawRoundRectPath(ctx, 104, 804, 552, 134, 26);
    ctx.fill();
    ctx.stroke();

    drawCenteredText(ctx, t('luckLabel'), cx, 845, '700 22px Inter, sans-serif', '#94a3b8');

    ctx.font = '800 34px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    var lw = ctx.measureText(run.luck.label).width;
    var iconSpace = 36;
    var startLX = Math.round(cx - (lw + iconSpace) / 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(run.luck.label, startLX, 896);
    drawCanvasLuckIcon(ctx, run.luck.key, startLX + lw + 22, 896);

    return c.toDataURL('image/png');
  }

  function handleShareClick() {
    playSfx('ui');
    var url = generateSharePng();
    if (!url) return;
    state.sharePngUrl = url;

    fetch(url)
      .then(function (r) { return r.blob(); })
      .then(function (blob) {
        var file = new File([blob], 'split100-result.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          return navigator.share({ files: [file], title: 'SPLIT 100' });
        }
        $('sharePreviewImg').src = url;
        $('modalSharePreview').classList.remove('hidden');
      })
      .catch(function () {
        $('sharePreviewImg').src = url;
        $('modalSharePreview').classList.remove('hidden');
      });
  }

  // -------------------- STARTUP FLOW --------------------
  function runStartupFlow() {
    if (state.privacyDone) initAdMobOnce();
    if (!state.privacyDone) {
      $('modalPrivacy').classList.remove('hidden');
    } else if (!isLoggedIn() && !state.guestChosen) {
      openLoginModal(false, false);
    }
  }

  // -------------------- BULLETPROOF PAD & EVENT WIRING --------------------
  function bindPad(id, color) {
    var el = $(id);
    if (!el) return;
    var lastTapAt = 0;

    function fire(e) {
      if (e && e.cancelable) {
        try { e.preventDefault(); } catch (err) {}
      }
      var now = performance.now();
      if (now - lastTapAt < 18) return; // guard against synthetic duplicate firing only
      lastTapAt = now;
      el.classList.add('is-pressed');
      setTimeout(function () { el.classList.remove('is-pressed'); }, 70);
      handleTap(color);
    }

    if (window.PointerEvent) {
      el.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        fire(e);
      }, { passive: false });
    } else {
      var touchHandled = false;
      el.addEventListener('touchstart', function (e) {
        touchHandled = true;
        fire(e);
      }, { passive: false });
      el.addEventListener('mousedown', function (e) {
        if (touchHandled || e.button !== 0) {
          touchHandled = false;
          return;
        }
        fire(e);
      });
    }
  }

  function wireEvents() {
    // Privacy Modal
    on('btnPrivKo', 'click', function () { state.lang = 'ko'; safeStorage.set('split100_lang', 'ko'); applyLanguage(); });
    on('btnPrivEn', 'click', function () { state.lang = 'en'; safeStorage.set('split100_lang', 'en'); applyLanguage(); });
    on('btnPrivMore', 'click', function () {
      var b = $('privMoreBody');
      b.classList.toggle('hidden');
      $('privMoreArrow').textContent = b.classList.contains('hidden') ? '▾' : '▴';
    });
    function finishPrivacy(personalized) {
      try { unlockAudio(); } catch (e) {}
      state.privacyDone = true;
      safeStorage.set('split100_privacy', '1');
      safeStorage.set('split100_ads_personalized', personalized ? '1' : '0');
      admobReady = null; // re-run consent flow with the new choice
      initAdMobOnce();
      $('modalPrivacy').classList.add('hidden');
      if (state.musicOn) startBgm();
      if (!isLoggedIn() && !state.guestChosen) openLoginModal(false, false);
    }
    on('btnPrivAgree', 'click', function () { finishPrivacy(true); });
    on('btnPrivEssential', 'click', function () { finishPrivacy(false); });

    // Login / Profile Modal (Never closes on backdrop click)
    on('btnLoginClose', 'click', function () { $('modalLogin').classList.add('hidden'); });
    // [v1] 소셜 로그인 비활성화 — Apple/Facebook 로그인을 구현할 때 아래 두 줄과 index.html의 버튼 주석을 함께 해제하세요.
    // on('btnLoginApple', 'click', function () { triggerSocialProvider('apple'); });
    // on('btnLoginFacebook', 'click', function () { triggerSocialProvider('facebook'); });
    on('btnLoginNickname', 'click', function () { triggerSocialProvider('local'); });
    on('btnLoginGuest', 'click', function () {
      playSfx('ui');
      state.guestChosen = true;
      safeStorage.set('split100_guest_chosen', '1');
      $('modalLogin').classList.add('hidden');
      updatePlayerPills();
    });
    on('btnProfileBack', 'click', function () { playSfx('ui'); showLoginStep('choice'); });
    on('btnCountryToggle', 'click', function () {
      $('countryDropdownPanel').classList.toggle('hidden');
      renderCountryList($('inputCountrySearch').value);
    });
    on('inputCountrySearch', 'input', function (e) { renderCountryList(e.target.value); });
    on('countryListWrap', 'click', function (e) {
      var btn = e.target.closest('button[data-cc]');
      if (!btn) return;
      state.selectedCountry = btn.getAttribute('data-cc');
      renderSelectedCountryBtn();
      $('countryDropdownPanel').classList.add('hidden');
    });
    on('btnProfileSave', 'click', function () {
      var raw = safeStr($('inputNickname').value).trim();
      if (!raw || raw.length > 10 || /\s/.test(raw)) {
        $('txtNickError').textContent = t('nickErr');
        $('txtNickError').classList.remove('hidden');
        return;
      }
      var uid = getDeviceUid();
      state.profile = { name: raw, country: state.selectedCountry, provider: state.pendingProvider, uid: uid };
      state.guestChosen = false;
      safeStorage.setJSON('split100_profile_v2', state.profile);
      $('modalLogin').classList.add('hidden');
      updatePlayerPills();
      updateSettingsUI();
      playSfx('ui');

      // Auto-submit just-completed score if user signed in from Result screen
      if (state.lastRun && state.lastRun.cleared && !state.lastRun.submitted) {
        saveScoreRecord(state.lastRun.mode, state.lastRun.time);
        state.lastRun.submitted = true;
        openResultModal();
        showToast(t('toastScoreSaved'));
      }
    });

    // Main Screen
    on('btnMainPlayerPill', 'click', function () { playSfx('ui'); openLoginModal(isLoggedIn(), true); });
    on('btnMainThemePill', 'click', function () { playSfx('ui'); renderShopGrid(); $('modalShop').classList.remove('hidden'); });
    on('btnMainPlay', 'click', function () {
      try { unlockAudio(); if (state.musicOn) startBgm(); playSfx('ui'); } catch (e) {}
      showScreen('mode');
    });
    on('btnMainSettings', 'click', function () { playSfx('ui'); updateSettingsUI(); $('modalSettings').classList.remove('hidden'); });
    on('btnMainShop', 'click', function () { playSfx('ui'); renderShopGrid(); $('modalShop').classList.remove('hidden'); });
    on('btnMainRank', 'click', function () { playSfx('ui'); openRankModal(state.rankMode); });

    // Mode Screen
    on('btnModeHome', 'click', function () { playSfx('ui'); showScreen('main'); });
    on('btnModeUserPill', 'click', function () { playSfx('ui'); openLoginModal(isLoggedIn(), true); });
    on('modeCardsWrap', 'click', function (e) {
      var btn = e.target.closest('button[data-mode]');
      if (!btn) return;
      var rawMode = btn.getAttribute('data-mode');
      startMode(rawMode === 'daily' ? 'daily' : Number(rawMode));
    });

    // Gameplay Screen
    on('btnPlayExit', 'click', function () {
      state.playing = false;
      if (state.rafId) {
        cancelAnimationFrame(state.rafId);
        state.rafId = null;
      }
      playSfx('ui');
      showScreen('mode');
    });
    bindPad('btnPadRed', 'red');
    bindPad('btnPadBlue', 'blue');

    // Settings Modal
    on('btnSettingsClose', 'click', function () { $('modalSettings').classList.add('hidden'); });
    on('toggleBgm', 'click', function () {
      state.musicOn = !state.musicOn;
      safeStorage.set('split100_bgm', state.musicOn ? '1' : '0');
      try {
        unlockAudio();
        if (state.musicOn) startBgm(); else stopBgm();
      } catch (e) {}
      updateSettingsUI();
      playSfx('ui');
    });
    on('toggleSfx', 'click', function () {
      state.soundOn = !state.soundOn;
      safeStorage.set('split100_sfx', state.soundOn ? '1' : '0');
      updateSettingsUI();
      if (state.soundOn) playSfx('ui');
    });
    on('btnSoundTest', 'click', function () {
      var prev = state.soundOn;
      state.soundOn = true;
      playSfx('red');
      setTimeout(function () {
        playSfx('blue');
        state.soundOn = prev;
      }, 145);
      var st = $('txtSoundTestStatus');
      st.textContent = t('soundTestOk');
      st.classList.remove('hidden');
    });
    on('btnLangKo', 'click', function () { state.lang = 'ko'; safeStorage.set('split100_lang', 'ko'); applyLanguage(); playSfx('ui'); });
    on('btnLangEn', 'click', function () { state.lang = 'en'; safeStorage.set('split100_lang', 'en'); applyLanguage(); playSfx('ui'); });
    on('btnOpenAbout', 'click', function () { playSfx('ui'); $('modalAbout').classList.remove('hidden'); });
    on('btnAboutClose', 'click', function () { $('modalAbout').classList.add('hidden'); });
    on('btnOpenPrivacy', 'click', function () { playSfx('ui'); $('modalSettings').classList.add('hidden'); $('modalPrivacy').classList.remove('hidden'); });
    // [v1] 소셜 로그인 비활성화 (설정 화면) — 구현 시 아래 두 줄과 index.html의 버튼 주석을 함께 해제하세요.
    // on('btnSetFacebook', 'click', function () { triggerSocialProvider('facebook'); });
    // on('btnSetApple', 'click', function () { triggerSocialProvider('apple'); });
    on('btnSetNickname', 'click', function () { triggerSocialProvider('local'); });
    on('btnSetEditProfile', 'click', function () { playSfx('ui'); $('modalSettings').classList.add('hidden'); openLoginModal(true, true); });
    on('btnSetLogout', 'click', function () {
      playSfx('ui');
      state.profile = null;
      state.guestChosen = true;
      safeStorage.remove('split100_profile_v2');
      safeStorage.set('split100_guest_chosen', '1');
      updatePlayerPills();
      updateSettingsUI();
      showToast(t('toastLoggedOut'));
    });

    // Shop Modal
    on('btnShopClose', 'click', function () { $('modalShop').classList.add('hidden'); });
    on('shopGrid', 'click', function (e) {
      var btn = e.target.closest('button[data-theme]');
      if (!btn) return;
      state.theme = getTheme(btn.getAttribute('data-theme')).id;
      safeStorage.set('split100_theme', state.theme);
      applyThemeToHero();
      renderShopGrid();
      playSfx('red', state.theme);
    });

    // Rank Modal
    on('btnRankClose', 'click', function () {
      $('modalRank').classList.add('hidden');
      if (state.rankFromResult) {
        state.rankFromResult = false;
        $('modalResult').classList.add('hidden');
        showScreen('main');
      }
    });
    on('btnToggleRankTable', 'click', function () { playSfx('ui'); state.showRankTable = !state.showRankTable; renderRankContent(); });
    on('btnRankModeDaily', 'click', function () {
      playSfx('ui');
      state.rankMode = 'daily';
      renderRankContent();
      if (state.db) fetchRemoteScores('daily');
    });
    on('btnRankMode30', 'click', function () { playSfx('ui'); state.rankMode = 30; renderRankContent(); });
    on('btnRankMode50', 'click', function () { playSfx('ui'); state.rankMode = 50; renderRankContent(); });
    on('btnRankMode100', 'click', function () { playSfx('ui'); state.rankMode = 100; renderRankContent(); });
    on('btnRankGlobal', 'click', function () { playSfx('ui'); state.rankTab = 'global'; renderRankContent(); });
    on('btnRankFriends', 'click', function () { playSfx('ui'); state.rankTab = 'friends'; renderRankContent(); });
    on('btnRankGuestBanner', 'click', function () { playSfx('ui'); $('modalRank').classList.add('hidden'); openLoginModal(false, true); });
    on('btnAddFriend', 'click', function () {
      var inp = $('inputFriendId');
      var val = safeStr(inp ? inp.value : '').trim().replace(/\s+/g, '').slice(0, 10);
      if (!val) return;
      if (!state.friends.some(function (f) { return f.toLowerCase() === val.toLowerCase(); })) {
        state.friends.push(val);
        safeStorage.setJSON('split100_friends', state.friends);
      }
      if (inp) inp.value = '';
      playSfx('ui');
      renderRankContent();
    });
    on('friendChipsWrap', 'click', function (e) {
      var btn = e.target.closest('button[data-rm-friend]');
      if (!btn) return;
      var target = btn.getAttribute('data-rm-friend');
      state.friends = state.friends.filter(function (f) { return f !== target; });
      safeStorage.setJSON('split100_friends', state.friends);
      renderRankContent();
    });

    // Ad, Result & Share Modals
    on('btnAdClose', 'click', closeInterstitialAd);
    on('btnAdCta', 'click', function () { showToast(t('adCtaToast')); });
    on('btnResLoginSubmit', 'click', function () { playSfx('ui'); openLoginModal(false, true); });
    on('btnResShare', 'click', handleShareClick);
    on('btnResRetry', 'click', function () { playSfx('ui'); $('modalResult').classList.add('hidden'); showScreen('mode'); });
    on('btnResRank', 'click', function () { playSfx('ui'); $('modalResult').classList.add('hidden'); openRankModal(state.mode, true); });
    on('btnFailRetry', 'click', function () { playSfx('ui'); $('modalResult').classList.add('hidden'); showScreen('mode'); });
    on('btnFailHome', 'click', function () { playSfx('ui'); $('modalResult').classList.add('hidden'); showScreen('main'); });
    on('btnShareClose', 'click', function () { $('modalSharePreview').classList.add('hidden'); });
    on('btnShareCopy', 'click', function () {
      if (!state.sharePngUrl) return;
      fetch(state.sharePngUrl)
        .then(function (r) { return r.blob(); })
        .then(function (blob) {
          if (navigator.clipboard && window.ClipboardItem) {
            return navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(function () {
              showToast(t('toastCopied'));
            });
          }
          showToast(t('toastCopyFail'));
        })
        .catch(function () { showToast(t('toastCopyFail')); });
    });
    on('btnShareDownload', 'click', function () {
      if (!state.sharePngUrl) return;
      var a = document.createElement('a');
      a.href = state.sharePngUrl;
      a.download = 'split100-result.png';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast(t('toastSaved'));
    });

    // Desktop Keyboard Shortcuts
    document.addEventListener('keydown', function (e) {
      if (state.adActive) return;
      var tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (state.screen === 'play' && state.playing) {
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
          e.preventDefault();
          handleTap('red');
        } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
          e.preventDefault();
          handleTap('blue');
        }
      } else if (state.screen === 'mode') {
        var anyOpen = ['modalPrivacy', 'modalLogin', 'modalSettings', 'modalShop', 'modalRank', 'modalResult']
          .some(function (mid) {
            var m = $(mid);
            return m && !m.classList.contains('hidden');
          });
        if (!anyOpen) {
          if (e.key === '1') startMode(30);
          else if (e.key === '2') startMode(50);
          else if (e.key === '3') startMode(100);
        }
      }
    });
  }

  // -------------------- INIT --------------------
  function init() {
    try {
      applyLanguage();
      wireEvents();
      initFirebaseIfConfigured();
      preloadSfxFiles();
      runStartupFlow();
    } catch (err) {
      console.error('SPLIT 100 init error:', err);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
