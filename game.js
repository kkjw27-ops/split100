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
    apiKey: '',
    authDomain: '',
    projectId: '',
    storageBucket: '',
    messagingSenderId: '',
    appId: ''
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
    admobIosInterstitialId: ''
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
      modeHint: '카드를 탭하거나 키보드 1 · 2 · 3으로 바로 시작',
      exit: '나가기',
      rem: '남은 블록',
      time: '시간',
      privTitle: '개인정보 수집 및 이용 동의',
      privDesc: 'SPLIT 100은 글로벌 리더보드 기록 저장, 게임 설정 유지 및 맞춤형 광고 제공을 위해 기기 식별 정보와 게임 기록을 처리할 수 있습니다.',
      privMore: '자세히 보기',
      privMoreHtml: '• 필수 항목: 로컬 설정(언어, 테마, 사운드), 게임 기록<br/>• 선택 항목: 소셜 로그인 시 닉네임·국가 코드, 광고 최적화 식별자<br/>• 동의 설정은 [설정 &gt; 개인정보 설정]에서 언제든 변경할 수 있습니다.',
      privAgree: '동의하고 시작하기',
      privEssential: '필수 항목만 동의',
      loginTitle: '로그인 방식 선택',
      close: '닫기',
      loginSub: '랭킹에 기록을 등록하려면 Apple 또는 Facebook으로 로그인하세요.',
      btnApple: 'Apple로 로그인',
      btnFb: 'Facebook으로 로그인',
      btnGuest: '게스트로 계속하기 (랭킹 등록 불가)',
      providerApple: 'Apple 계정',
      providerFb: 'Facebook 계정',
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
      dailyLockedToast: '오늘의 데일리 챌린지 기회(3회)를 모두 사용했습니다. 내일 다시 도전해 주세요!',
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
      modeHint: 'Tap a card or press 1 · 2 · 3 to start',
      exit: 'Exit',
      rem: 'LEFT',
      time: 'TIME',
      privTitle: 'Privacy & Data Consent',
      privDesc: 'SPLIT 100 may process device identifiers and game records to save leaderboard scores, preserve preferences, and serve ads.',
      privMore: 'Learn more',
      privMoreHtml: '• Essential: local preferences (language, theme, sound) and game records<br/>• Optional: nickname &amp; country on social sign-in, ad personalization identifier<br/>• You can update consent anytime under [Settings &gt; Privacy].',
      privAgree: 'Agree & Start',
      privEssential: 'Essential Only',
      loginTitle: 'Choose Sign-in',
      close: 'Close',
      loginSub: 'Sign in with Apple or Facebook to submit scores to the global leaderboard.',
      btnApple: 'Sign in with Apple',
      btnFb: 'Sign in with Facebook',
      btnGuest: 'Continue as Guest (No Ranking)',
      providerApple: 'Apple Account',
      providerFb: 'Facebook Account',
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
      dailyLockedToast: 'All 3 Daily Challenge attempts used today. Come back tomorrow!',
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
    { id: 'classic', cls: 'theme-classic', ko: '클래식 네모', en: 'Classic Square', price: 0 },
    { id: 'brick', cls: 'theme-brick', ko: '둥근 벽돌', en: 'Rounded Brick', price: 0 },
    { id: 'leaf', cls: 'theme-leaf', ko: '가을 낙엽', en: 'Autumn Leaf', price: 0 },
    { id: 'crystal', cls: 'theme-crystal', ko: '네온 크리스탈', en: 'Neon Crystal', price: 0 },
    { id: 'wood', cls: 'theme-wood', ko: '우드 타일', en: 'Wood Tile', price: 0 },
    { id: 'bubble', cls: 'theme-bubble', ko: '버블 젤리', en: 'Bubble Jelly', price: 0 }
  ];
  function getTheme(id) {
    return THEMES.find(function (x) { return x.id === id; }) || THEMES[0];
  }

  // -------------------- 7-TIER ANIMAL SPEED RANK SYSTEM --------------------
  // Proportional Math.floor thresholds derived from 100-block base cuts
  const ANIMALS = [
    { id: 'cheetah', ko: '치타', en: 'Cheetah', tierKo: '챌린저', tierEn: 'Challenger', color: '#fbbf24', cuts: { 30: 3, 50: 6, 100: 13 } },
    { id: 'panther', ko: '흑표범', en: 'Black Panther', tierKo: '루비', tierEn: 'Ruby', color: '#f43f5e', cuts: { 30: 5, 50: 8, 100: 17 } },
    { id: 'wolf', ko: '늑대', en: 'Wolf', tierKo: '다이아', tierEn: 'Diamond', color: '#38bdf8', cuts: { 30: 6, 50: 11, 100: 22 } },
    { id: 'fox', ko: '여우', en: 'Fox', tierKo: '플래티넘', tierEn: 'Platinum', color: '#fb923c', cuts: { 30: 9, 50: 15, 100: 30 } },
    { id: 'rabbit', ko: '토끼', en: 'Rabbit', tierKo: '골드', tierEn: 'Gold', color: '#a78bfa', cuts: { 30: 12, 50: 20, 100: 40 } },
    { id: 'turtle', ko: '거북이', en: 'Turtle', tierKo: '실버', tierEn: 'Silver', color: '#34d399', cuts: { 30: 18, 50: 30, 100: 60 } },
    { id: 'sloth', ko: '나무늘보', en: 'Sloth', tierKo: '브론즈', tierEn: 'Bronze', color: '#94a3b8', cuts: { 30: 999, 50: 999, 100: 999 } }
  ];

  function getAnimalRank(mode, sec) {
    var cutMode = (mode === 'daily') ? 100 : Number(mode);
    for (var i = 0; i < ANIMALS.length; i++) {
      if (sec <= ANIMALS[i].cuts[cutMode]) return ANIMALS[i];
    }
    return ANIMALS[ANIMALS.length - 1];
  }

  function animalSvg(id, size) {
    size = size || 34;
    var inner = '';
    if (id === 'cheetah') {
      inner = '<circle cx="24" cy="26" r="14" fill="#f59e0b"/><polygon points="12,16 16,10 20,16" fill="#f59e0b"/><polygon points="28,16 32,10 36,16" fill="#f59e0b"/><circle cx="19" cy="24" r="2.2" fill="#111"/><circle cx="29" cy="24" r="2.2" fill="#111"/><polygon points="24,27 21.5,30 26.5,30" fill="#111"/>';
    } else if (id === 'panther') {
      inner = '<circle cx="24" cy="26" r="14" fill="#1e293b"/><polygon points="12,16 15,9 20,15" fill="#1e293b"/><polygon points="28,15 33,9 36,16" fill="#1e293b"/><polygon points="17,23 22,25 18,26" fill="#f43f5e"/><polygon points="31,23 26,25 30,26" fill="#f43f5e"/><polygon points="24,28 22,30.5 26,30.5" fill="#cbd5e1"/>';
    } else if (id === 'wolf') {
      inner = '<circle cx="24" cy="26" r="13.5" fill="#64748b"/><polygon points="11,18 14,8 21,15" fill="#64748b"/><polygon points="27,15 34,8 37,18" fill="#64748b"/><circle cx="19" cy="24" r="2" fill="#38bdf8"/><circle cx="29" cy="24" r="2" fill="#38bdf8"/><polygon points="24,28 21.5,31 26.5,31" fill="#0f172a"/>';
    } else if (id === 'fox') {
      inner = '<polygon points="24,39 10,20 38,20" fill="#f97316"/><polygon points="11,21 13,9 21,18" fill="#ea580c"/><polygon points="37,21 35,9 27,18" fill="#ea580c"/><circle cx="19" cy="24" r="2" fill="#111"/><circle cx="29" cy="24" r="2" fill="#111"/><circle cx="24" cy="33" r="2.2" fill="#111"/>';
    } else if (id === 'rabbit') {
      inner = '<ellipse cx="18" cy="13" rx="3.5" ry="9" fill="#e2e8f0"/><ellipse cx="30" cy="13" rx="3.5" ry="9" fill="#e2e8f0"/><circle cx="24" cy="28" r="12" fill="#f8fafc"/><circle cx="20" cy="26" r="2" fill="#111"/><circle cx="28" cy="26" r="2" fill="#111"/><circle cx="24" cy="30" r="1.8" fill="#fb7185"/>';
    } else if (id === 'turtle') {
      inner = '<ellipse cx="24" cy="28" rx="14" ry="11" fill="#10b981"/><circle cx="24" cy="16" r="6" fill="#34d399"/><circle cx="22" cy="15" r="1.4" fill="#111"/><circle cx="26" cy="15" r="1.4" fill="#111"/>';
    } else {
      inner = '<circle cx="24" cy="26" r="14" fill="#94a3b8"/><ellipse cx="18" cy="25" rx="4.5" ry="3.5" fill="#475569"/><ellipse cx="30" cy="25" rx="4.5" ry="3.5" fill="#475569"/><circle cx="18.5" cy="25" r="1.6" fill="#111"/><circle cx="29.5" cy="25" r="1.6" fill="#111"/><ellipse cx="24" cy="30" rx="2.5" ry="1.8" fill="#1e293b"/>';
    }
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 48 48">' + inner + '</svg>';
  }

  // -------------------- APP STATE --------------------
  const DEMO_RECORDS = {
    daily: [
      { name: 'Jongwon', country: 'KR', time: 14.28, mode: 'daily' },
      { name: 'SpeedyHU', country: 'HU', time: 15.04, mode: 'daily' }
    ],
    30: [
      { name: 'SpeedyHU', country: 'HU', time: 3.14, mode: 30 },
      { name: 'Jongwon', country: 'KR', time: 3.66, mode: 30 },
      { name: 'FlashUS', country: 'US', time: 4.12, mode: 30 }
    ],
    50: [
      { name: 'Jongwon', country: 'KR', time: 6.23, mode: 50 },
      { name: 'TokyoTap', country: 'JP', time: 7.08, mode: 50 }
    ],
    100: [
      { name: 'Jongwon', country: 'KR', time: 13.35, mode: 100 },
      { name: 'BerlinPro', country: 'DE', time: 15.12, mode: 100 }
    ]
  };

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
    showRankTable: false,
    pendingProvider: 'apple',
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

      if (th === 'classic') {
        // Crisp mechanical keycap tap
        playNoise(0.012, 2600 * h, 2.2, 0.11);
        playTone('triangle', (isRed ? 320 : 390) * h, (isRed ? 190 : 235) * h, 0.062, 0.19);
        playTone('sine', (isRed ? 128 : 148) * h, 72, 0.052, 0.14);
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
    if (Array.isArray(src) && src.length > 0) {
      combined = src;
    } else {
      var lKey = getLocalScoreKey(mode);
      var loc = Array.isArray(state.localScores[lKey]) ? state.localScores[lKey] : [];
      combined = loc.concat(DEMO_RECORDS[mode] || []);
    }
    var bestByUser = {};
    combined.forEach(function (r) {
      var nr = normalizeRecord(r, mode);
      if (!nr) return;
      var key = nr.name.toLowerCase();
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
      dateKey: mode === 'daily' ? getTodayDateKey() : undefined,
      updatedAt: Date.now()
    };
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
      $('setProfileProvider').textContent = state.profile.provider === 'facebook' ? t('providerFb') : t('providerApple');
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
    setText('txtModeHint', t('modeHint'));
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
      setText('profileProviderBadge', state.pendingProvider === 'facebook' ? t('providerFb') : t('providerApple'));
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
            '<div class="w-9 h-9 rounded-full bg-slate-950 flex items-center justify-center shrink-0" style="border:2px solid ' + dAni.color + '">' + animalSvg(dAni.id, 24) + '</div>' +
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
              '<div class="w-10 h-10 rounded-full bg-slate-900 flex items-center justify-center shrink-0" style="border:2px solid ' + ani.color + '">' + animalSvg(ani.id, 26) + '</div>' +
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
            '<div class="game-block is-red ' + th.cls + ' w-11 h-8"></div>' +
            '<div class="game-block is-blue ' + th.cls + ' w-11 h-8"></div>' +
          '</div>' +
          '<div class="text-xs font-extrabold text-white">' + (state.lang === 'ko' ? th.ko : th.en) + '</div>' +
          '<span class="px-2.5 py-1 rounded-full text-[10px] font-black ' + (active ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300') + '">' + (active ? t('equipped') : t('useFree')) + '</span>' +
        '</button>'
      );
    }).join('');
  }

  // -------------------- RANK MODAL (GLOBAL & FRIENDS ONLY) --------------------
  function openRankModal(mode) {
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
              '<div class="w-9 h-9 rounded-full bg-slate-950 flex items-center justify-center" style="border:2px solid ' + a.color + '">' + animalSvg(a.id, 24) + '</div>' +
              '<div>' +
                '<div class="text-xs font-extrabold text-white">' + (state.lang === 'ko' ? a.ko : a.en) + '</div>' +
                '<div class="text-[10px] font-bold" style="color:' + a.color + '">' + (state.lang === 'ko' ? a.tierKo : a.tierEn) + '</div>' +
              '</div>' +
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
            '<div class="w-7 h-7 rounded-full bg-slate-950 flex items-center justify-center" style="border:1.5px solid ' + ani.color + '">' + animalSvg(ani.id, 18) + '</div>' +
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
    $('modalLogin').classList.remove('hidden');
    $('btnLoginClose').classList.toggle('hidden', !allowClose);
    $('countryDropdownPanel').classList.add('hidden');
    $('txtNickError').classList.add('hidden');
    if (editProfile && isLoggedIn()) {
      state.pendingProvider = state.profile.provider || 'apple';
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
      $('profileProviderBadge').textContent = state.pendingProvider === 'facebook' ? t('providerFb') : t('providerApple');
      renderSelectedCountryBtn();
      renderCountryList('');
    }
  }

  function triggerSocialProvider(provider) {
    playSfx('ui');
    state.pendingProvider = provider;
    if (ENABLE_REAL_OAUTH && window.firebase && window.firebase.auth) {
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

  // -------------------- INTERSTITIAL AD (CAPACITOR ADMOB HOOK + 3s FALLBACK) --------------------
  function showInterstitialAd(onDone) {
    if (!AD_CONFIG.enabled) {
      onDone();
      return;
    }

    // Native Capacitor AdMob plugin bridge hook (activates automatically when packaged with live AdMob ID)
    if (
      AD_CONFIG.admobIosInterstitialId &&
      window.Capacitor &&
      window.Capacitor.Plugins &&
      window.Capacitor.Plugins.AdMob
    ) {
      try {
        var AdMob = window.Capacitor.Plugins.AdMob;
        if (typeof AdMob.showInterstitial === 'function') {
          state.adActive = true;
          stopBgm();
          var doneNative = function () {
            state.adActive = false;
            if (state.musicOn) startBgm();
            onDone();
          };
          AdMob.showInterstitial({ adId: AD_CONFIG.admobIosInterstitialId })
            .then(doneNative)
            .catch(doneNative);
          return;
        }
      } catch (e) {}
    }

    // Web / Test 3-second interstitial modal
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
    $('resAnimalRing').style.borderColor = ani.color;
    $('resAnimalRing').innerHTML = animalSvg(ani.id, 54);
    $('resAnimalTitle').textContent = (state.lang === 'ko' ? ani.ko + ' · ' + ani.tierKo : ani.en + ' · ' + ani.tierEn);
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

    // Animal Ring
    ctx.beginPath();
    ctx.arc(cx, 340, 92, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = ani.color;
    ctx.stroke();

    // Crisp Animal Vector Emblem inside Ring
    ctx.save();
    ctx.translate(cx, 340);
    ctx.fillStyle = ani.color;
    ctx.beginPath();
    ctx.arc(0, 4, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath(); ctx.moveTo(-30, -14); ctx.lineTo(-22, -40); ctx.lineTo(-6, -24); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(30, -14); ctx.lineTo(22, -40); ctx.lineTo(6, -24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0b0e17';
    ctx.beginPath(); ctx.arc(-13, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(13, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-6, 12); ctx.lineTo(6, 12); ctx.lineTo(0, 20); ctx.closePath(); ctx.fill();
    ctx.restore();

    var aniLabel = state.lang === 'ko' ? (ani.ko + ' · ' + ani.tierKo) : (ani.en + ' · ' + ani.tierEn);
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
    function finishPrivacy() {
      try { unlockAudio(); } catch (e) {}
      state.privacyDone = true;
      safeStorage.set('split100_privacy', '1');
      $('modalPrivacy').classList.add('hidden');
      if (state.musicOn) startBgm();
      if (!isLoggedIn() && !state.guestChosen) openLoginModal(false, false);
    }
    on('btnPrivAgree', 'click', finishPrivacy);
    on('btnPrivEssential', 'click', finishPrivacy);

    // Login / Profile Modal (Never closes on backdrop click)
    on('btnLoginClose', 'click', function () { $('modalLogin').classList.add('hidden'); });
    on('btnLoginApple', 'click', function () { triggerSocialProvider('apple'); });
    on('btnLoginFacebook', 'click', function () { triggerSocialProvider('facebook'); });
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
      var uid = (state.profile && state.profile.uid)
        ? state.profile.uid
        : (state.pendingProvider.slice(0, 2) + '_' + Math.random().toString(36).slice(2, 10));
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
    on('btnSetFacebook', 'click', function () { triggerSocialProvider('facebook'); });
    on('btnSetApple', 'click', function () { triggerSocialProvider('apple'); });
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
    on('btnRankClose', 'click', function () { $('modalRank').classList.add('hidden'); });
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
    on('btnResRank', 'click', function () { playSfx('ui'); $('modalResult').classList.add('hidden'); openRankModal(state.mode); });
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
      runStartupFlow();
    } catch (err) {
      console.error('SPLIT 100 init error:', err);
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
