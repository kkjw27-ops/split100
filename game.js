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

  // Trendy 3D AAA animal rank emblem badges (256x256 transparent RGBA WebP data URIs)
  const ANIMAL_PORTRAITS = {
    cheetah: 'data:image/webp;base64,UklGRnZjAABXRUJQVlA4WAoAAAAQAAAA/wAA/wAAQUxQSJAWAAABDAZtG0lK+MPezrN7ByAiJoAf9QQvIgHWmjcMdSCQShMtsBJQNKGyKFIAzhQCnze5Cmqx/b3TG8Yb2T3rLbs7DhzPNnviFJwydj5xs+duK4904ubgJ61h27ZMTnM/7/vOzG48ASINJLi7E9zd3aqUQHG3QF1xqrjUvcXd3d29pBCSFJKQZHfe53nuHzszO9mZ/eZfj4iYAFvYth2SJD3v931R2XZ3Fsa2bdu2bfvMM2vbNs5t2zZPve0OZH7VEXEcEROA//c5hA5PAOnoInbfDbGDk1j54P1KlM4t4VzybKSOLciKC8zmLy+hQ5OEW6nKGxE7MylhPyqp3AuxE5MQh7/vRpq/NyJI56E0SQkXMJNk5vmIA0B9C0uSEtatqvdx7V0LMc3o1WLRAEuyUniQyprK+2WROXMW9KtV75khcgp8mcq6yq/Ac4Jt37cU9SecT/5mRyLDfNSHbvXMp48yywh2/+NHcHp06BJ+vCVS81RwAZUNKi/CE0rYZiYvUPQpY/se9h6OKM1y9q2qN0Kt7oWNSyIO7+X8rbA+hex5N56NEBoFqSPji1Q2xk81MWskEadT/QlErw4uYVX5K8CaAFLLuXu9sp+6/kq8SjQOwCXUKn9M9CtnV5pn/msYXhOw/tIIdT68Lvcnr38zUWHscCBWE9H9Z2Y3boP3K7HYZ3RmPj5NVCX85SmJUjL2Xm39cP/fzlhJoe+8k6hKmPAwM50zRqB+heEOKpn5i92IkqDyJs9HKuG8m9qY8u045eDZ9T8qVJGwypvMpPIWGD07cCYzybz+H0dgQMT6XuUBiJJpx4Xmjbj37CwrOWetX712HwxAwAafMJPMPAnRtwwbuJOk8ou9QgASzmbV5qyAAAARv6I2knk1IgAELDXTqzwFCQiy4+dUknRbB9a3hPJbNJJUzuiCQHAvVflUOQqAIONm0eu5z1teAgCJ6WGq8nYECNKHzCRpfKMk6ltEXMncx/wZAQTj5tGZeQlijWU/80Y4c/EaERcy0zlnCQgEj7r1yX45Er07YT9qn8y/ICLhQCrJzH0QgYg7qWxQ+TtEIGIPZpLKPZGQ8AfmPsp9iphg/Dx6jZ8gIeJaZpLGD7pEIg6nsmHlTogio2bQSGb+ssaPazhnjUHoXwi4k1rjECkBXf9xI6m8S0II42eaNWb+ZncIUn65htnbCSjhoBqZf0FED084kZmk8o9IEso3U0lmTkWK+AOV/cz8MWLCNGaSyr/EIBHXUmtMlVTEAtZQJ0nj+UgBY96m0d1WCGXsxsz+uuZ1UZaNaKTxleESEn5JI0m3tRGKGCS9RiPJzGlIEZtkdyq/i9Lwd91GovLJWMZvqXSftzpiwneYSdL4bgVSyCKuYe7jmSegEjY0J914AH5F5Rgzz8YxNNI5fxkp42hm75P5O0QU8oRDqH3oyiOAS5lJOuf9IDub6T5/6hfuJDOnBexDdfZVHoZUzCJWNXofuvFQ/JfGAWp8CVv2mLOvM6+MUMwCJs+rQ+fCP7Oua9PcvAbpJ86gsc7cicVtwux6dNLrDFRnvTlLFjSJGD+zAbpyQJuzgbmTEGXwkNpExs5opHXbjpTVphLD6A9p7eCziW1lUYuVkyHtAiEMfcPbgc8c20YEk1egDOOoBxDbR4oPUFtP+UZ3DGiXEfcdimU4J/AIxHYhSTZZqN5qrr4rStIuEr7CY/GM4HybvZSExjQ7RMYiZRzF3GqZp6AsTRFpgSATZ/oFRM6N5I1IDRmmvBgAC40EkTKuoraW8nJUgqDfCgEhykCLuJG8OesR9vAwpEbmn2yRJQCGjwBco8Uw8h23VjI+VolR+iUHRg4DIAMr4nD28PGsJ9lrsyZKqGfFh09nIkeAfW/5+JNP3bYCfARASriUuZUyz0NZ0F+HJXd+fsb0uw4HZCCFMPZT6+WLsl5gVt6CVM8Hn/nGVGEZQSbcy5ofH19BCP1Aeti1ldQfkTFiCBh66geseeeYIGlqkPBHauYrs17KzMypSDVhb1tzJZGCO1hVd83kc3sDSfrBo2wtPsoIkoD9XiOzumsv/4GQ1jBif2ZmvjbrZcx0nbcCvMp86y/cluLYkVXWdCX/sRIQGzI2/ty8ddw+3VzNIrDMn8nsrFnlTvCkuXuoymTCp2bMfF3WS5lJ5SPJVUGw7z1uCYbbPNciTTnntDJCbADH0dTWUX4VQcMYUDpxNtVYV/0u2LikJE48BJUUuJFKZr4668V9mPkdiiqCfZYwfmOFqns9Usln9wBikhoLK2S2rLO6bLCakATY4ylS2ahXV8HGI6j0baguOI6ZfV6e9UwNVz2SqEI2SAjOYGbDnsmbtgQQViF0fUhrFeMbJagkDyDucjepzoYzpxFjiRg9r1SrYL8e9RrPZT1eg8bfLDOXSrnGg9TGSDMuuHHf4SAXEHA7tVUy/4QIKIDxUx9xmrGfyvuxJqopybhj56okQHJf+BMaazyWdUst6voPMuFSljH9Bb0/pC4k33nJQYCLgNuYW+f3iMihOOntM0lV9ts5d4ga4BWlysjfnEuUAMkmePf6zFo3Z11MrcHMU9AdRMagRhG70thMU5KPfLULKGNzNbas9U5BGRh13PMk1dhM486IdZwLzsSB1LXs9e/sXycSunA0M2sqL8xxTqLVcs3boysEjYaaJJzL3BTSs5OvHSEIR1BbJ/MoQenYd0lTZ3MzpyHVMR7YCSF0L/63ma9vKK+QhAqm9KjXMh6PZxi7Gb0GjdOXDZUgjeLbItVF/IPaJJKq5KM7YxNa6xjXx25Pk9nY9Mw/IdapLZf2+3jub0cNVJJCOX7pfRprOm03LEOsnFOPykeHlksmVcyxCuPmK7E64Hla80hT8trz6a3jvOEWMjsXofEFgTQgkErlsjlXTx4SAJKlSuU+KuvNXYVy4nVaHWZehe6wklh1LKrY4T3boCrB0OmLhjRny6txkTo/Hd0QEGSpG08ePrQsQDLvxuXMrGt8o8jBuItaj5mnYK6bAHH6KgQYR+xVF7BsL33RkKqtpcpF7Kwui9APbL8vuksCSOZzcQoz6yvvw0gNfsHcgKvtxhyTAOYuqMBoGLE+nYP+Gv1BXCGkAIAkn8Mert5A5m+IrKMbovns3ZmoAiwArNEWRWCdfpUqENSyAXt/7s6Gjs9yptAbofG1caEkgiAAMLQEQaPOoX1g9yqppraISCjFsW9S2ahxazxHLPYZvRFm3ldJUQJqhsndCI0Yu6/lIO/850zVqAJEial8L5WNOj9bHOUgPEJtiJnXoRzKU2MQAMM2H4bYgFj8N/rgZvxFgcA4/USsgcjws1Io41pmNqx8GCI5cAFzY8z8Nrrw5LVIgGDykeOQ6mF8ijq4KT+CU7r24CaS8K8H0Y2fMLPxzAsQWY49aP3wzCMRfs/TkYCI/S5aPpbrBQ8yD26ZdxE0FN4NIOECXh5wIrP3w7gLPEsYO4feGF3tUPzaeDxKCGnUtTdPKZXqGLtmH9xY3QGrkEBmO1cECdNoF+IIqrNx5+zRUBYBd1D7QXfb+lT28kiUpKt07IzbJpekFsa9roOZ+t0YDYPj90Ys4yj28NjtzZz9VN6EQHrCCcz9ofF//6QqD0G5NHSrt/93OlKd0MEc3HiwokFwzCMTqYL9qMY/zqCxv5nHSEoRARCwXI97f+gk6aZ7oWvkqg/NPz7VkQS8Shu8jM8DSeqEMOm3+2AYdus1J0lnf917V0AAINIsQAAE3EvtF91JuvfuiiWWvnXOFl2xjyRg2AkfuQ9e7u99owuItRK+dcu63dhloTtJd/Zb+RACAEGTBRMCApAwlbl/tY0LtsWyt7y53JAAIALdR7/FQf+VL0cg1pDD/70GdllIY5MzT0ACAkrLQZoRsdffS4gQjJ9r3iQa5+466q5blxgaJAKlI14n1Qc3V/KZgwQSIaXSzncvtfdCGpvstmAiAiIqtxyO2IyAZXjXaCRE3MBqs2hc8OV/XztmaCkAh7xAqnHQNyUf3wOIqTxsh+d+0UNjs6u8BhEJEx7ksgjNEFTe4gsrIoUw6SNqs2hcMOPXY0cCez5GqrEQmpJ3bw8MHbPtfNLZ7My3Fg8hYYP3+G4XpBkIuNn4yTaIEWt8TG0WXXnb4sO2uYdUY2E0I2/dMgy/gNnZbOV/VkSM2Hce7V4ENDXhu+yhfhOhjNU+ojaL7r3TjiHNWCjVyW9dRGfTM99bCSXBqWQPf4rUnIhdaeY8H+jCKu9Sm9X3v6osnMpFqnxjGVQQLqO5cr9mBUzqobvy36MwBEu/Rmues6Ba84wvTUQXxtzK7M7eZRGaAwkv0sjMF1fGMCz5hlvT6AWl+eYvjUc3Vn6ZmTS+GARNTriSmWTmzN0wAtcwN69oZ16Eodh5JjPJzCuRmncwlSSVfhrwh07iMuBko5Kk8uDmCSbOp5OkOf9QuayTOKX0W7qRpHP+RIRmIeA+ah+68t4/0zoF46X3UZ19lfdD0PSE05hrkEoqO0ll7czTkZpn7LravRaNA9K9J7mxrq/ZExsf0teodQaoa09qUPktE4nBg8wDq3hnPk5kGDv0ekfjXt0Jy8C4z7WTUb8HIzX4CjsbHkzkSMP/S+tcjB8Nk3II/IC5c8n8AYJkk0kL3DsV9/mTxLKIuIK5U8m8EpH0IMsvNO9M3HpWkpCHiCuYOxPlDYiYhUGW68neiXjuWVHCQEDEhez1zsN7+VNEDEiJQ2+nW6ehzlu7owyIIIJwTmb2TsIze88NEAkDAYhBsMnTpHYOSj6yPiREDEBh7fFASiifM5/qnYErF5wZkRKw+OpQlmP3T44dApQFq/2bHeNNa0LKQPexH+0Gz5KEN/naNyuQLuCQT9yLn/uMg4EKUPrKK3wniLJIONXIl77eBRmKnzMXv8zT0C0of+0F0qYhkS6YMFcz+fLU4cBXqMXPuRkw5MgXyazzJyHkIeJyZlPynWljv9RLL3rG6XHUca+TapnXImIWBlm56k5T8pOfTe8EHv/edFKNbnk1CQMBEX9kJmnKjlGNpPJviBiQQVbL5iTp2hmok6RbXlPCwEDE5dQ+naXyakQM0CATPjPvNNw+myBhoCDidGqnoTwTEQNWQtfrtM7C/M3uIAMHEdtRO4vMHRAxkCOuoHYSmVcjYUDLhr9L6xyM7440zS4cm5p6p+DZtoAz2xNOYO4UqjwVidmfcCWrnUGVv0PCZiix9AB7OwDv5SNdQVoBQcY8Tc9W7CyTTy+GgNYMGP27TFq2ombZybm/GIWAVg3Amj96jaQXMyf53NnLAAGtG8pAZZtL36IXMec7l2wegUpAy8pYABBgyCXU4qW8fBhqj5MWiXLCUz/cYyIArNjjXrh6Z00GgEl7/ODpEyS2hkjXG+ScRy8+dO3SH6lFqzrrgu51Dr/0ifnkGxWR1kDA2gt7SdJefpletObPeu499u1duDYiWjVhGquWlYVds1V5FhJaVqLcRSXdrIiZkVTejiitgyDj/kNjgTd+OFYCWtnZcKFZcTNbuBHO5h04gOpFzTMPQrC5JxzL7MXMM49DYvNPOIvZi5hnnoGEFpSE71C9eLnyNCS0x4RTSSta5jwWCe0y4eAFzMUqs3ooEtpnwsbvUrN6MXLLyg+3REI7DZb4K0m6Fh91krxxAkG7OrDVBY/MJr3oODn7qSv3Bpy2FQEwdsvz6cXG+ZMpYwGI0MIxCRBn0IuM85MAIEW0aynLHz0Xmey/l7Kg3aoJkhxMLTLK/ZDQfk0NBGPn0IuLc/ZoSC21hw1R1CHiH56LS/Y/IqJvEFrTOOuxuUyoJrAftbgo90SUAu3pagnZgq9+ZlcVNcLIT2lFxTh9KAQEkx+6FW8JghP/9q2tZFVEXMVcVDIvQwkw2+oHv1outQWhA597cK432JRWVNzWruF626+OJmjPgFVLqJUQnqEWE+OLu68tQmx/+3IK2tQLah1UMLWoOGdeuIQIKCDUKiBVxbZDEMd8SisoPx0dhLIbLS32On5SxPnMRUT573J3RNubH33ZslhhoXsBsbweEmpLrSWN/N6PhuOPzMVD+U9E1Fa0FyYjDtgQ65vXyt4fzDeSeiFaWQIIQDnhNmoNLw7KmxFQe05BS0cBQAKSbO9Wo0Aad5VUa7BcbUUxj8qAddyLx9aIAATbeg7tPW8FECDhSOaikXkqEiQE7TWNWkss3zkiSsL1xUP5F5RiKeDIE0y0t9h+h9EolUvP04qG8f0RAEp7P7EN1mIY252w9jBM+pxeNJzVNcasf8DlDzxsTpvLuk68etoB57GQvvTEK8/cfOE2slbDw5fO/v2/nqg6PfdUi4T59G9uuty4URGj5WMctvSKk66gWm+vFgnlMaiUU4hG64cUUlriHTcWSuWz5VIMIuhCESljR+ZC4copiBhME66gFonMyxAxqMqGv00rDsbXhri6BccWrl4UXHVjOF2b8EPmopB5LhKdKzE+SC0GynslSvcgYPJssyJgPnNJCejihL2Yvfs8cxdEDM4JP2LuvszvImGQliR3cHXXKW9HksEK04pf0wY3469XyOhuZ98vzAYzswX74nR5sA+rNnhplQcSdHvgO6Ta4GRKfhdB10cc+zapNviYkq9/A5HuFwyd+hJpOriok89/rRuCPhiB8iGPkq4+WLiSfOjQEhBRDCUC2O1OkuqDgWeSN24PIAoKoxxgq38Yae3PyAW/3QSQi34ZBVj3ynn0duecedFKQIj00BiAZe6htTflXeOBGFBQQwlLzTVvZ27zJqMUUGBLOIfazpTfRQmFVsKwD9zal/lHI4IUG0QcTm1fyq8jouiG8CS1XSmfjgGFN2JTz96ePHMLxP6DiOvZq96GtMrfI6IHhzD2cZLZ24srySfGhlCEIAh73aqkevvwTPL2vSIExVgArPOLWaS3CyfnXr8xAEFRlhiACWd+TG8Pzo/PWxoIUVCkQwTWXGjeDlznrw7EgMItFfyMuR1kfh+VgCIewqjpbq1n/sHwICjmEV+ltp7yUEQUdInhKWqrKR+TiMIesSWrjdiAcW0k+6ZoPesuRPyRvV6PrgNDSa/Xy78gotV9SYdJWOweUmvNe5w0W3Rq5B/ep/cx52MTQmi5eVPRXRCE83qpTtLyjts+SJotGjXy7ilT1Eh6pv64C4JW91WTSzsMIljvQVJJ5W3AXo+Tps0zI+/bGfg7M6nk01OAgFa35ZOrphZ2GAS671/rVzu9Z3mB7PsYF+nDuwNhybl0z1x4XhlJ0OoTKyaHw+HkEu8wTOzxmfXUzDNRAbDfw1Vvjutj+wJSwanMSt67FhDR6oPlk5PD8uRwSXQXBNz7BXv91ZJIFOAdWjOMbwESRUqveC/nnAIkQcv7/BU1S+dal2Fi9btJ2wERIY7/nN4M5//GxoCIrY28YyVIQFvUosnSXDo/gONm8XeIiNiIzqY610OfX3P2SUBC21w4OZwc0AODYJm/cTJCwlGem5Ptq0iCJRb+Y1lIQBtdNr2QfpiAI7ZCiDiY2ZtS5WGIARt+A0hoq4OhegJCQN+Ic5mbUeVlEtBXAtqrzac/ugAQcQmr/avyBgQBIBEdr0T8lbk/mf+WIOiUJVQeYG4s84EuCeicA8a8QG1E+eJoBHTSARPepNZTfjAJEZ11xLIf0WoZZ62GiE47Yb15bn3M509BROedsLOak255ByR04gmHUt2VByKhM084hjnzSJTQqSdMI89CQueecNH5SOjkBRB09iHg/30GVlA4IMBMAABQsgCdASoAAQABPj0YiEMiIaEYvdVQIAPEtjdwt98ADNbwFdnjN+G+2z3LKv/fv69+xf7v7n+jHp39bPSL57/7H+U/KT5x/671I/qr2A/1i/YX/Me2p6l/3c/4H7AfAL9tv3d93n/k/tv7pf7n6gn9H/0//37CH93PYG/dP03/3O+Df+y/8n90fgO/Yj/zewB/6vUA/8HWn9IP5j+Hnfv/Z/x48yfxT5R+6/2D/K/7L+5fE98UYY/Mv37/lf5r1N/j325/R/2393f8p7T/8//I+JvwK/x/UC/Hv6D/nv7t+73uI/Df9ztbdh/z/oC+231v/f/4/8nfSX/4v8R6kfnn+A/4nuA/zP+uf7n7mPmj/Rf8LxRfw3+v/Z/4Af5j/d/+h/g/8p+7/0ufzX/k/z3+2/cj2ffnv+E/7/+S/0/yC/y7+pf8P++/57/7f6n////j7vv/d7nP2p/+H7x/J9+vv/O/OlQ03/ln1VzSRKGwnpIHKyhKU/t2JCUGigDDMwkv5XG+sf9X+iVzhkkrLlRQFWjaj6/xmHAlodObqOBsR57GL+bB0BxUx/aJZqYYWD8dmqqnL3WHOvlLWndsaaK2hH6eNEYGca5/B/N8/ZsaI72hEKm3lbpGBhichrLAFsOrtNeoNku8buSeK5PrQ9ig1zcIaQ8gz7GrLCYunPCe3WzDgD13P2eHyqL2fCs9luBTHZyAx0j0Q/z9DhX48J+79TQnI2RGCdSQHYrE4QQzegwT036TsudgkkrgSvtmf/s0jDnEeWEKKaPd2cJlCR8otUusAjQ6OF0OWswuSRoz3YkabBfQWMZyeKkir4hGBVfD8PbSQ5a8Lt22nLeTYPvnSdk50HCNjcQOUXJd7l6ipCqQxCAxvvWiQ0h/PP+cJkxDRL80iEjg4KoZ/7H286/9euQHiz9t6v0Z2o3VmSI2t0vENwwpsyILfb5ZvymkscIP8fTDLkKD2D0WrCoMVbDLKdRsZQCBbs/cClbD5Hf49TJEgFTJqDRICH39a5glzxU8D8qZ1bN+xpMO6KsMp4uIkZX9LMztyzxcbHn5cfqgfZ4n/x5BZ8t/yPpiC7Qh0vUupV4r+Uk/uUyyITz9ewy+w/TlD/tJh+adRPUDoF9X6j+5U5eOqD3QGa+75LdIDrx+mE/dz1IfnbLH0Oi4HV6J7sTDlnRBxEmb5Ksc3owSJhbZGqdoEinmhuEBTfy0X0ZoNQf11RYOD5ZNCt+pQzCYq8LZhGnNiV2XH9W6zE8j5q9u7XbqGc6d9CjBB+bjk1mrLGRVgZAssUZX5XuOuf4Y38fykgvS00HNXPOaZ22ZhhF4UWkSDU+NG/XJvgEdaOjOemRI0tSXrSKpFkLQIQaWK6MWjUy8+AAxj7vYBM/cWunG/Io4gBXALICzpa8s19pChX6mtpnGynHM6V7xwK+tiWSqtBmhUCPW2ZUCfdWEMsYP1MmwxMSJf3jZGWNrtcpBMaFaa7dGULDRlK1uvULAvDdU6VKkwenLnJJUrFnq8//yCOIRcxKE+0BxnEPan0R8u37C4dFzGWfrweWV7q4v12sMuVACHsOQdfFsGdcePRpwFa3hJXnm5mK1VtjmI6GrLKYQnLFYJZ/vWKT8eXJTOPVoG/DX/rta2HNqtk7E0gv4ajdci+ApvNA+98mPU6RJm+u93GKMsWuLRvwzVyvM6ppiGL5KYKnED1zRVONwmuAC2oAAxVmf+ke8J0AxTaDY78MqBPYc/2yumGdce+JvLoM7WXFqVA7N/uXpsr5sSEpS9X1fEfGMZvpCLV/SvbFus8ue+iP5TZJe/GIharD0QfhQvYAVfrdPQnKhN/5Z+QTIlcfjZgHE2dy7yqT55B2lZkscvQ6UjlIVjw/EI/XuB+SLD/UNo6m/8LOnKiE6lHC9gu1/SloHTwgAAP786NVdV/kzATCCER32YmqzzYagM/54Sv2Y8b0SanV1h/JiOpHNlEZD4EqepNTPCJLj3M3wwXtat7LPRZT9r5ZsT+fDFXxdWWz1rSAeN84fEjY5ul3mWABmIsowFv4w6UvHZp3igq/uhqbc273LCuSuvqh2BdNRxkErAe0YHz/lnVYZ6KK5AMeohOzC7JotfLyHgcblSh8QYB32GKAHyrWtSJWdi8+aaYFXG1tzA7zGGVHYoHE9huZdfbuSIVAtLLlQCthaJiHPukZ2czsxkcejcl1+xB0QzQvilaZ8oDpH/SqizHOMInATm9NOfh10J0tid28LmRMAF5/WjqIsp4V1ccI8EvwpU3eL3YR0ooXgHt/cQfCWKDnlEKYvJiCwHr/YfoUr4jAoTPPDA7Ul50GysPE2azk2MIFJPYG/3QpyTR9ZLZ/wBHkP/a3ohE2yGQiZd7ja2kNtUCiLEUeHKgPCmeyAXY2fUO2DYzPecTcf6pt2kGW2gbovaGBH5dXzyveBSLtGnuB8VuAzfw7VG72WWpfVEXjQoofZ7EYgUTef7Okp9WYsWXoIT95hEKz4hcDTGzOovz+l6hfPbhg2x4JviGZdFp3+xGwFgrod6gRA1AWCrOJ/LQsA81eJxpgea4NxoBc4O/XagnfrPvs6R7nQ/7gqq8h9ULfJ2Q3Cpbsz+PrZU/ZEJBGtc4+2DllnKoalw+xp6HTzQ8K24PffLn+Afg7Nvy3hAjXjs+AhNjHPNamwGqjppDLLYR6X+82vNPi7p6mGy+DEZ8KqsLW7NaiOe3dqSc8TtEmCG+nxkCT75ni8ImrOzMu+wmeovFr+7aAVQoACzqf5INjn7LQDm6vdq77NlX1ldPeoaGJqJf1Uwsa1m88dQ7zLG4/TM6zto3LK54W2hyDZOJep4eYXPK+gwS3KmzVvLzuxrdIN+jgIUDLxYcgr4fs6YAg5xCg6QvBS7vBrM6UC5u/zbcBfT3xPYQuofJpLLUERFor5zScqFnkh8+ERLM0Hc4OwT2vXOwUduG7RXwYcgdBPoFVQp7m3S+nDuqYNd2DVWT5c7t3gViBrle/zMUodtvE1hXRImUxTH16yZFjm7WIMhxv0rjkzDy84z928uc33YcU9Wb72wiWXYvFlTjB2mSbh3TfrJ43ERjxUiQ3eZZEkFy6ote3ps8a7j+GH/1LOyHmZARXc3u8334HuvcIFs2h2MEBh5UvweGSPST5C3OkUbA83mPURT2JbM8ZAON6TowVBXZyVfoA6gyVt+3947fNM/pgNkUb2FupHR/4zt+w5N0Ip/2SAYUaLT+7B64FLeTn3ejI5kp81iyWz9x4E6w2gpo09Ckjv0rJo3d/tx+pXk5DBvRNnaXjAzdspZQtP6+pTL5qSvTcAVfYlY665CwHOemfYB816xnMztnpsoLrbfHOQ0Xz3/qqT6EeuVXhc826GBvGRARv51eY5bh9CM1taLxFYNVO4GGBGZbl6603Q78GSXmfUWOBGFVB+WUdtB6EYwWrI/2u1sqEuFoHJSvl8WA4DdUScHZpoCJZnojRHG3Qecs+nDVtdwZET+jgUcXngcgfuAjPnrx0PHnOLbYkC+miCGZk+Lsf+Jx1jyjjjA8zV1VMtT9mzRWvP+DAaRd2zy6AJMm4GK7Z0JD1CpOS/y/fe38Igr1z2P7Uf+RAqoyKgG/WUo7ifT7FZehbjG4jAG5P2FkyHYNc5X4L2LpZui3IHgU/O+hQIirIctgYq6Vxbr9BUL2WrtcoYlrn0UTaVG0ZtJkyEg6FmWXHvYU2TiOpYS1ue6HEi7f9G85TTDaF6dAcvjLoX5KvtSdZbqdszkhaDFoi/RqVtIAq68sJe2TOVQKHnOYi0CXHmV9OgibljUPEOFAf/4z+CYh9miH89n+Kss3oFAlLITj4ZhMhQQTITmnLlE96rZTgH2ENiYJdeEL8JL6V2zHDRq6MvMOIZWU3qLrOEPPVS/UcFTeOPg+dSknZSHGogGWPwrXgnR0maeOHzbeJJ8wGVGkYHoU0b8SKbrw7+ed+qe/Xpazw98NPdxz5+H0/B5Mc22+BSvZ5/oFMho606CJbtRDCH8ibOty0fYRo4l1X1q0T8Kb41DFHAHXDzKVRV9bxVilML5VD/ZLZs9xdXuZGat7tGXSr0mgIFXAjhGdBQME0qYl2zW1w4SYjM9KMeVxRaBLPh/JcVy/6EPeqZ8ULqgeft+UOuPw/wYlAvrOLoBDU60TjZDVsh+1uCy8T/4i2ZKguOsyQLNYduw8y1Qqd+2BYPb7sDI2Ty5fBPNKBBjw4+PF1BRmOuLWy24whBBXQNj4ZwEu/BFjnN492ERsXcx8LIxARbCwKSX53rtozM83KL0AA3bZFezKA9YbpT6DHrznicoqv/N+aFQwJVSpEiuxfQJge45eiaKRS/n5wFEc6I0Po9B3x8/77AQ5oVERas5FMyYs74ok/N/PbOk/31+HK2Y+Eb7rwi2f2N4bIQv0h8gNjYI7TkTBSEFHLIWSeJtGGzE8wfENT4NQx4ZS+nYyMhGrfSM93EN7cqaULR7ker3oO3Hvu+SBzsrTrzAdxLjyn4uLXbAKvPWs3XweMc7FLyFKFw0xLvNzC2l1TV2zqwcMLvtK3FBjv9VjwUo0BbyVR86Ssx7CqCID9AHk9sy3YpCp7dmXbjeBSlsByflbEGPmD8TSRlmsHdM4d5V7f1Ie7yoSwodPUzpaZrC21gWQ3VkyLPCZKBq7E3UKR2vbUYl4z3i5RWLIMGGqw4zarCjf9FeczA6Xtv3vIr/SMy3PcFz4/b/4vJjS+3tHHHiJoSmRMQ0C2/BnJnw8qfEC2sAJwnxb1OgqyvXdU4KDNbEne53wfEuwxVJet4if7EjDIw963LKEDi/a+ITQizhmaDE2sJOUONuEGDttH3UYv50Qh66lJ56ixtaixqKcsI/s3k2gdD6Xa7i4G5zdTTeEOXRA6WOUd3pIrpAK2GYTfRKLsEo1otDonjBXbOJL75mL8U10Lipo8UYqVZv2299/Ra9d1ih3I5JV8mRu1T97zGYINxVvWs/BC7a/1+H/Nq8ew2KygobWiV0W/jsKiuJPTjMTzDMFJUV7/QRoPDLCJeHO07bvHybjMau7wzWCEY6qeDd4CjzltJwACBh/b/+M7IHu5X25sBXpYt1KW7ES0uiLGVD6WhTdx+h5pkQOYE9c/uPt8Yxu0D4mVWDNbciXRt9Tg5UIIzXfIPm+ciXRSO2DbcL3vTECp5CWmBl2h+SXi5XoEL5cPM/Rl+2daqnEiYtXsOCUXkkickkYozmAZgcpkYUtBOxS1M4ac2KK/6doHug/64b76BVSe2wEefLmD8N7LWqtYEHaOrIwm2SgFeeZe8q/vyoar/FX3/LFqsFtOw+VfT6KsUSCDCHS/fUKHxJ1JemHh5sVVIsqqsXjwo1uY9nhqKbWPpfsAXSnOgrC39R8nOpr7lqBMvFBcFtbF57IrLXs9ZiIFlYtl9+y1JTaZM8iw8Lm9nOkl26j4PQE99HS7Cml0xAuXJf5xmCry0b4aRDIuUTCxJ9ltmpXQbKVOq7n7R+LmGdHBtByDUq9h4DWwzbLhXRlfDNzD/D1/gS+BKdA/UAAAOmngIyGPrz/UnIM1yO+Qv5TjGn+bm1/qDNzK3MyS5L4wrfVfhHELPYnFK+BmPD70cVNBYqA7q0ey3MswK7nA025yV5Pu8GvQrAm4OQ53/8EcMinxR5ubZ4KnnMo7z0OM+TO43uPsFm7NWL5fVkVXq0+0xh1Br+ezoI2P/310bX+0IP+XrPnUgoOOvJFbJSw7pgoqK+vily/7p6cOIz/7qtoyc6SvtqK1qHa84sETl2zTkHD2nELuEU3knJ2mS3WJStfuCNJsA/gRclNpu38Dd4dYxvPsfH5AZjviKo/u3C+VyjSTAWiQud+idgVnD4MFf/kIb21yGIYoXgdcV4IG1u6crECswM1azsdyaz5bkimHCN5YMxA95EpiIewQ2BtjuRLHtIxwqI/aOQE27RU/l5KnRKKg7acRSIYhuoUXHs9hbyWo6Kn/HKJ1VlyqRz29NMLVTsOjkR3ICkfqBZBtwa0SqQ53U1vGwx5/6JXlgQSs4KFkFReaJVQAWISybVz4CtemHi41IBoV/8lLE+30NHF9dTNuoTrAQi+PBKFAm+S+SYLNIvXR0/A623y6PUjJnqE11wARkRNiI9dp4tAwIBQAtstVXDYSzEIY5Jiul4J3yBMEYYK6/481/qvJGcGBCEkzdGnJ6Vv6pOSuX9w5YvTDP5Y86ibh5lWvRY4eUq/FvVzeUL+AQIUlOF7FgpThMOGiFZvZfJeIxl66sDHdPC6m0o6FJCYqNID3zMnarzlCbxuZebQNTX42dLVUga8EM9oOfMusS6YlOP3WIvsgC40YUyUreumyXCrSjjRu7SgFese0oS76H+3bwsuHCTtPBjzwKhP23qZBCCG1/4aWBSaVP7DMckeLchFe3iGcpVAmc+YWizAs5OjGJ1y6nEjnh3K4CsmHE5y+5LI1+SZNNMWMh7W4Xb9JnmypvRS38nMo4aE9GpUTT2YHLqQhUz25efMUPfFM2/bop960DTegojINHaKCQamVhIOZAgUFZWijm1w1UY9D17ZBVcJ22T6sW+JxjA2/wUW41u35ricBQ3mtolfYdyuvTah8ZYbeEjaYvWzrbiyNyDsifDRVeTrmaj0ZC5AqSAIIMW+bZJ7Gq5O1+JtzUKwZi+FL24KNJH/2+v2Hiu3LA+tPcpOsULdfb9SSrMaGj6UZ32i73BaFdOISJHknLwYnxh0VbsmXS3KF00tnSS0pYlMqbSYt2uRs7B/027xapottmxNYcrVxl0yN+koVyCZBNaD0C0bIKcHbVDxC4ONjdUJV0RuSTh6SzZsoyk+7JRMKX9MpSvkXfdl5t5hBcqOGxUWRyvjdkCLcWWTTT1RSyiurB59p3D3Xoj5LfRxSoQ2WQnLmdMITnJRNMlhyOJI+5MbSLFpehB9yoTQXCOtU5z2Gufwk67eJmxOTGvD4o9XdBckAYXW/u80tLYXH3ge2BMLHITLkRRPpzUmYOrGM2GhPozmCVdavuf1kFI2829iDsrFHjmK8MZliC4LZ19Z0LJ6Jabfpue+bPfGEJwns81ljgDuSQHxy1Tl1CiEo7YclxoNlzi0slsRgrY3sj/vjB/3kQwQgXKqMpAyI5yj+4GAlXh/xh2NCRqH21GOJXeB8moPVyvsMVHFmHB7/LQmdgmMbgAvBKl4Sakhu6LdlSuelE9kX9AYRs9zSDGEiU9Kc4GO5XS4v1tY5U7bnQDFf1fQQkX8vujab0aHSRxsP3Et9BJY4qdy3oEQRTmw6saA8K8QOdNoj+oNpftx/a4DUQO0xQhTgSWBGeDv69a8GYunF7JZNAvHnurT0N/Ti3ekTgDcqiHAPwDE+fAP0T6hiY6u9IOXR/3zoiIvdVIsGbGE8IigboloXrY8fyD6KTN9SS62P/LwRF7KeVL5vjn1n6JgCm6By7chMi55BinonJ5KHunNIil0IaMH3eOmmiCjvgN+O2P58xtFhe0nuSEj6/2rkhpHHIKuIUkiLuBN6NuH3ulDB33EYeVRQJkzJGvZStaTJf/ZECMvDN5O/oMvauZi2qhKTVXOkikoUREMFP+QIfFVKLwXNyuTYLZr+RXv+F8qsIZ0TQ1aM7ptQDxfwyV03SOjzvfiMRzC6KaJL596yUKotxxb0hOk+Ryv/ykUjEKWNfQ1y/bQxsURZAWmgpplgaP9t8vnnx8NTF+6oGsWfGRbWKomC10hjlquDeKRmgkt6nakLhMlnutmCIxWojIdSoPjjHSQkAA0eZBjOAEdYIu9HeNpe13BbX83PwQTIxLD16rC4cwsRE/lX/BklJ8xlN07LV4cLe6UwxvoYm+EaguV1PIHMq8J1D06CgnzVTp8o6vuu6uS2pfz1D7ovzi3Hw2G9z1p0q7vGmpbpRNG8XVla5pDEaVhzU9o4z65m8IoU219xxEJYOtvJlWfRbznYYwRB+bkVTJlXMoP/xHsBzdmvoyPh2B9LIIVpDUtw6c1WiOyB80DyixRPXd/xPSxcVQ7bm8rqEeHJtV5HkaIzqyuqj6zZnPm6PT4tSiXJ+k5513FU/jddb5qy6Qb3IwQtC3WZwrZHRkDGMcdX35GApH5kOU31Q1EC0y8J9Ea/5CM7/AWy+QZm4LnJyVbBCOgyCH9GvlX6+i7JSFM9dblxaGHouwQbbI5NvoySfe39JsaYBTh4Q4zDy/rvG3dRozz8J8HKayqBPEPSMAeN6UDG3RFejabX/edDpA1NBNRPyMZ8l6Sb9z544gUUgncfzh9GW7jr/oPvSqUdDAnwHahLZesZ3xT1Y/oeDUeocQzuWoQ1SDa0SPfcFfFCswd/dheePy9H5JnzgBQZaYMyize+6xjkI4OyHwda1RvonSJZRU3d5SXQrXntI0f/j7GJLj2E4S+DXBcnR6lYP0/Xj1VZIw504C/4vQDlPuZigyBR6buOQeEK/jHlhGGjfdtEupV4Be+n6vhBd9dCTyh32pOU4/4eittTqpX7zaoljrHBQPwkIE82VHGFZ4Whhw2DlIhqX6xzDZOv0E2/TeIwJA3bORekdwOgxj/a2A/FQFGohnirZyC+tXcltnercJxpwGgpVt4OhJNe3JuIJVro140qYho14P54sN+S0lDMxCE4seu/Crgdp8fAiy5yl/erL9jV97H4WJ0V6hxXjjNTCdhAf/bYRXBNIyAAdzUWU+1+6qo+r6fz6UreDofIGyjhdmf3eaLGqMKh5Y3ao5CJnV7yhzzxOBErQhoS/sTyR9qk/NADM6T7k9uTUBolvtVK0x/zbCX3v41sphyzkDSTAVAFt5oWnGZg4LO+J3Xf/jj+r2/P7tr8cvSIBHqRw92tqjJo2HjRhujuSENJbdxuIOAfrB5zQpeAOiKKb46xLJI/DO6Tm9OYb8VvVBn5i2yrwk1XxbxcnBda445qW2xLQc7IrePpZSJHh+fJcwsPg7hiBb/m3zmyJy5ZN23PING0Xist7v9TWvqrw3RCDDr1sCnCgTKz+fJoMcGex2x6ecppHO72UyGtSuIr4BmK9Gx86/v0NgALFeKlc7t1VVDCCFrYLX2K0+uHT8//Sg0klNJ1/sGO5D9mpTdPV7hQTRwdgEF4JkxtEBeVP1AQDm7WXtD+auA+SmCJXIOYO/WVUXDNgCj/4S9uNWQRSiJckYDaf4E64jy0g5UpGFSR10Yoa5SHF0LX/LGKU0Ij3KtUlEkj3lEbWjzfxcxaRa10HTd5Iws00OjQUVpXeS/P+WGmYhfRFiSGFyAtM1543+L20ou0T+1LxFq3L2wzB6qQdOsj3agGQ8zMLwEPvsk8XPVmoURHgJw83/LC3W87mZ7EYLaUjlhYFvcyIG7Uu0sucTnHLFAi9o1O7wSv00YJlH2+ZiXbpVSkv3WT1grr53dNGlCD6uGBU/QwNT9P1BXz+97Q6EyI8kX3lZoYdcjN2ZwACK4h3+swLmHBVRz7iuW/NURFRVnPpf9X/T1AKeb4n86pMEX//UoWMlMy/4Md7fFODh+m4S0MdheYz48uo+ZGCwbtKUbfEkaTJrf710ZV0vb5Ckw1hLYCu4Bwwv3cVrkzjrcCNOy+MtUujcJtbtrqLeyr3l02veq5gjyIZEufARB8flP9gD7IYmXoUy3liwdbB+PIVTPXDphwLYhEOoe+C7GcduuDD1XilKOKPrf1ZEYRCdAUidEZJ9XhCtMigIvSuWaWgjRSru+eHJPNd137GLwYc9o/AdAZpvW5TiVDPkzgOgIr4UpZtmsh2QQOlyh/5977gH0ajnsky8RDSiYCuOAr9r5kxw58kJoTwLfBeW2YwJc56rekwX7u2dslkNXck/jCqdwmdKa1hldoIReuw++DhrauLj6Z1nddXl3tnVI2AFkPycKmTtnWpxWFuuFjUxdr6z6jPsU9iBT+qTjkDhuivifO1Tc1tL3lnvBA4fudhoCFJEU+Oxiv3JJLIdRaCcKQEYnXQrH4KUOfxq7A1I18UaYpLjWKXz2LQcIyedvXrz/ws0l7dCzJccB7IU07Fida181wSjyrvB6m+1/14dG2Z1jPd5vNprwrSy3z6GgGviws5Y3cZIdp++Wc2CGiutF6JXaESlZ1rK6LpfzuSS+Mc7d8RGc6BrIAq06yH47lnuUxDVwxf1btQbw3EJ5r0GuhBFiuxb3fQQOuNJU1uq5VMyLPl1PJA8sVW611GHy8KbaimMT7+NugN/hLeaencueTIOi/s02dcsYW+PXp5iwfsTuinDUedyRTFF/7Dl2xIGlctCJOIovjSMB8S66B12XufTigtb1qp5sJ0uM3xdgEdj5tFN1JDDPtt664sXx7E/ZgJ1cmAo2wBsXr6RJCv61uszF/o7BD2LTN0RNus4eWtT7570WpGAXLWbZ8EPZzO1gfDv7YZdsT/OHRnL32G2MrmLe2Omqka3K/3C7ZfhcDfFn6mVR29uNlA8qlK4vt6+kciL2eilsYsqzMTRzCpEEIloiJthOGcYLnSE5BlH6imSvAzNCkOQU3pKWhMUzQOjqbYeoVz5aC8jKPfnQ7xtwtDVnNH6VHKzYzldeC9Cd0AiCdzPrZHmHFK314upXY0wfUlJ3kptNE2Ij7TaKPgDXKs+F6m6r7z1nzFscYEDOKGb1JE6kKvLsMkru0zV+MWVLFU6f+vkQXx78SMjhY13MefQEoZbob8QSJ2yfd/gUOzTt+AAPFqp3E5PyejBYZZI4Bi51oP83vJnWznwGUUqTwdGJfGWlXw0MIiWpU+DYjGPva6Bt8xfI3ujp13PnNBw6n3Sf4lxM8bHR6Hi2hNaRDjWTtmNVprQZWjN8eXbL7DnW3CQbJ6LLTrkmcfp0g6AqQkztuvd7tIU3zH+wu2QLE6COsbDa3UeL/Z8wmTdXpfQqe4bbCBf5vyp0I/tbyWsxsUXrCQgvvL7OMMKIcbGe2EK8PUWt+MyWcH6MRiJIXYdIB5qmglN3S/7pqtIwUZlmW9Vyey5CeRAHSWKLBsMP/zLeZtKblUj6HZmhQHWi5W9xUU5vG1vbIO40NwQ41/wJwgoP0U9EfGKJUCBX+VZsNTp2ee2VW9E7AH+jPiMYBmGpWOz0vPJ2alUikD7Qpy+r3UFxOUZ18JJANcphwhfbEKD9+j24atEunWpmPMTdMAh6dj2FPIeLnaqSbP+Ab1rV/iCH+DsVayv+fnmEtLSz8NYrPE5HLx/5Go7kgwiMzifXQoY2N1gBYqujacVqzaRwQ9uDTDHJjyjdgGkM7BauIh2nKanY3UXaKfLekQi055JacD/2Uo/I/WCgH6YPuSFQ8gYD5Zrd9z8WiWYwJcunMImoRzBARaDddRnjn+XS1FN4xpfDWXOFgAdbsuffCC2Q8Fblq+xXw+fLqM5w5ltvgdcwbtzRof4gqsL09/hbBd3viercjeIR82P87xKRTBeFX/j5YzJfHNe1iQFf8rdnB6AzkSNvRN3xC5BHJVPJfuvS5ieil6PxaORzFxrTJuV3UdPia74fRTJepEP7RRqwhCzEaaBNKjaww2ff0xAIEPyA1hNSByDRSmjWBfASq+/AVBKWhhxEUTiZAM3A+m/ao3nXbqvFYHzUqQ7lv52nsLNYSj3F9zw8IiEz7RJOpyvRWAzfXgvOqJAHz71toInni9b/1koZ6OyIiDr32QmjazqcSKTWU5BDoVo3Gp6WHUZ19I4C7a48GuJ+cBBJEgSK+tKj+2oiCNjvdS7Nxlp8lzRuzyia3e6AhjhBsKL7B7maEbI8Zn29qqLvRexUBQ99y1z/WsN28VhHfnlE+znhlL9sP8+78xcQvC1t6PbOphsaVaMZWYc3xW8ByBxqQy7TJT6/Rvj8PX9GQ/fler1bpe7klHXOljwzmGfxuQzP6w7JU5NEZZsZEZ4FozfDe7i69s2HzbeELLMgpKRUalqh8MH7Ix6syoSOh4qWj7km/1heoygQkzItOPLSmJYnmgwKk1g/57GV5TuCLjp9aYqd40eDl6d531jj9OzysJDIz46VZVzhHM5jjFJHfoFovBjG5VVvNHB5m1fQRhFuaoIcdN3Y+MgaYmgYuW1sUlQp6KmLVTC156oyn1L1GShlQ6rJ2ctpa0/h886C0JUM0GkixaxJqUf/ZqoAC+Svt2BvgVmFNRbZ6pJkbZ3URflMy6bz3KIYU69LtXX+ZmPWJEBAdewL/LHMWmjM6j0WSt89NzB/rqTdtfBxe7uqNR50QRCMzaRNyfVuKUMmnI8JSvm3WbCcPEbt3xycReBzc3w71fGp7lNE+4N1IDA3H4yCX+YkcSBWP8hV1ks/fcHDFRRVM4RCHvV4ak2qcHhu9qBiraf3Vd32dIxf1l4ABmUzlkU9prH6lv2IfGgXccrJ/bzGYLAL6Rg3yKxO9clw/5MbFStJFfDbrq15VTXfCbt3pqzK1TJn9SldOW5Xf1aHiyAFkw+TYLJJiT41glKhRIQBtIauUBop//ZR0+KF3+UB+vD++DXFAw9jbiEREzgV6Dg1bYW+ah9Fq5BdSyqjPducuJHokZWOCkaOVm4Ta3MD0c2ANwymjSqyL7eXnB3+voaTxh2kWCUhrlTKNPfutcTwWalyyrIcVXKUCZbRMypw7U4X+oyetD9DC7+28q4Sy7iQ0dN8egfM2UjIPadZbkVexQWjQz2GJ++qL6nFb3iHb6z/CGf2qx+1eOsY8WS+wX7KI78b9dd2D3iLCSgXSJ9N4d2YLvgTj2vVBSgFZbGPuGq1S89gGWwb/vMIEedyy3Oj96QTb+WkJiN0lseBxCzKZAoSe7g5X05jZQDG6F+GnL5XBB6eufDzWMbdmSiFPDpR/vAIRmFZmZCsQMKqcRq4P3EmQVkhsAt+RsK+ozdaeLzcpvHSB6anohpWTEyfvTw0H8LbnxbkyFtQV4pBm5Xnk4C88/XZTeyKMBvVqq1e/dDhAsjTwOkoT34qzNbQRF+CYxM+DUO0gCyPzD55tMTcXNrPjlnQh+AxjOfG7ajPouF1EFoW97mtmvVYemjHivaU6cbRqkArcxKlqtiEES4+qjhempehbN9qyRtqt0Va270/XkCZVc3GTiaM/yKTa2Lx+9/FRgEj6mpJWn01I4vneEEC+zq6+xLQy/vTaGIOAyX+QZbvSigKVwPMWeYHMW1YGEUMW80B4JqZh6obvNZcVfrZ8B2BuxBd8xA9UExmykcOQ1CTXAIZfrxMFNtL0cI1hJC7yH2BxdGyaRwPfu2YlfMLiz4UNXv/SLcxqLEXElVTu61PTiUd4QBu19mZRrzcpLR7vcsoeNvKvMDdGuvvOh28a6JdXTS4uP/ANyrzPU63r5CGoM17RjzRI0v8uXqVb/LOA3gJz9Pts+odeNAt/rdsTv0BQVKufamcDMoTeweSVkEZUVW2d+zxU8Ub50dWzfpbY8CHiKTqfUeCvpVa8tlgcjdnqnBwCu8/WWoA8ilh/JKbrtFjb55s8zs8UnuCB4kCeL+orELqnqWtiXXct0OpO9O6NCNWj97o92N/zUduIfvZdM3ULLVPJZzEKIqymPuRfijDCGMRrqGIsiuBRK3WFUgm4PG5iEBwbmsGVi7mNoSG94mwU7qNgpRREHy1mMQGN8wlH4Un5BYB0GBQu81upV6nQpFXS2vnAZXejp+zV/ONyl/mDALRULBj4aoutmji1LQnx/0ok4xWnYeSiaFgtEUl1LEk2hrTFmiYJkAbj0Oszq+dGnqBOSHNX4WxGrwgYMzOwpAEnEBtovsC46FTkzCwU+cM3GrCteLuzqTq2lvniX/g7A3AEFsTG1Ua/O/3Z45uTc/whljPTMwuCUYRPVuyUG7pLmiPlEfSb/cf3jjEDetdFFSV/duOrsLdx3g7E43Zp+yamyu/uBZu9sGPUBM+7y/l/L5WNCmJhf0ay3C/CsnBh2lEtBqZIK+ERsxNoLl5hOSDRvqf8tzlXZJZfB/1N9/p1L9dCfmtt5xYxqme6RcFPX3/ATr+lMHnSiPhUTZjU7iZwE4zeS1fm7cNvCRLsrg1ghI/lhKqylWy8nAvXwhv3tBl+MSrl9DCK0vBoIR9nKtLtgYxjxJu18/AusnL3olZvVzwHtCKOvhD9WnYkbg1ITAixNbb5J3amGmlgluDBwvSSbJ3xEUdRVBsuS/fHQRzjCCARAjFTzF88d5+cigPWYS2yhtS+Lswv0BS4+g0aGhlUc7jrx2oV+s3LJ6A1ihn11agIYxDWOg3xKoEucE0fjeauUe7j4Haakcr15PmDsM9A9gzhp7E3rn6kbOKEpHZQ2mS20akK6B7Yr8LfCINe8oSskVMI/K6HonCcAWktj4FWCr5wS7unMLqHFI1X/AAZth3FkenIl4UyhOLjJBzW7QHRenvBErQwLUKPTF4Ch65onjtdbi/yXrdYYfi/MLwynv3HOnSO2QqGhDCFr4M2+Ua9zDpNteq3jD6qhfzxv3Zlh43hL1zhtqk0eENg7PWddMG1iPKBMl9khFxpCelumhIcmF6JOp9EG2YOOaQQGOTARUVaupzQjTeq96iSYSgjB8E7i/EVoDI72wZSxEIxcN1mqqV77PEUmhBoGOXYfCD1gshCQ3l8Oj/NsMSpZSoFTOPlMn5u2NsyFgkqk7pjINvAmL9DKKU+5AScrt5zXjEL0+6uCfzWwEvWEdOzpShfrwQqaulWqNLqu4KFYZuJzUadJEaPqVgQX77pZdtQod7WA0ALanTwBlXEs26z1sne2JhHO9QQSmwxevGm9+oh6XX6F1RaUdhn+7K7rypA6GUZTamWXWLezJ/alNhOMXwtYMtClAPQshlieYaUe4I1+KJZ84nYJuRuA7KBLOW6E4fJnsmRKndEoRsrrfJpm/U/mPUuD97oAPT4qEKZus52tpTbzJPL1ry7jRZhXkT0eOZBEnbESzyUqjhwbVXIWaF5jjdcxBdg17/2tlMQZKNplnzEKLvFHpvMBp+DoZSTtQPdDlgK363JW+N/bgLm2xRnSjK3AeSaHUCf3d6BHE2OaRTwIsLva7exBe0kgLbvsDHzXH7uuxaUT8Yn1fUDFug7lPaPmEZEhaK+Z1BZ7TupkhyXpLkj0svnyAMV3xW7TtcJGEcHG3WqDgPuj2wT826KyriePNxpQ4w01WHIa1Vo0Pthr49xVXZ/P1GPjLuXUxPMiUjxII2jvwRGmCf5mVFplUATPecnLuKz2UZ84gkrmF1StdzWZgFnoNpXQLnO+m1RMhyqty4D6erDzGPy48xeBipv8F3jgdZ3WQtS0xcwneDss9MiSfY2InXL40bVeMLVswJa7EXDnrSoFRxEwl2Aaov+b0bedV53oMTC5SP1Fln9VDPVLvGbHOkK0np4qYDvx3o9g32W855i8gdzHr7lccQvQjZlRCQ7/fNeIuTzJ8/qzuXgTuvqJfZ6bWRHoMIiV2n5EqxW/AmYE5L3iBoEkkci/8yaZcRblRVFJ3gUmyCuCVvxaVF3DmeThVjtF/0ioak1wFou7rNq/gbGA5xFehJYZ0b49J9cOh5Kdu26BsxbCda8BrRhVzZAHgC/TMQry+1km5UKS6+mgj2pGnOc9UClfvgU1hw+6z4gRUo6qZtUovbolwoU44k5kVAb41Cbqg3QIQbxzp3rYITyOzz2lTfH1XBn+mZx+k2D4drVaUtdksmxdmlGTk10I3pipjuP/Sqa12HeFNgUZLVTL4Wo2a8jX7JXwdJdGIZeB18S4JCrrrD1s8xdyiAvof1rqMEXXSwIIPNaEpUCk5kJIKqCFdpuQiOFgyNtr2W2TYXRxpBhRaKM/CYX2huxn3Q3WeyIiejqibvTYP1LFz6Oow6lhEax7DIcWWhPw0/ie/kkn3+fEBl7YO6VtKdPEtLALfRM2aMTPOpfKbOBH+GQyhXcj1qLIcoxXqcYsT7JVUlzdEl8qn+fQnFTOAIor8MBPk+D7DZCuE5ZnauNkk68SoRzpTSeibuiTkoZ8qvzln3OyGrlUnb2bOWG8sHEZDfIXipaSX2m0Pf7yH8co6AoOwf7NdEcp0QZSljasoHbCKBYUkOgj658yodGnDDTCNjk3IDs4gMcLJBPd2oqCUXb//xGydSeszl+7c1Tj8KOyPv85hkk6Ips02SZJNpWPzmfXanmbt3yFmizctGR9NDCfen37Hj06y6Mcs6m14DtudF8kuILv00DGAXlUgf6tnMq0Z/KF/48Iz2YYHaQgPvXmehosIXsiZy0wd6vQKBctxE2mgR0v3yQpm9NL1H5wVLSJJV82vBK055/KCcYGVdd5YK77xgXbWY9UZ0YPEQrDJGLxclKlIJePnrMAHLk3w+Sjkvy4shoAlRe3sCguEIqiLkoX7E2ZvnY4v1zoLtOaWqolpTMTjQgYrhqRtw4RlWiZ5JhyPBmLlxgJpabtgQAzJz8Sq7flrbDRpSEwkR7uELY7cS+WLrHO+IY9WS9QfluWkQBPG3guYsVO4Vwg1UB7yNuOri5v3QZGM6PP9f+WIAgpqEq1iayqAmCmhflv9h5a/3QexmW1rsay982IFQ2xVOlVA3wodJrzDKjd9TghqV7gohz/vu4zw8HYANiOHKY5dBtnF1UQeOoL9FsSCOwl1I12+Xr+/cUu4fKQQY6fne1vn31TS+bfCcGvIlvbV9UArQjZCkpRczmqR4wdqS8Vc47sJXac2i5lCLeg06gbAkwZBwclWl5c1IVpIVIbNxIOWNOCWRvMVDLWAUK5WKZ/Qk6gcIh5+/+KDxwHcOlKLA8sdDt/Z/gMa30qiKtgn/YqJSd6jTJHZVeAf7ZxiEU4pLwetgiPZuSU+TLYAuUcrjoWAuojKHudA9IdFLo5wocYzNptH/tNibZvyYF/ve7pRQpLJoSfHf8d++3MH2H3DSPHJ6p1TnS1ubWyl1qSl0x87U6NdDLnII+IoKNTjJ4+dQn+IsaJBslzX5wBI22jJSuGe0IYoOCclIylMRWmTMpgg++OyAnok4cu9y7loJP4jH81b07ipo7n4QAaJpEZgAYMJLr2floQQcxp0cxndmnpOUqerz/s5rtW3iHJnDd0J6upWpJMyfxH7qtjpxikb5POLx+UKVC/HKQRj476XrxB+ILFUQ/ITxSC/yKzrX/ESXMspHSEcS7e4zmrGAzkXzDrnL8yUjpsGzZenQZr0Oh59IOP5FdmP8N6hLzx6cdg8JSmn8fBiiHnFV9GaSYCAoqnA9k2J0eaqrLfIi0EE7uXg8wqSe1JjqWT/DSMn3z6x5cQNHXGR5wKiN8kHWHaWRLatJME97LbXh0pKdmvhadY3Sug+3WHLAXS/OJFo5jv0DXirIhRlErW9s3zCrUAVpxcQgZ7FwOssoAy71RYCit6paExqLi+RO6At9v4dN0d2Rxgz4Ul2EScLqk9vmtPmF0hCSBjVlGQIw6WonVIw/RW+5pnLzm3m79WVzVnzRlPXgy6sOZlQ3mU3CaepS0hzbYcvSiQg0rSMNhKLD2uEzvDcoHtGKFV7lCt+2AgB9n3aq/Pdft6FPffxlzfKOM/AYlua/EUpRGfH1PMlU4+lvy24azwqLG00yKxLxHc7wVQ1EfAPARO/AQew2/arAuRIpMoTIr8F5y5UrSuTHrME41g2+esFZcd4NEG5sZHGhxQeZdyzmx/wNtoONwqckatQXb/9i4mm/7SNM6pDMwGFNuQawAJTMtHbvEj8lxGpkxoKP7BtHzMk9ii2FwgnSi7AXB2LSkjWBn8jqqouyD/umv8fnwr/Mmw39iTCEcXXDyBpUdHtvI0JvTl0qDVMkoqJLHODT8yyYrtpDkJ01r4gTR8Q52/Xgq6MObbWvHZv68cBhc28lmeHsoMey1YgSBG71T4Prh5nPjs1/dIzmULm8YVZh2Xts8wwRifwlqtp3JWuRYNkDWNoXwH6/jHvMyJdb3Py/xh1xqP1cgNhHfSjkLH6uA5G0ssclj+y5EGXV6U6q/QZe5FBsl66XDfZ5H4Gz1bO5u67eLal6cYl5P4lKNLAqjlwKNDInV30Sbdpuyiv9gE/WT3vKTLQHfH/wQIvyxWszShTiNplH14hrlzMjfMsjLS62nZF7mDAbt3r0rvcYzLmO+KcOOonHnOMaiwKQvMcg+Sxn4xJdWAZPK/tIbxC7l7zw+gQKZ7dbPuFZ+M3SmsE5cp8fJDF/XgKSygBIYl2drLcCMFdpJZKidxn8ZlWeQhbXSxy2DJVCks+dpNSt1V2zDSorIg1OxMb+SAy5JwouHJy6dSf/01FOVh4p4Kz6ISpH5eGyddGd+evJJW4af3EQITgNqBZVTN/dQSFa1gS3u+JTp4obIYCm62ClFN4pwxgA9aXwK9nUDoz4i8eAoJ/WH+mR0uFQj5IGm7aNSV5b5yZ9vZe9so8BoGG7+Y9n99MUWw/k8/Wu+0UyXHvBsY7NepJxK3gHuoFr9kHcKk/ItyKOZxTcm1zMM/7ltg2syui9DIoGw3sWYr2O/DyiQKtemfJp7ThYYLznqD5AivP6Ztoa7p14O7yXSUDOL8Y19m7Jr4vOfKEu0hwTpo49bX3WAe3GmyhEpgA0v6n6CQwMDps8c2jZbsGz7A3NJkmNKBibVIh4n7lS2TH00E1CEuBWTduTlyEWwNMbs1tXCSK0gCX4K0cfLyeRDyVwZ1mPJtF0mB8VAUskPNOY2QjhD4zlH/59gT57t1n4aGpEWgeacgKVffiS3BVsHPRe3ophKrkSZDF8XuB9zWdOuNRH6RMnDq1E7cGwm0SqNjmrIjGZMgRPRjMlHJh4uRVNtgEtfkwg7oAUV38IW2lFqtsVK+NlDusTqot+jjsEGuYo6OT8JlH2hp0DpWLdnPRHR+oGSr6l7bAYARFu+vyW3E/bmWVPsJrI61V1D6KGzdkDsBZHIk9Nk+Mb3hJEf23XMycF5Ba8ATEiBQ7oiLfhD5QqgKc4Gz0NaPRwrgZ+i/VT5+BJhLlFBWwju+QcpcIa1dvIgV8h33HEMUpnf0vmEGZ3bHKUjNM3BWlZ7G2SNzpn87mfraqDMnT2MqzNYasQ2qVVk0pqCDQvSbU7LJ5Euz1BXvPBuQlHOc+UzixkD+CPrPCUuju8DbxokxOScQZzOL9PfSJWBEREworclNIPJWtzeqqeonEBb02/NxME3kT4mXZ74RGf3ccl3lSC+qEhLSQeM4SDSLqO6qQEjUXR2bXR7UsysZnEVI9NB+55ibK2311NxzOnpoLpOPKYp6iBPuihyQ8cZ0w3S2QIO2HnFrfmEK/XT3taUrUQbjT99E9t0B8y5Jg69Wo0HTFR0XTq4zDxpOp1lHf3Qz59pgRT8vUzCICCiISEDt7lijURS5Dzkx6hrFpmMAJbSwvyAGKlop4BCI2akrMnzyyqh4A9+SDNJzihXo748nVY0cSYboJ18u/UnEjUJxY2PHgjT4GGoE9LowD3XzHb+SvdCB2ismbv+0dSC1YH+Hz/y4MiuYYYMqb/8I62SY/m3ei2oKtSyRGy+sKIyLTnw06SlskgTbC0QO6EIHp4WTzjGL0x/XnHK4BJd3AFL9KsYNpxPxNq2NFOEJKDebk9hks19zVUt2R7FVN4ZLf2S143+cLXtvXZPmCNm1Xzeo5CE2RFo35D70oKVQ0NYUmZMibAlXDMMsLPRzKuHal0LlLpaNwzVaigJUPNLtKAVwLLaBZWr37nlVLMOv6vv//WCf/1dn//1ZlX+sL5vaPF1ZV6iC371y0BAeE6CSNQmgYyEM0WilYijB2GMni7k+pul+8Ym2PtRqJuCTEPIqH1jQAZ36rMdDdAslnGa6d694du//r7yerh33v7wvj5vtXHad1VGVYrL6EcNtX1u/VRC48SchAO2NkbZ+KErv1meuAyCkxXJBSeL4gA29Vx95dNb0IbfTXuJr6hW5cpgaQbzAAfC2jknPMuY5PFBoXHxdKdTrVQ7/mYWIeWLQBVu3BsbURG6HcCWuMJtDQ4TwOezMOY9uS1vGZyTpvDO3UAA75t0kr7WwzP7afjbl2n117egMtJgVCIDIjShisZMGry8via8KJmz2Nuru/t6qIqt8TRThwgybMfseYD8QwnOYcjfZbUsWwXTvVpROdABIMTjiV2wh31gzTomoTonboXTGZ7nkMvFt1kBZrPQbvSIoWCCjPwxzmwqUZWdwLDkegau09HzV4dGXAEqtJBSczz/uM/q0d4fwUdx5fPLVxQRO0L1lq15BuLGuUbPTIpAO7kwkqs5MiZuQvhWhMi8vG+h2Un3HVFfv8t1590cVc8YWEhl3sDoVF1xiJtjnbOMrde5tSaoP9qJgnCzCGsIKIwhBoIg8R48G2gI+6ctB0JPuhVYJBVoj92PBvgcJkb4hl6LC7fkispPa36+L2ISmqKbGini4d7Q5vcISQqwtqlrKrLJwIM+LI4Qm7aGyJ57Iz8cWbOfgeWYpN7ME/LZF52qglXq7DEghJJper3I6Hf+j5FQ4+5krbuAGoqOKz5w06co12xEwDuxZGV+SJVD+gPrjU4B+YLuEqFy4EPS+GCFJj6Q3mo0niRxSIYbdC9VFhSJ46ShuEc9azUO3dZCoQ5+/VLn5XwG9GodJK4jxXMre+mDb8kQODCEOhLEnI2nX4jLVbhQGEKqBRieKVBio5g3vjraD6wVtcmpG50fGRAryp2k4gTuoEN4Dh+tmnHoiWM5t0gCi/haw1CJnv1FIcHX6FsWB0BQV0S/NhcxGN+oUjP5T7yCDIZqksqiMxt7UJNEp/XgMsK/PDv4a/E2G9a8QRIxcG5g3/Pd3jJacws0lo/Wbqo6xjeQYCMHJ0ii1eHwonlzlU4MhmCEk2wdIiORJpQBsbh30b3RVMrsnIHL+StL0udXS/0Or6WmIYuT9RaUiQs6ryhKUzKdLZWR74GlU7MGz9HnknX6KMP+o2Q455alOv1Xk1WPcoNJwVIctQebFJYEncvIowu6MOAnLIk8dVHeVqxG3F+JuOgr2+NU0t+hsxhwthsWCBHYTwKX0BAuK3Z/eGj/hwjfLK5OAHy4fcQd993IcOInJWp2kIQd1NgA6OzEVGhyssBxU4ykYSmz47pUaFrzbbTZq/eCkJugExcTkAYNxmMJp0O5eFVSV8BMkcPqm/wCdYfx3ySQz+oozqPgIuLtAjcIGgCY3PWcRtI/QZneGW8mRHmrKcVCyRNTv7OM8R89ODRvihgbWBCNe9ErDfyhJhKWg9lsWU978ueYDoPCauN/0kT9yzH9xJxxTpMuwig+tVTNrwe2CkJe3rOEB+0jf4gHpjn/42dcMc3Erg6Xwd/wX+O5szeSceIoZqKxuM8ocQ/h1V0ulJs4lx6Flo/Pl9ucNC1MS4QVjb90kjyULCcJMI3Cs+nvMkMSyHk6vJHMMWHTDtkWnpzI4MMXFNTmEPY54gCrlX6Sh9EHQF9/9C+PCqOY14RTwSIu+f4Fo8dLw58yLb9HDBLbqBfdeU6Mixg57YaqzqlAv/wKN8s9UD/hn5jx0f4jxuHb3enT34l+YSd4OldtamNE/2pqq0Fe/V8/hcjzNc61flty4BfQRm7or4X83+PyrUILBn5pXIR+0OTESkKRuByXvBhSZqcMQeUVZpC3QS72lrDeO3I9/k7uv4I7EbJICsKRIC5k7Pl0yQNalwjmbYSk5PBn7d6Kf+3NE4b4J9SLuJ19YwdjApXpzHI17j8hj5LD2JM/wuW3IQ0OO6Jjcf9XTC4HsGlIqi+hRSaefiygUZvZKca7AqtKttcWKX9QbByO4lkf2li/dGS8Is6SyU5FooYPnQxsc1C7owzn46pcBRmdUAtSPlVbLindhKqZ/4SEyYxd4FIKKwxhgb+qIue5uKKD3QF8VszX2iyrrNI67jG+jq8j0vx7vne0emFFmnms7+8rQvqjnxt6S69z55/oAAOFnao4q8IuQmPTZJ2LUcIGofd1j4ApKJC6gVGs86gOraAAdXXeK59bL8+KMIhaMTI3hYFvcsYblsMw8mXvz3VJts0mOg7T/wJZlO5wabVz2BbN3eDzBQaZPLKUUFBHg1GPbIOxgNh8ppycuZbFIzc01qEBiEfggZNC+3qgJ9/mzzyh8LK3S4JFB3XNcWC3ttVOFSNuCooBvLnYAFsPg2nIslEkkKqaBbwF8tHwLtbToZbEDalDXV+/JfyjXqk5tWpRl3CTLY64xb2z9lFD7YhDqznw2qzqLOH7oMU5Hglb2MTLA6QCtAMLSh44CLQoUNIpnaao03LGe9FtuKpGIul74MJbE1nkN4UCVZR/qAIccO0CvoeQk5tbnKvIFKcRKAKXL19Z2PsKNrVhAcKDEiImD3dxDMI4sacS9QRdUnmhPUtt9KIyVPP1en8YeuknQ3tdXRf215K5nRwWEze5rcRNYtZfUzD1g5DxTieDteDqBj2E8CEDwgXUY1xULQHG7s05i8q9MZA9EQ7JsluJyzPRkA1ffr8klSCB9MDKcAefjbuHtnlCmtEd7LAC+mGFsxX699vr1cORFAUHfPnJlYJdnBafXH/iJ8TvsHhrOQ0JsYZhMnDCOonLgG70M6tpRDttqNU5PLx25K4g+yunTKNr/rOGrUcgeyxGQKHNpUhJIm4rBq62pxJEdhJkRkGtHg9DTHxkO/TApB5VdWAsKlfyYiMtDbnsODT6Q+CWepxXIrHOH3fwCzru/1J0KMQAT0X34Cq5LS3LzFqlTUhvQQO+BOBm0IJU0W2WT287j/TG8WPpklH6dJRR70oaa5ELWpEEGGt7dPOME9apNnFdiw6UE/x3UT5ctAykIazPcQcdrFhOc+J9HqmDbypPWrkQ6BQreS66KjICBCSO1PpKmXykpryXRmfdeNUw84cySQkDUZU/ITQ3F+C/VzW2FTyh7tm+u9KOnQFKr48F6IYGp0f/Psw1BqMDa62G2GTJO+N39V9RQ/cPgXhVjuEQnbsUMcRoObbN0qY/v82qK5UyCzd4sgAZe8d0iegT7tNaXyTDEITFHWiMSTPpsuuEAgNgKIfYTEMqorP6Yb5qGmC1F/wFhoIZtyVmame4UVATROCTzCxs0sK6tk8bkTQkyZod6bZmyPtl/0a3fwA9qNSwepdyWasSlc+SFxrIoG9ObEYLEN2H4auqxm81WHlO2wLLuYDQOxEnjNH3vMU2+YquzbcE8VfbDT07Rm0G4vmbG8nUobwpEZ+AkbES+HSPgFh7vguIv+NguHTqff/vnkXo/Bj34HYSgfvy2QzIBDa1lgLkRTtrFjcAl9giSrilR2ogbAZYAEP/W9Utrh1YJa4RUMJwSSeUpd7GyzqBR41W4jx7KydwFF7MV5UD3I7xH02hxQPGKEGLnmqCRZ9kOrL3y7a2N9RHkINzY/gp16e+YYuAVuRZgbxv02uZ/4DT/MMBbPvn+Nu2pyd80TAQoGedeJYZewxdADs8uWVVRX6xBn24bg+LV06TLasx2uxlEtt0QxVgEtFWPDgr98wAsY74aaedT3pe73yjTgexNw57zMDLdue9FF3GlBWVov3sVrnP+JeT0kkrgfTwiw18Mx8w/S75MOVM7TMrH86MPTOuWDLyYsLk6zykTIsljaU8fWk3kdi4aaVidiIAfefGZ3UB3XdspXBcLYyKmQ+f5jhKTcCzvpZIdEIlQFMrIs0K3a2eH0KufYcEp2Sq+aJAbVj6uMHB4gWIBh5Fi15tzNOJWpIcrVrEsVyz9hBv0dBRbRevsukHbg+XbLjAuq08V7YsCtEgrnv6/8QmFqfMNOT79hAt9ylP6J1gr5C8/FbM12VzQF8m6Eb5NpGFl6/6D21WtalvRdH6/KQn7Arr/RW02s1990xvNRA5ckXM4gKDpYDCkbaVNtis7KrooikvrkNST+xJcoAe1Ct26DgKSqU1tPNu+mMQgwWXOB+WKV/BcyKrd48rQB0P4en3QGWoN/YPMmQYcO6KtQhV7u3sQWzYVrqRNuOcRMTXiPmDfitF3+F0rFMiXliOsQryogj11gur31YcxXhl1U+tBT4JiNPezz9tIoKQbkUqD+mMe8s5R0NQx2Dz8cYku4bB7zaEWpygEUZYVH2DcOh5C5Q+J7RzKvoaXv5F+j0N/4zC3nvtQx5E+kQWrb2Z+WaonBx9+oOC+5UMIR6+b0wbp7FykU29Uq4KVtsBzETrtRE2tCpfXEo2Qm/t73FKNlWWElXYrX1QnBNa7K4XkMicul68AgY/Q3h3UTWO6kQp+CiK+1IRpJenR4cK/ArCsXax+D/0nkPLqwjrUtskpjo+rdt2ulgngQdVfnUIrBgFGGuSYfu1L0jrmDnpKSX39tFjA1V5FK3OkxY1po8pwyu4RvjfPzCVSWUOZgS7pBaFrjxw0IKZdK/wAp88hECs8W1YMQX8D6XeZhTkoIV2xF03hnazndkMy0o1ImvGfuZ0pDy506OCuZuerAymVEJpjEmfWEqxYPp11zmHmA6DrTaFIhpDU7sfm3mtuKD+rctTc2PDzv9vCT0Cozag6e+xK52HX8Ykmmfsm8cME+xC+HOwdWHOih4qPxA8uApS5y+EIRCJhlwa0iaYyE/x+5ezU1nEMgDmqqZzS2M6tm5lGqMH5Y98InvfKiE8AQghP0LoRD78WmHI5cvZdLnWoY4grtGRDfaKAZ9DgpSmLzBFeimh4w/RUX2AEhAQPHD/TU2HnJoTx0UuJH1AnIP6e+iIRjO6aQgUpSNKNo8uRlg5JogYtYDnCzzXhiYpwTbK+KPKUnPs75StIbDaNjsqSFU0o6ShRDMQVmXTff0GRZCrpPfzMZQKhzcfiNqQGt8JN4OyjxIHWKfOlBI58LEqh2abF1wKLIKPzAUkNPzQuiZID/Ula77HZQ5ZFJvJCJT2RANIFhJXlN+MIK9Np3JSBqCQqxnAagiTs8kXS75oo0IALOk09aEk3s3p/PDUX863/XBEGLpllsAx7bsIqOu5+zjylOd77yuVVflIL4IOTphkCFQT7wm0vuBdYWNMGHGLpS4GLL4DOTgEKg6HsOTbqw5/CGvyeyLKS0wAX7Oc1/XLX0+Own/C9MsrB5ageY0WQ4+1NEZSGmViFOo0kYj7V0CMFl13cVbj541XFlLo0d4TKlTK2biJbJb1S3GIFvbrTBX8kjJtpTz8SfO+J+xM9EsHoXrVX45eKWps0NvmOXKoN6hMcCzv+6kHB5eW4xXChjS7S0ElWWmazYJ54ZymIb6Hnif5TWsgNjyPZom8YKa1wJjHcz2h5mCEJ7E4Z45VidHhEFfRIcv61ynRmI4Od0YLMkt9uWWKyh0l7N0F5e65Oq2q7VViZuKKuC7pHH/bvd2d2aIW0w2PmDB6gCSkQPLJpEPUpnEdH9NA2QCyZ/tbveaM27vzycZax1ubUavqnLJdEsH2+UkXLeou67o8qsSsiNaqG0tfOgoRw2bYYmvjzjl+uy2sXGI/EGn9ng6tG6N3xtLfcO/uedmNkQB4tX3qRLwKaozbskzkOx6AKkvpVBLokQ6PJgkNE+ntQeJA2ZvulinZHFIaiRnYTdo5Sm4OnJNN14RvD796s2VGn6DpsAEgGcT6OGR74yV8eEB73p/elR8Z8HUU/yTJtKyr4b5WgZdNIP2b9E0ogZ3cZAAHS5TMxr8PRJBvY3A3ueC9NVf4h+ABmySPS5EhrTc3/YmZvzQ21HLC9rii8Y+4lDnHx/dhq6EDGvEnJWuSh6TalvWZC1WXbh8riWyMsDo5YheRtbuxmxanpLDELBhgWKemu1ZsV1XCWhh9hL7abmVm2Kq/oObE4AlSBcy4mVbokuXDlulX7g7WsazTK4y61lSSawiYxHXdWO7n+H/fT2Wr2ADOlQWqKF1zW/pUvEk933oDk07r+M3MIi9KMlQogQermB/yZWVm5dOxnBBtzGu6Nu0WlZNub4vpcyC7jITghN22RVEuY/PbgwlB9CuAbFyt4QKQzT7CedXK+yshpobbZKke/y9KHdfUq+PKGN4y6Q8d9f8C7dGciEigIZNeUS9P61oxf57sdhDbetbc4eIBEXeRr2bVqepWXBvFyLUH9wNAIAd+sRBN/kl20Q513e4i3aP7qRig28gd8bfL2dop5qsS45cgmnb9SKbSVXm3c4YNXyR25aQ6t6xm4Ka9AD8SE9E71TnEiZDldCB1OkvY88sFINT5CgvMs6EcgQJ8qJO1/B6XszwlNhhpVwPUyXRqlyAUkPddjUGn1+1ibwUvvpAAXcT+i+51bONYrPJ0qM+5Hv501SzbE48sK/msw1RUl/ibwLfSrH4ADPch2iAvPRZKudzSKUFvajrAP9T9AqaoGu63gAwUXAgnVSgFLdI2W4M1/Sg6BZ4YBANx5owM3gYNVkSOLKcEwWnnRaYxTWW3MAAAAAAAA',
    panther: 'data:image/webp;base64,UklGRmRQAABXRUJQVlA4WAoAAAAQAAAA/wAA/wAAQUxQSGMUAAABwMb/n3pHrb6/mYms+2ZxXyhSxd3dZetF6w7U3VsudUOqr16o24u6F6q4O4u7LU4yM7/Pgz05SY788+i+bkRMgP7f///nZwhNIlgfClLoQxYmSwp9J+mFz1fqO0GTbNpxkVKfSdp21aodlPpM0tJdZZOR9N4btlC0fpK06yp4fC+lfmJJm9/8YaXJiNqbVcdKoX8k7f0ktfLMgUr9I0gve4SDFCcjaLNR+OqQUr8Y0IFPU6EydpQG+kXS0JehvkhhMkxzH/DMvzZRsr6QdPQYFaB6fZkG+oIlLf8P2Vctlk2GTBdRMg8dLgt9IOlY90pLd05Q6gPBdMRD5MKVYZKiziFT4BOm2POSXkd1xvXKW5Ws10WFT0Gh8EtFTWrSu8lQK39cW6mnWJyQJb2d4rTphfcq2YSi9ZSkDf5KqZD5uNLkRO1HBcjcta+C9Y6oCVvSuyhO2174iKJNRAq9w4IOuo8MUDh6soLWfhoHKNT3SrFHhKh44lqydizqY2Rngp75lKK1Y1r2UimGHhGlD0IBcMY2UZgcWbiCuhq18oulSr3AkrTbhXcMWDsWdDrZmXjmS4rWjg3c9o+dpGS9IGnJL6mV1Ss3JE121LfJLSBzy06K1nVR2uBbzpeUNH4IOoPMpGbOUAjjKenzlG9tIsWuC1G73EymdeaHipOV9Lo2KIy9SYrdFaX5H1lF9qMVx4sK3yMzyZnvmoXxog71whOfXCTF7orSyZlCG29VmqygF7iPR3XOWaDURSEonLgSMk+uqdDKkoZ+QmbSMz8cULJWpqWPMwa3vzYqhC5KWvxjqIzvbKswWaYZd1DHwzPX76BoXWJROvC/kL3wT5laRmnj88lMYebPa0uxhYL+SvEMFx4oxdAlFrTrzWRn/MrdM2WTpagfktuAzOibpCApWIdZkl7wCygVMp9UWi1KM9/9KIUpLdx/6rBCWC3p/WTwAudtIyXrMAuSonRqIdNu5ieKmvSkV1PaojrfnKmkIIWOitLaXxqjVoDKvopSCLJXXQ+VKS5w9dFSDFLUrjhArZQz15NiR0UpKmnBD/DKBF6jNHlBm2S8LTxz8ZaK8147qNQ50TTjXQ9AYXXn4QUyi9L+/4TiTLkX+N3OUjTT3PtxVi/w8HtnK4SOsaTFb58VtcM1ZKdtJy9XmDxZuIzaHmQee6X0jYs3VQidEaL0kmsgOy0Lf1BM0vN+BqXSkbXCD7aUYtQvKC2gwA0vlqJ1RpR2vf0z0htHyUywcnkwTWHSaeSJUOCMwTVZ9TopdYAlabe/QHbGzbwrRa3xhWeplY4tztOnL1GKbyePg2f47TZSsqmzpBmfdp8/51yoTDRzmtJURO1BnRBe+O8634RfbyoLUxWl5f8LpdKm8yLNPvU+KHR0gbvfNKht8fGgVsoZ60pxqqK082Xw2fWuJDsTruymOBWmmXdSJwSZe88YG+Oxt5nSlETTwk8+jhfarVwbjr0OstPhnuHiA+xmahtQ4KF3zZLFqbCo2adXxkY/dx+ZiVdunyGbCkWd7XkSqOAUOP95sjBpIUgn3AaF9iv/PA+K04Ve4JdXTQAKXPcKKYZJi9LeV+OVCpVJzH6WoqZoH+pk4A544elTg5JNiiVp339CdiaxVrq0OpPoBc7fU0o2KZY054uQAdyZzMreU2Uavp06GeMWuGBbKU7MorTVT6A4k+iFLi4+MagFfrC5FCchSntei1cmv3LrkGxqlPRF8hTghbGPDCrZBKK05hefoVb6ZHGe/uwSKU7AouZ+ATJTmfm8kqY4ahv3qYAC/91Oiu2EoIG33guFPlrgztdFhdBOlPa7nlqZUvetFadKZhdTpgTP5I/NULRWFqUjL4fs9FXPcNGhUrRWFjXvy5CZ2sIlZprypDdPFVS4Yh8pSrIkbfMbKE7f9QK/fL6UTFKUDr6RWpmytyhNnWnpKnyK8AxfX6IYorTemZVa6cu1MnbmulK0qJFvQmaqnceXKUydor5NniqolduPkTTr3Q9BoW8XeODkIUkr7qRWpjxzrqI6wXagTh1kOHeDF18PhX7uGS4/ZO1zINOBld06Q2YX19IB1MrTkJ0+7wUepzodWPzSYOrIpFcz6h0ABa80wOoUOtFHOV6pMyzM+g+UTsBpiE4nFvjPsFlnyDTrE6MU74AG7YVnPjZLpg4NQXrBX6BMHzL89rlSCB0yLKUkvfEhap0e1Mpdr5JSkoY7IWiPsxYqJNN650CeDmQ4e0QhmUa+vavC1JnmPHPbCikl6ZAb8dr0qnPd/lJK0ivuHpsnmzpFfQ/O21waiJr3RcebnVNPm6OYpK3/BD9TUAcmvYxRnvrYLMUBaferam1y1a/ZRRqImnt6ZtRfr9QJppHHyXDt4dLAkHaj2bGdBgekI2+EwrMbKHSCgn5L8Qw/2Eg2OOtOanOrXJ2GpOU/huyF8xXUkcleTYFaefTkKDvLc3PLfDho6F2PUStkTlHqjKC1nsKBAv/ZRztQm5uzqQ64DAqrj26s0BkK+q0XAC9wznOuoza1wgVrnwvZAYr/TUEdmnQsLaA6T9yPNzXnynuplZaFk5Q6xbT4EbwFFBp+obXzyGJZpyjqbPI4uDc5d8bNnK2oDtq61vGmi9W37iQFne9lelH8AgV1cNIKphscrdRJZsO3eJ1OVL9p2KyTlHQyZTpReJOSOtps4UNepw/V75lr1llK+gR5+pB5j5I6PNjIo+7TBfcHFph1mpI+SpkuFN6rpI43W/Sg+/Sg+j3zzDpPSe+mTA8Kb1ZUF1qYfYfX6UD1G4eDdYOiTiBPBwpHKao7Q7zEc/Mb4++K6tKonSF7s/MMW3ePgl51F2Rvbp7h9uMV1L1Biz5wH2RvZp7hjnfMU1A3R2nkQ/dC9uZVM9x26kIpqrstSUvedxdkb1Ze4PZT50vR1PWWpEXvuxdKkypw2ynzpWTqYhtHUpCWfvh+GvUdp86Tmdq0blBoYVrvZQMyadlp2RuS+9Pvni8zzXjN+rIWQV0YFslahKFrrnrtHEn6O6UZFT9PQZr7phuvGwwtTGtYx0WdvKOiJCWtgJXvXia9idyQOEFa8323wgolSYo6+FTFzjvw7oUWJJnNXJnhgdM3WvA43oScB4Y3Pv0hyCtnmkkKWm/Vrp1nmvXMH5VMUtKpjBV46qybqE2o8o8vPA1ljJOVJFkcvuzRQVmnKeg3nK4kyWz+fV4906izV797rpmkpO/yI0V1fNL7Km9WkpT0LjJ48cZUHAqnKEka0LuoJyt1XtSuFA5QlMzm3OGVhl399tlmUtLRFLZT7DzTvAe8PrqZopR0IqVpFU5UkqJe+FTh7lmyzlPQrxjlmrnBZGHgai/NqnBZCqagpbcyys8V1IVJp5ALv1Q0RR1M49pLURbj3yiZtyl1Q9C2OJnTlKSo31CaVOHHirKkr5NxtlbsBtPMu6hkTlBSsOeMFm9OXp9Yz4KS3kimcvuwrBsU9SMyXkZ3UFTUR8nNqXCKoqL2KsXJ/FBRXZn0WjJU7lpLwcLQdV6bUuHyFBW10YNeIfNqpe4IWp5xKPxzMFrU3pSG5MV3UrQw6woKOKMbKXSHLFxJBTLfVFLUmeRmlPmsoiX9hAxULjFTlyZ9iQyQOVXJwpxbvDShwjXD0ZI+SgbI/I9St0QdTFnNMwcrRu0K2ZuOj1G2Vkw6huyrVQ5Q7BbT4lU4QPVVz1GMeuMoFG8ynuHZExSjnvdkdQDnsSWyblHQHymrUbh2XghBW35tFWRvKrXAw1/ZXCHYgpuorF74q4K6Nukd5BZkzlMKQVrv0w9C8SZSC9zx/rWlEKJ+S6Fl5gNK3RO0tXsrMqdJMURpzQ/fA7V5VFh5ykIphiR9kUxrZ0fF7jEN3UptReHr8xXNkrT43XfhTcO57g1zpWQWtf4vKbSu3DlD1j2K+h55HCo37idFWZIWnkFtFoVPDUvJFKXjHqQwbuYHiuripOPaIcOZC5S0+vpj7k3CeWpEkixp4TlQaOckpW4K2mgUH49auWl/BR1zgnQxpUkULpCO3V+m/W6iOOM7Y8sVuklml1LbgAynz9Le/G7j95KbROZNz/sTO2n2Z6HQbuWKYNZVSaeR26JmPqR59/DIP/Emgf/nWVbO0GfIlbYzX1RSV0ftR22PUi6LOq/QPGv5oYZvLoX2Cwcpdpdp/oN4e87opjqZsdo06hhv1o447TuPLpJ1l4J+TWmPwqu1vTuN0+vWeh95AoXfKqjLk04hTyDzI826k9o0KrcM6c+UCWTertRtQS9wn0Dlztn6MblpZM7VyCp8Au4vVOg20+DN1PZwdtGbm8hr7XAq7VduGZJ1m6K+Q55A5v3apnrT8LHN9SXyBDLfVlTXJx1PmUDhLxq+zWuzqH5liFdQJ1A4Vqn7gpbn4u05j6+pc8nNIvNFbZGZoJexjRW6T2YXMtoehWNs6YVem0Tlyvn2OvIExrjITD0w2PILKd5W5kzp/eQmkfm89JMJeOFfG1roBTLN+BqUdirXDthB1CZRWGHz78fbKXDGsEy9MUgvfYTcBuTnaO0n8ebgPLOh9qTSZuaxY6WgXmlJm11I8fEyr1G4kNocKhdHfZQ8nhf+s7miqYcmDX8NShs/lL5Ebg6ZL8guoIxT4ItDSuqtQXrJo+RWzt1z9DJKcygcqbWfxFtlHl4hBfVaS9rsIoqvRmUvbfws3hScJ9fVMRRW98J/NlU09eCkGWeCr5b5hNLl1KZQ+G/QWeTVHL46pKTeHKTXPIMDhX+ZvkpuCpkvafA6KuA89kopqFdb0o4Pu4Pz1Hp6CaUpFF6i51d3cH/geUqmHj6oM8hA4aXaZBRvBs6zG+tNZCDzTQ2qp8dwOBXInK2BK6nNoHJJ1M8oQOGYkHrZ3AHTksdwqNwwpLPJzSDzZS24Hwfn8REFWa8yzRtW0B8ogNcX6jhKMyi8WPtQgcKfFdS7Wia9nQxkTtZmY3gTcJ7ZUJ8kA5l3KkmyHmVaNKSo5xYHCudp4GpqEyhcFOzfFMDrVgqSFGKPWu/VIVi8lgqVe+frDHITyJym9Z/GoXL9gEnSrANST1LQ6zfRgL7kGajsZW9vCsfZCgqQ/StKUtBOJyr0JNOchUranwpkPqS/UZpA4Rf6ChmoHKgomRYtlPWklqb5D+FQ+PVmOE3QfWzjf1HBeXiBTL3dJAWdRwHnrl9QGwGVnz2AQ+E8BUkys95kapnstWQaaeZ1liSZqUeH0EovobTw5uAtCi9Xkiz0LIstgv4wTuMsnK8g2YB69qBJitqmOg3VfXtFDQ71rjQsKenllKZSOM7C0KLYuzRnWAracBRvKJTNNXezuerhadGgZLqY2kwqV2rhtuuppw8tmBGjTiM3k8xX19xn89jbNLxgzgztR20mzgf3fP6gev3QGsuGltyPNxHn0UPWier9Q+ttvcFvvDSRwnmDkmS9TrbODt+iNpPjlCRTH4x7Po03D+eZdRUkrZ16mc2SZKY/U5pH4Z8yBW19rFnvMlv+QpkG7J3k5pH5iJJs1inrqodJGpYUtbV783B2UjStuaZMvdwkyTS4kto0KrcPyyTJ1Aejvk1uGpnvKkqSqR8mvZTSNAovVVqtP5rWegpvFs5Ta8n6h0znU5pF4XyZ+mjS+8nNIvMBpX4StY17s3C2U+wnpsFbqE2isnJI1k8U9a0y1iTGyrcU1WeOoJbmUCpH9RuFwQ9nsjcDL+T3Dwb13+3+C7UJVPj3durHSQMfGiP3Pc+MvT8p9SNFafuL8drfqnPhtlJUf7ak4dMg97NM/sigkqlvR2mPK/Har6pzyfZSUD+3pJmnQ+5PGf/MkJKpz0dp76uptf9U56rdpaj+b0mzPw+532Q4fbaSqRFG6YAbqLWf1Mp1e0tRTdGS5n0Ncv/I8KW5SqYGGaVDb6PUCbj3CvcJ1MrKA6SoZmlRS86B3B7U3lCZYIbvLFY0Nc4oveQ2io/n3DNG7gWZx27Dx6uVW4+WopqoRS3+NuRxKhdsczXFu80LF215EXWcDGcvUjQ11CituJPiLXCWz/4mlO4qcNbw5jgta+HWw6So5mpRy74PpUXms9KKeynePZ554CXSFzy3yPCtxYqmRpukV9xLcaCycjhp7Z9D7Zbq/GZ9pZl3UIFaufMoKarpWtSa50ABKntrSHrzU9TuqJT3SUM6lAJk+O6IoqkBJ+kl91Aqme8oWtCLrsS7wbl2V4UQ9VPP1MptR0hRzdii1vwhFOfBBTINaOF9Xjuv+k1zlRS01pN4hrMXK5oac5Recgd1jJdakgb1dXLnZT6uISnpzYxVbj9CimrSFrX0u5D/qCBF24Paec62FiWLV2T47oiiqWFH6fCVPLvcgkxDt1I7rXLjgEnRdnbuOEqKat4WtehMvqQoJX3dc6dl/5KSFHUu316qaGrkUVpx+doyRR1A7bTK/ooK2vDml0tRTd2i1txQJtOsu6md5dw3VybTZusqmhp8VMuo7/lYZ43VHyuqZVSzN2th+0PppAKHWwsLmh4GHf8UuXMyT52goOll0NbXkjslc/WLFDTdTFr4M2rthFr50XwlTT+j9CEoU1fgvVLUdNSCDn2QPFWZBw9RNPXOgdQgpKTlF5J9Krzw7+VK6qXz5jQKJc38Nl4nr8IZw4rqpXFkiTUKBektmdsnqzD2eimopy5Ytmxes5BF7XL71c/4ZPiz96/cUcnUS8P8ZSMjy+Zao5CS1jvyMvLEMv86Yi0l9dI0a/GykZGRkTUWzYiNQkHa+gHKRAr3biEF9dRZS9cYabnGkhnNQjag599Laa9w91YaMPXaWSPLRkaWLZ2h5pm01Z2Udgp3b66kHjw4MjKyNKmJJm26kjJe4e4tlNSTZywbGVIzTdrwZkqrwl2bK6lHL16gphq1wS2U1Qq3baaoXj1zuLEoaqMbyZC5cUNF9WxTg41a5xpy5tp1FDU9j1rjCrhqTUVN16OWXH75iKKm70Hz5yloOm+SaXpvpv/3///5CQBWUDgg2jsAAPCiAJ0BKgABAAE+PRqKQyIhoRc8PUwgA8SyN3C3LwAM2oJt6+W/6T8wPY2sL+K/tv679m3Tb1B+ufpZ9Bf9v/A/mR83f+L6lv077Av6v/9P/Df5rsbfvB+QHwN/bj9zPec/6v7Qe7n+7/kn8AX9b/wP//9sX/r+xz+6PsI/uh6cP7b/+z5Ov7L/xv3F/83yH/sV/+/YA/7fqAf9T1APVn6Afw38Ufc/39/ffA/8e+gfx398/xX/F/u3xzfTX+Z3lfRP5T/iehv8p+9/67/G+jf/V8HfkF/r+oL+Vf0j/W+nR9p2be7/730CPc77J/yf8P+V3qB/5/ol9jf+p7gP9D/sv/E9f/9v4Kflv/Z/1v5R/YH/Pf73/6f9L+Y30z/1f/z/03+v/d72rfon+X/8/+i/1fyD/zb+x/8n+9/vl/oP//9XP/790H7gf/r3Xv2q/56MIpCAkuwkICS6Q92pjbbn78oK7CMe9bd84ha16HCUiCaj0HBcQVgsSBl+QiWzZIzopgeGf7uuOA69sNs7yGgj9i7tzWVzbapcuUb6GO8aJeMU8CXglAnNBiguApGO3oRIMRRyiTrUzUTzrxSPPbYn81JwyOfJXO0zWIDlUMj1OSUn1G9wFpbKe9VZPTR4YWfGy7D3/Vi+BO3b6S9fWf6v3D//xoUjYkkqbHNPLSH8IooiKPyXMcMTzPlvutNcmgd+yPKDu8O8KulRfqVBHlIg59xgsy2qjzMT3HJBPYh2q6Inh2X/4VXgOozX/bKOkqS+cRKhtFlaNHHpimhqRzHWVqX6b56nAQxTxnINLI182BxjddqnXS7ClEJWkzDW5pMsfwsfjhf6hjGJ+sPysi/Q9Rtj+9cilauOTedVdnFQmJkbdqgwcVULyjxmtjXHFQNjwg0HyFsaEUljFYLFYnANWl0QpazEh2JfEbmNNcvU9PrxstJU9I50Wxphj/qliKCE1bIHxW7HARdSzohVUmJbqjbisuVDPDUVRnqwP2jSvKavS+vvgo07Mxr8DKUASsUjOlyRUL8cq2s7sOiB2RuR6n5tRUI2cJ7IFdTs4L6Q649Bmll9NTBegDqORjSBSd8geJESteU1+QDKdhJrp684OXZzKM+ENioGawb9M87MfF6pFh8C1Nim1LBmvpiiVwM6r3whyTvVe/P5tdPXbWyZDvawVW6Abw3zsrd9JSGwBk9uyydIZHlpAOqWdZtMH1XEcyPDUt/Y2cGefNw23C0Xf+TvTAEu0MQl+GnJ8yTKlcZ21ZgsBRc7mQXhIr9uqr5uXnKJgrkWZ9FWf7+xWsiOXA/h8VtPBFco17fv4RS91gz2GvfoONx79SYyBeumOIM3B91KlkDWjbrsyKE/NRdIqq0yqGm3osHkDNW4d1uOSgAZpiZkoToG0dPX6tKqVxqAcWfi1Kcv4ZrK/vmumttacXRlvXDrzka+3+6GVTgebvqqPbQ/+n2PtLyU5fE+pDdqFZ4tMuA/wY/4mKoJ2sGmCAeqiz06e153vcmYhrlGrvY4EcxnXa/SIqyu88p9+0ZJ4vLBHy8Jl+acOVQeXiE36CWwkf/JGVOkGv1AR6MGmC8Cw2yL6JJ2S5+JDDkGWnQNoaz/BNC0JjpNbvY6lFui6UzzGvXww4WTaLmthxP4NSX+PRgwX5Pwm9bgOEww/0fEkZGUvl92rVJV+H9EEinNiHFR2r6nN+3rO3tHiRSEBsQnaPsRfY1jXG4oG8b0H/pmdANoikICS7CQgJLsIaAA/vuWUBz/aXOhfE6khKR75+iUwZf/Aw1BI6ewXzG9xOZdbdzxzO6/75+h4/DgTwPNchS8hdbeXe32yCgX0QCHGvIHcIa5R+YpZ3ABc+WarSZpp3HZ3/KGX8ecq7Z8LX+6LMnV9xN4ss7oYB9HHgNOVZCuZxGfQnrBCa9RkoxgiG0qEOmTe2G5AMzCOtJ/oL4fz4+tT9nABtbb6MILp1sDhXLdpXDG122W/CA8PQs9n2bGiOxtKC5/PAIXeV8E3jyZy4lN8OxMEgpEmjB0C1zSTD68ZPThbFN77dcFUuL+S4XugJfVCWwX2wwEx5HOfL/cbIoFaZiM9ypKD162zRNFoUShKI78LBGstOfnql72T97q6I0V2noyFWE8CniqqIftzFELQKBwNEhKN+MndzqlpapYNXP7+xPySHL968I844q4c7h345t54/Znzi5mMzeRgXr4jZwSP5fJwAMMDwxvVPgOL0chjAuJ/wooK9puIUzDGqmP1toy48/rfo7xZscV3qgfBv7zKh9OTILSlNKlTL5Dbp9MNDEMfb/m0Hy9PRr6i4EsBAJzTDYJ80+gTrpduazkhcBWQCG8Of+fPSJZA1JuWB3rPWxLc9avL12RzukIQ8uxByd7NlT/wPYHSxXugcbGlTPVFZbhRlglTeX1i4O9kRnEC6CPL1DClLukw8J6VwwYIPqUTJrjKjI//6ZfNajH9dsJJQfr/M681CKb4puaSJSdKBQzPTfUBnMN7cNIfc4UKRXdkGIhxd63nCkQuy5qTCkyYqLyKrw7yynXx2chNl4h8dyx5x+tKtTqHYvNDEB5Yffr3vIe2iRtLcHX77zsakxOm5Naxk81Dubx1VPia6Mb/wTgUN9Z9UV2nr8pDVn4WPXLjEZ29eNTANpZ222uiwcXbSRDq2TnvFusctHSKOPfbF8TqftAjZkEeskpnKNf5JepbwWJ4UzaO+DpYpc1rusUZUXL5U1cGaUubBmGqlzmqrqcY93nRftQ1r2mueBomQERIOjcHRUUS4Ol+vASblcXV/ccvyAyDdZjXjma/PXGlRDf60rgef3Mkaw7cF9yinZCRIu+aS1inlwvvWsOdzNsW64lo0d4KEC12hk1kAGN0R8eF9Gvk/AdtEiciMlFhj9B0RyyONUkz5t9oVVJ8MLndRbjtw92D9m2d6fmX/YXuYYmIdDoCn/n/Jesug4bQUc9P4K4PDkgZwDz+Rl/rI4faPOwBVnF714Zf84evx0LjautOFYWq9gfpryZIwYd8wLv62Vb0BKu5tpHCLMmtRUbJD9E1F+924zoZ1fxHd3gawbHajYH8H+WGS6LinJpth/Z7OrYnXx/UXyuoNquNz+oS6EcWKdO5SM2ZAevZjiGACqaim9LxIveDQ+N6Pswpgh7wZbShU37Yo07bwK+m4hUEFJ7AwpdClC9dCweAka8heJqAdUyAJi8BHRQI+y7+F7jH4jjupRhs6SmzFovv2hkzyRPWF8OJQE7kFZLhm5oAAADlM8b9aqojIg6acymSFX4HsKVVnSaKww7xZ+PSYvJnfdiKJ4jc7yLLbjzuedrMlKUIUnN5WICtysnIk+rhdn4SGKzvCJFzXKxbPsk+thVdBd1s0lxVkMJ8l1DKh+jEtk+akwulMGTf7tqrb67iKTFifa7A8Kh5zndagH9MtBMy22RR87BzOjqhGDjLZd9PH5wjSFP7u019nXQO9TazuAcdj+azJse0/AfJAIoK23lzJgT/QTH/ITaVML6T10hheZrs94ZDksKuo3qSty+mp401oAkjNGS+X4jQz6txZcgveTFzSLMjhg7aDy1OCKAq36Jztw/nTX2WwDnp7YXm2q+iDsJhKnm5Leh1TfoqCPFQlv5DTsRs4dPfrI0KNyqQoUJ7HWObA9PU/nfCwcdX9IPIXQ4iby87RqxpQs0AiOY2HL2hADNBGgokIgfdxDgc9yWr/n0sjuvgg3JRqHMLy/c4k7aLNqEXRGlkQOxwuuEvIHlAzQGkBYCUsepMFYJbFfVfvDmcYuhrjZtvPL3AiOA79Z2QGh9qdwotLWZqFf6v+bCpp+DBpW+OoOv3CjEYChVWt6sBazRIkYPdIFAov2YyUTyaW+3vDqwVlKj+csyRVSeqsDgF9mGnWHRDW0IQhER3S3rTDd4HHMoaDQirEPLpp+VL5z8YrsHO2N/dsb/0/+hlmuAbPBdLb9LcCmHNqBdr3+6RrmrtfWEwtmObRoRKriiS5wt18DPlQ3KDMS91xDGyyIMrZgOvCgburOPWL0REs0Qu+3pmxfqxw8pRddZUrRPpgRYY7YAgcX2OuC3MzfP1zhQAdGTlApFaAuSVztDFqrPmTY8JvfWOP1erSq8yLINN1wC+yHwErFxbrlyqine6R733SL9DgRdVCEFIcRrLj1UTXGHz3mWWhxoDe5E1ueXMJrZBPDwrHKiw+YK9B57cDRw7zNrqOQ7NJWmN8/NAis5BsC/DDNG6iADYcy5TG9ARZ+10CFSJEnUNNXZlJm1H8Bu1FVm2eUPbc364ZFoV+yDJ/vWjMfJR31879fyLJ8GB7+3+TNo6PxgKmGYoV6N8KutBQjke0Wsk/Et8nB5LKsm00/jJsY6/lCckwdlox7hLPlRt5YGgIBVkOueN6z0/aA2/wWyaOowiePuo0M2TzZnI8+Gu2rGPNl0Ey8zHmt9FALLfGhSd2ujOH+WQPiN1Bz2T3am3s9Kmvf/U3wcyN+HyrCL4bjg7kbAiGeYsr/sXaleaa0yKjOlOUghD36B/iHklgHB8wBz/smqP32N8uk6bisMm7PVXpGECjKm2ij40tPUATPFjAtWDP98dqgw7UwVHNE/fRrOl9x/bKc3+dHObqR3o53r11aFo9ooJInrRRE1gNFLdcxx+S2ZsbT4C2712blvlo/U4Butg6wmij/krhiVmEwdpNj5im6r+2ysBONYcCuJHOy2MlPPn9JzQirW8ZONZ8nIogHTzCP7jh1xo6wguvopiugIXqbeyLitMspzWMffyeZVRTpygT24utWUIyQlDmNi6GKQXyzWz2DKZ80YGoSEO2DGtGQvgrAI6AijJXR1LIxQXwjNk4H5y0pCre3fkeF8/Ip2JrRQ68Pg2lH8rfdwLneU8MDlYasg+sNXjAtkk5EfRqa6z3/2x2bfY6Nj9t7p1B1Izbxbgqnw95Efanesey2WwEtlpaqFM0Voy5VrTbwn0nAKB6zjN0D5BOBxNf4ekyOhHQK7awPc/kUmPt1DFr0cfl+eLjlLrHDjQjemYUCOTIjz2HKMb+twUMrxLLpU9VAEfYBPTItzrkSP2J+LvzUI3vxU82+jQwWBuUcYMXuwCzsNC/EbeeOBRRlyQK//oY/RCU38YYFg3CrHuo+R24LLtZ2m/RImIFN8RGpXVcqI737bb+h7qKiYLSwSKzY4Hv+RbkUzCsNq2Pg4lEYB5DT4CyLF4Kxc+VlLdsWuDikGvmVxYZASrv6XWx7z+EbDUGIG8jGoiWHZnkO0vWw/QulAnTlCWfzbSeZz4MNH6vtwFCaHzPa8+d1ABifRz4BG1BdOhntmUo9X/ovw9vBz5oCJvbQ8KKXDZHoaRDQHPOQkf6R/Pel89icGIVMiBU4/rkOsTfAy4OmMd3dcqkJj/oJoP/cdh7qim6wqGEJFLLO+rwFGe/NKABxsN7ZWqE5ZWH3CX60A3SfNP2oZP5y0DNoVjeB8CKsQS6qlfjYhDAwLyGEraEnr4fPQRZrNjFurKO91eeC6XrE5Oi3qrdc4fGBv1pg3BUzA9s6Tg90B58GQ55jGvBfn92CCeRBcQuYazlwMQ1VwqJlwa9zmviGwb9b07iNVHTNH97DHdBo/MPV+76NbmEsnZqgMSIBNny96zcHcku5MHwFCMh2h8VX9F/+gBB+q8ZCzJ26ypEkmM3aDVRpHaAjtY0WXapFbRgG5v8f6iP3mD3gLp0SBCo0Y0TYSdsHwI39c/EBeK3ySWeEUaOmRtnITwxB+jOc5bGpARurcQA2n68FHkX3YA5C8D7C4awsAlAaL35ry7ryymmjwdh3+LjU9kFFd5H431GrDrZcgL2kOPtwK8ILwzl9BZg2iVfR5Hj/Lnm8Qr9O2710nkL+2HgckhX+m8OO+BPrM5y2SSt9g63Z30yZFOLXvvZxeoN6kgRh4Qd3KyDgCmNjHPgci5fNOt6ztxPuoI56tu/0QG7WJhDexewrIDZxpBs/JBFNr0ID5Q93+PSyPjojsRswzSYJuKcW92LDS4Cnh/E5J3Gx4FwW8ADKB5d3zDlstuUUS7X6+LPYlOCWWRu+e8KEneL5SMDzhhCRx57zWQIjeVw/e/BUCDrJOvzXHBGWiD3FeyXejxWD9XSUZfvKwLhXJOgZ2yPn1YdzCEDqP1T1qILBQjAyQ1kCA/zU38AAicuvZwnSI8p/vOT2M9o+ysdjycKTgFo4x1LH5f654OZZ+jz0nmyy+C4xOnLlw+tebS8wvPK6ghZdoJVE6O5ajKGkOuj7xRQsEVXiI0+TnKMkTIbVLhrpZqKo0StjPLijEktUd+4lYcuAmtjc+8zmMkZ30r32n/tJw28zdt5cDm9PYxiF/oVYb7CULZNqLD4nZp48hxoclR+zlbFGQQbNMOkWMtfqTSSTeOSi2JqsTdVrqg1Lm+gCjb6uev/957ZCO6BZoO8VsGD2mzDcysn3u+xsghvVlI5uylrnPd62G82/nj4YCHnkGA4rZ/bZ31eMKO32PcgB25aJRfAorpRw+MXQWHW3To4Edw1QSsOKJmDdfxNMXcLMFv3S7sARx59ELG9ykW8H/wtsLLApDNS3ct11JepvgkT2y6Nhq5n1GMYkG2kPC1U9VcfevOq/VHiNS99dRn4Lf0AcPMfNNUQIBaLBAl6z9Ljt5wf4O/1GaHGsf/6VH+H3EHHtzMAWTL/8/pJSqlNWUOYviQQzJphZ8co1kPXpy97VKpDFTCQx8RR0LaftNSTVMAKbAjOPazEk1tFnNAhxLKyQkO1jijwdmpAIGOOoJiHnOVUtfzAnoV0RhubOrw/QckX9LMtv+1QkOC9+ChpMKh98uEcw7mJ1T0GXxWzpdFk7NdjBAc97UQlmwHzAo677R3hSM0Sotdb7E0RoeViLw0/+emiVGN42Urrd9neaoNxjF6P1ciQuMBVZq7oefb+XUjhU66dG/ans/Z7V/MYDZZrUvrfzkEzMMUJ1KFOvPOTyHpViotPwWRXBVNuZVmdpqXDsJpm6EF+HCeM2v4E3W7um3K4TPeHRXEEian9TVDuvxxeIbQ4d5aRSD5S4pk4vIF9LJNNPUsODiuOPab7sLmCbIsHJKcz/BmTgpcpAKiuoBn95srtJeyMh5/9TM66h2+IEt/AjtSx5blmQLOrKBnwQNvxeUwIv+bZbPwwBrOSGVPxi3tRMBURTbzgFgy9CmqSNz8LS+bUJw0EYb7z08Bmhuqqu4TUvnz81vDhdN3t2UznYUn9YNxe1JQJEOGZNpIO1Kqh9BH5vxddefRszVk6M4kA3sLFtni0Sf3thHxGIeUMyYB2QIb1uiNLRg19U34rB8fBIU+E469yrtlUwAd+8Jo7DsZmzn6QPNboNOw/KDE9TQTjSUOo+KtINMA9adC6rQ3qf/7U45ExbW7N+jcI2BYACvk+wgYrLAAVdWN6EDyPmG/GaQB8YME9s64bc5NODDYh/KbZVqpTkdzvf/1tVXnjhKhHXXDj2EE4MJ7bEav0vEKmtvrLOH82I/9jyMEpN+u9ZTjfZZb8I4jMiQpIdU5Vc/YsUVe1vIqWXvO/oa37kHVCKUkk/1+271hUJZnMLMWRA+Ik16JPAyC5NCrWXwC7UWBI2Wr0BdPwwWRZ7htf9F9ymLrekpah50NL1JVvTn49tEhwNfpHHcyVVh7PgAXsCdFu1YB5IZ3yVpSB6RSx8wKCYOHC11kG9I+SRuKTMPbFyWAhPiAVGke78c5kTekDM1YMDUm57QYIJGXv5V5ZeMM39plyy5G+zdy8DG1QLjODFNXDwWQn7WApYEP13cvftEP8p/QkIRcqxOCRT+13EDAIdxvTEkyVrIi6fWRPSwqS5YM4cpQhmyRqTXLdqExCrmgjcS2o4KTzc4fd6oBZdz5i5RVxVjw6mgqTBoseP6B3XeQn4v2efPPW2JCGjzUaGLZ8+aXJpmsdbNfM5k38EyjeJhWs4CagXiwXHx6p72l1RD1k2pD+cSo3kehrlgMffazhk9eOiTwCYkdW/sbvwIuxpefmYC/iOdiyQySu7jXAazy2L7voac4KFRhjW2r5XjEY1+PksT0gsBLRGemF8/9o5D1hWEvtmLXwpNEWPOmDxYnDzm5E+PYwaXAHhWFm14nwJnSw4bAg829uINHca3qxJ1tCgtLrluQN9f5KZLbXee9mNpvoY+QR2TL5bKzAJ1nr19jUMnBuP+qDUdL3Ye8EE65ytlq8a+KeQ88sp8phOBE7H4dP4zYFG2mZp7dQsAvX5hpGIYBHkbhFwVoJwq8MnnjFwl6dkTtyiqIW1YojotaIIJOBsJVHM2tRivyswTsa7rh2wwKB2h8NZmyE1MeajzBDz7nsBxrDTGhjYObX/gydpKmP6mPgoEOPaKHZVuqaK3ZMFxlGET1ZJlH/5Po6UhMDzEi9syz+t5JFFZkoyMmoLDL0x6QgvNTa++hZti7m+5scn9sNikMzWkSogCZbdmhYIzb4uYsG9Lu+AvVmo1tpgOi/f7LVG+y6fQmHsPYf2YoiVGLc67Jm+WsAOvQRLXdRcCPYsbia76vUv1dx4JFijXeG+Im9Y99cilK/Orko8lQP6CqRKmKUxa94ImkXJU97KYIyTWd6dKJ1wQTR2MI/nd8sVzbl7QEofVzItt3UwzHvQopcOCNx4wyw6TFFscrCwsJhgPgqu1+AK2GOJOYDuVg34xSoWGvn3Mow1gRMwIl10LqoEY7xnpy1c5tq85duHUtRBnRpy9HNnZxNIgu49ZRGl+5bA3UJNs6SyR1eOlubcMNRtkaQmSO2HmXbqZVTq5S/KWbO4dghXQFafNDPdF5IGA5v7Dah/OrGN5bgPnCyd5jy3g0496s+KXYqVnnVUbhtWTprgXKpwfJCmk6odBF9pvKgugADh+/w1sIKF8AIXOoxMc4YDMt9deS+B2QRPD2ZuaqT8uk4RuHpwEJ3rSKyZ1Gm5imY0UT5v+X+tOnUuxACe1/5uMtmn+3un82L/c0Rps9J5udaTt1MCIZQN5ueczhA6FwOMeEwgPSzVxUJyW2ANDyU5GocWPEchxy3MEKXZRAEZIffwT3MZoDOXP18mNplcYsLCAt0gu8KOj2ZuwYfeyzAm/qnmNdS1JxAexrJT3viYFDfxGjQXSJH5SstEbr+6TEKxGLe9S8azVlVGHHSgrnGA000hL9jUEslrjKHOlcs/AA36BR9p83lZEef+Lqbr/Z5hXyQ8FRuG+6HWtNxR30LZdnDapGbqsv9VxJnS9egZgRrjISdHQSKgBFYErSAp8mNvMHHd8PktSmE/P9qYl68lfoeknPkZwllbKsxo8Z2Q7z2JiNrlC0bqZD/9H4j5lvPwIpg6pzkeNgxkXmhN9uynsXwrGq77A0y1POQJo+fMotoAkfpLiVzWR/l1DQyE45TQiVS4slbQ6O21N2E5G+b9n13NOGKn9HdJmShECf4/VY9OVV6elCCuKlb6Qlzo3gTb5el+yYD57QJudxiqX6s5dOVSgSskNhXzZV5TMenMGeiiAJeXn2tXzvRLRuQSYNCiG6ed/aZ/2HtR+TwoObngr5211BUxQRRUhETeQnU9ZFRp0Gbf9GYpkmaA0FgcXlspd6oyVmGleu4xRtCsZEkmEj2Z5XiL+nUEJLgKkCapnGADa+/thHwiokIFsHMFH0N3lfim+ed3ahIOvtreDRihWAl+i/IiC6to0whEsfQudjsfIMRpVO8JeGkEp/uR5BZ9FqmjBDehG3XpEvqxwGccj3SZzaLhVD2VvQhAPngKeSpt8Tec9+4bM2hX9RUF3N93Of3uen6FO2wHjSkhMkqxTvmq5nFdYTYEzV/fOUmW17Pc3YuWtWenR3JMAQdn1Q9a7yaqzzslU48Cf+nrPbFGm1m/jMBVI+I+ND3Mx/jE8MnOiqsNSKOloOL92xg8lHLN3IipY3sb+OiQ8zZLyIfilnwPSlw5uba5SGgBM9pSBdfEtZT/AaMqqqv+i9u+gtzbjsFpBdcPdlnktJcfimh1i/Ka061BIwveEimCXrQjlh8gL1tyxu8nCJlD1fPPopEp5q6GAzSUWYrqSPRhn4su0mq4jkVsPtTeYCUhwAHwL7DE/wASryCONxwLB8MTv0NrWcLgDeVdQA1qVKpMaELktkiSFaK22Yh4QT14O9OwubzH5iW/pfmqn0n7Gz2s0wPJsmuzPw1lvlRFpvb94+wu3V6YK9069xisQEoXeE27BZXuN3zx0CzisHiHh42H1U9qT2njKBfZ3BAN6QHoTZoXMuaGFrZQvRLHPeypYRruUQCGQ9kHMs79gQfITXUNeGmU/zkYQ6STKD4lLvOV+TnT9J6FXfLPn9HqCwWIE9spz4WSa6EFZmNVLYmU1Ty2eB5rV+f7stx+5apRTltzKDyjTlJTJN3Qzx4VSHQmt2R1cgF4VqrhC4FtAIJjaMgAnkxfDxPA075b4HK63MtTtFJoYCSzEo4iZnj0Kto6VC/EZ/auOxVwqdkjZ9VvWX4l/Gq43PX1EBHFEtShHZU2XcOCVepx00M+cD14m5XagwOs4MMZtgCTKEYzG9zkc2CUyrkZTYqtyEC18Dm1INHAxhA7KGorY6FFxcZ/2acRzUaYu3FMY7B90TgxeUjAJHk2IprLvRLClOrYeNWvj0Z4pNfLvCN7k0pV7HnyTczIb1Vv9Kkfh/99yh+nRO+HHL6rmkVBiYURIdccbblL9h58kfRbvvySGaUdbzjlU+T6k8sRXfjrwR8ygcuqi52bRO36NLJ6BG0NT9QeaNRpbv2NcMsnTvga9lAfYOsCMUhH90nPtl3yKgfyfCrYTfQaEIBfqVLzjT8QJqTT2K/EE3gLQ1SUnQU+NkTdzdoho9kMfSX4fBv8dXp8UlzQpWxpzge0kYOwg0TdT7aIW8qT2J6z4bVioVubXj/yq1h47ldAFfZ3so0TptZvddWfoLL03q9Wb8uP2L5KV3FENZJQvO/c/QxHQK9TEdts2NW8vkkpd67a+sJfNz4X6r7E8GkrzekJM7o4vqZE2DirMoS6vLj30eVHvkqsXm8ovzjkyp6CoMIuMJx6cgr2oWM5+DVLMXAvKY/EWfNwK/0eNEq7dpauWt+xsJF6EAp6SaF74JqZSJCaQUfOW/R9AbW1BoHvqsu2Tp+5FEIh93yikQ1fSlcSONyHC0paC2yhxpbEypZ2JvkqOM1IfhK49TvpbKqX6yrXZueRQzZBwSd/aDGMZDwX2xGDdarHjUMmtdY+qitKFXPv5jX+2GBTHqOplGWdGBi4pQdbCV+npAgSPqsjH4lDDYh3jKdsUiqjIw16fsNJ1DSl0piaxGBROD6ShQV+DO2T/mvPqYbNkjUonoBp18eFMKvDGRdYUnmMHBTe0EM0EF2Qr1be8UHNqikQLtILi73epB7X+hIHqVw76tZUJFFEB2BWK0pH++4BVGu1P4oDC0s/CpCoUdTF941WbpY7rjNffVpKzb9YsVKjHJIDnWefVLsSOOLqRyjKBTCxHpur/HeIhiAFRPfjtlTSgXgTTe2hwN11+Xzg8bykhuqlwaSNwRVnlJkPHr5ewTT3nCYPjmf3pQPCItrpvbjDaZoECGGJkzOhayZ6sKVyEJXaJtUceZoEY444nqxJalRNiZ/Y8sopcYY3Xx8jsg682H6FpRr2Fh+fJMy/+uG7BpcpgHCn98rHzYD+Dd+j1U8d31b/ey9aSZCBHvpoky3AyNYXFvFz96+sxjn6otcr9JqEscpseXT/5+D9t2RwA7hx76645AQAotnKy4WkwNW3pWelbACgODDm6muuPyGho5fUCt3O0R5jGZ9pvkveGKxMUbgYazCuhG8Eom6yQmse1WRihjQnscaEtK/b1TtZ5gdg66SM2xFG15ApTD/qKx3Yu07oRRiPgXEYWZvPXNL7gjc4oIgnO8YJMofDQKgfKDvqDt9/upKBdVKlSQuKf+73fP9BcMkzzLApL5Pv+Ic6mRqWiceDyFhdwnDDB3aN+H/DcCkTnQQWmxMpsWUg2NAJnOgzloX3ngA5beMMqgVkqfnj4fmJaOg1weSnt9D7wJXGkfcD8OMbI8NQ9ZI4Hnbw0r/72vyO6cJVKq4Rmb104UqVbPmHFnEXiB86uFm1Ymwg0WgsqtuSfsHYKqAnqjxZRfy5dEMjQGARs1zAXVCCB09+c1zwnw0FTl1TyPKOSR7BE1Fsv7k3t7Z3DlpR4mqrsmWVRQYFn/eTJdHTfh04+PukYTcV1ySbFb5gERjpt1UTsAohsqZrj61fwCUL/tCSoi5ZV4iehBvvtOv/0AmlO9XJEu/FCvURXCkO8rgXg4hfRqQ+4LLGywovud1IZCTUU53KtAPFtNn96w6zpYvo7QxXt4zKrZX2tbuPMfD6bsQ76fvSolk7Zu8UFuL32Z7NbKVfQspPEzvqbozy3Tjas6qisP3lzCUVZNx8VSMF9IOa7tsDJBl/ZGjqMit3wblv6/ZImOWv4oDIhWfsvPdaiu53S7lCkLIYScCbG/4vkUD5t8/VukpFeNhp1gP0Mxc/oqr2teX0l0ufz7SXo/M82gGqgEikoyrPP8WLJU6ZNzRMaKkLjvLiLs/SFPxgibcnnTJxKFCMAhKFEN8VrEgYoCwq6r+jOh8yT606bfU37RTvF7dNjboMnBZEhsnrFowL0eMdLr1JizSynFyfrn9IYsl88e1ETscm+dLPgTfMSw3RRR8Z5oCnHJRhqbNUQusM/YHrWLayUFmvsuoe0gvorLYk4Pve+xq/7HP/asVw2Rb12jAgcb3H3cegYLyD/T+HSKSL+ptEe+Ypbblo97YiN/UXlQZXnDvApsVcy5/Rwoehp3LK3TsCcLiTWxlnFisa+W9W+EnCMnbVbePmST2X7UfUyeiqj92ySz3+RMAAq8jGflBfv352TaMxQlfaxSmThtm2xAtwt7emuD9geyABL4bdWZv8zaIDhK02v/MLtoCLef9TNeIFZT9ho+ITl6bvMquJECGguhHCQl/yQ/q7Nm+mEm1KEZqPusIckvPUsGzMKRuFsw6cezeyraMkOtfG/SZrSBI5I1l1VAqx9yILggqSASZQUaszoZOOaqdbODikXcV8nkSHNMwaTgfvsdO2hNWZwmZNP0WuhDg89wnVGTz0fNvJ/LroJ/oCl6QbqpPJh2oMU2B4V0RZvTrYhPMkPmmUOnersQeKc0GmIfE+cp3j4sm7cs1pFfFRjCAL6CCjgubf2kFjJ6pt78Hh8814fg8IEaBMdcKQTxMqlrGveZcOoaEaqzyu8lC81Np/w0QGkGjPhY/iIqrom37LRj+AyHdKpI5espcZTO3m9LSN5SuIjeZRwRrcFzvqfXrn4k8dzMlPuFvunqQRW47ug4q3ZqjHoSNrgFM9+D3gTQk4RKhzgX3DbQ8n6h40WzYJkofG8qJTvqyAGsvRYuYxYAb2VWSY7f3DwsYv9XcEEfv/iJiX8S4c8vd5o5z3bQJa0wIp+8YdrINlakaz2b0byOL9n6CykPOEvj3GjPgRUfw3NET0sYmw5kjG3oUjzvH9qozLUmQtROiynuReLoxowikxGVdi7xLtEBBAXzE58dABhYddDopodDa6Ft/hS+a09R1xA9d8Okd+gs5Vymm6vepS520rLfdIx3dThz061NSs41IQxlj11iI3S3rx+0Huhz2EHiAVZALMub1OW9MMxquvJqV7blUed/Jm5Wb5pxf6DEpH6pFIibT6LiRr0h9JE5R5w00aSc7QnKUaQq1GpTklH1buOHEQ/L+NCh4lItY4MHbFcvI1wj132LVpK0Ayj3SPHqvHdc5/mPGGBDT+RFYKChW/RYwzhffgFJGkdDjNLe8OOlWe6nvs/VnWvkfzGUekLGlT2Z2tQFKGLsjv3GYMxm0N3lKeaFDX6SlNfzqn+n52aCJeFjRA/3UnqYN69cCoF6iBtXcb71+EylQ4Slpj/LK+91ppVWvon2N6ShJgEvmIA5M4uiIoGGRn6Aa+MzhRqzmXFVQ2BzgcWeZReJkCEBJ1dIXI2+SZHcR5GysuVXcU0Q5Ghp+BtLfDLQmfVYnWMnGHP4AA+V1OrnAMugJKwZ3rAiHmHDlUR58QwTn7HaOrtda4jn85htOom+LiAGiv1k4f1iNn8MqaVdln7GJAdP2OnwU74Fny1e2wxEhV6SpjK46GoMldLRlCNGU1u2cu/FMs27jex6hnTWSQkjYFTHHODGM2MIRYhfc8NwNqnnoxe7d95vRNP+7NUpgt3aD03EHsdJtgv7sicYl6IVrj8f6Y+5N//huY/c5hUw1L845/6xVJzd0YFyAtHmZ38pZWx3iJbIFr4INqnTK+BAg11dWf6wwA7vStXsdLrjgw5jFnOVfxAAXksAQyqQMHKYk3WmBBp4xqn9g0gBgUuLduCR9XqaTtwypQENEcDAa0ABCbpMfntJ25otI9YAbK1zPW/YioR4AEue5yq4s9PqDAMcuo2hyD6JNOuCrE4nIrOZvsFTXisXFnxt/t3TANxxVuoMP8rIihb342XaiHGt3NZmHN2/P8Xg7jOGKoG+Ni1DgSOZreRHnLN5d5ca1AUlgDGA27DUj0P5tXLH8zAg7NUsBuagO+AMgH8QY7hSNeqOTiSV4qiBaaADm3AD+cgXNTBX1M9Xe/pOBVuQ7Cwn02iMhK7EU3GD4xt++wIVTRdpLX6St69qNX1jBITburVdf6Y4n7dyUWCGdlD6FLsOxuyWYYotS3HzBzsfbQzkYKjKtdgrMnbgxPTFVVMni57LWxBatvY5KILOqMpGkHrs2cRhl43ryVxr+AyrUpxJvIngXoY5RBYBsdhsgNoOfaAtcz1cyXMhuJYTuRwX4g2BTAe5hA8cYBBKbTo2pT5V5ZZGSHUxTuAqpo1YuuwUmd6upYeTmx3Pk5DmJOIl95Hrv95gXsyYnRT+5gZTVymVfPJwNLMcqo/uJfj4WCZQZtLzU6/Tgr7h7ZjEP9/1X1YBTECyaiqcrpc617zSJiNCEfAZptHz6QtLg3fXfZmDlxabtdlEqxidKf7qF4ngod0/ZWSzX+UDJBsTR0WjQpJs9597VU+wP7Kcmx4EAyjKzEcSUSHPJcNGCJgXOcPmf9yIA/H1kg2YwW7DUkrp2nq6hE4DLVMJOTrovnv8DE1d2yhAUzcHwGhkYB0rfgQ7vVi/EFz1Ej/nws0uLSArfjUeqWNdyYtPXsat0XNi09XEnHgN6URBS4KcVI6OwbVAKB2lhvOFcWiPoGn39TsAniCB+W0oRfuAo/Xy/hWNu7AkM37xAQySXSOuYlGjc0JHH+u7Jf9PrpEbJHU+ZiM+/EzuOdwtf6TZSvjrj123USZWLi1HcZdAo2C9fETEvUC6c38bj3zQVnCDYpSwEpZt16A5eXqvw50VLhO4HYBOqKB2R6SplHxeSW3yvxFRCN50bVl8byt1O0xN5Y27uORrIr6RRs5tEBpPijZ+LFrzTFc5g5XAqbtjeRldmrG29GGdnGIxbSHldu5FmD9UwySQ195crSXq3IvzIHXA48plmCfgSAg99oWPOzCjXtceQslrHCHRmAQK4L6DtTCRNfD1yei0qVVrj5hMaJN/IrB74Iu6Q030iBNgXHkFUoyIXk3tdeAtofNZhrCuY9HN/vM4wIPdYL2Nl4du2KjH0FMIlWVEqEnNNAoV/sc8zR8Mvi1BnFd5wI0+WRmN2EuPqXPZUiaHxwwCYRmNP9lcK2T4Xv+wdBfcP/vc23H2C4M/vctDQc0/5R8bmmxscofgDpAn2m+URU9KqnoyCHHB8FIfmgles8Nrr6K+gLqS+E1TXtGitm/IS8TqVXVxM4eZxUQHPYuBMpAEbassCOXYR0Xzm68ln2zOtIWi4kIVCgKKvC09LSytFDRby7L55qJ+DI58m0omRJ1Rfilx31WxGL3nkFRqbbb9xhvHHOxd0timhDQ2P3v14lxlxmpSACzDWFUA+o80MMSW6kQQ5LTyn8GtViTJnwvvT1UbH2WqXyLiNmqozEC277tIKnkFcov7FnnD2J4p9VTbrDV/01uf4wXahAggOlSRmeAPnoYxN2B+tAfvWTgLX30SOIqprTKBHeNI9GXRpvIkql46pWCbaNNP3WMs3ekGFt0QiPti1+3yf2AZZ5/kvMc+TP1Ntq695tPncldiPfrXLOs4Vh9nSpX5AA5itU3cGtZNjeLAvhwivYi6a0m1fMiyblDGXvm8gXoedaEFbMUtnDmSCEk4WUokgytMo8bRzRVQIRbm/a2Ow2NNnpYxIkj74YVCjJLZGx9pSHmGP7MzeO/kOnHWT52BllR+bbfmZAeL/QnA6Ke5B1EaWOWils0fJzn+EuGkjnRxCm08c2oaKIKDxXd2ygw9IlSsxjShdJfTgNl9Q/HHVPF5cPQ4o1V5bloClN7gvQURaJyyiHKgTd/EE+0MKOi2l262Qeat6LwBaAVC0JYJjk0JFnRzPYIpLWlEydcKi77KQ17k+6ejW7cJ4HPazi4gO9JQyEZHNPWhwKC2GPTpI8jgOi77EEJfnx2pg2QtQctd3xO9kezugTaADp8DgcsIGz7YLj27CFRfcDyi3C/qHUnRsW6eqRld+gSRVtJRNmtqK+5Zm/h0t1ls7fpfVCdAQ9W+ydDB624XcfRi3U+R9ofcgNyKdPUj1pLcX4TFG9QI65aStDVFQgNLmfPiiZZ+SZkzqBMzq+ITwi5oIfEZE/BrwEpC8WfDaW1o5txQ2MsKX5QUYmF0EosAzcPfcRwLj3i19EypuymxDoiIZorKpXXJYuJZaos5Z98SXwb9OqA1Esjs9pTq1MHKhtG3hE7IRfbDQT68WPmdkbSZX58D3B4pS8FjSyyqmaaC93pYuozVoTFtYoDxDy++0PgC+WKHI7O4MDffzHbN/Nex2XU4Ybla2Ouza1uphcA++rq77Ao+7FJgNKTwgkVk3b/4UJL2s6UGeDNwRiIFBQSuo62rYbxg52QI+HD9HGanu1Aus6qSxv6CxFQ8g9Q1DDy1wbNZtAs2A3R+ibM4WDwxnvJ0a87rfYlUMdtbdhRQ27/g4m7BNfQclM/yZKIiBdF6Qov/tBSkGQfVZfiVVOg4mm51TR4Ark7KuE229lztQc4AUkhWHhxTUfEHB9tC5+hwpsvue0DNY4fYOJVfL7afTUL8IbsuIFRvnAr7VRtgQXuFTFqoy1oZYDlRu46/NRbWDE8D+6thLumxR5MLukDYOctB84MzqO4FKyHZ+mqpXNK4eqPU0R/Jvn40cApTxJKwxaJR2EafbSWlcogNzHo0/AkaKs7qZAmXyLhTIUtpKRhjcr12CxNgSwap1LC2LBARYXiNOtYrQp1F7yXXiDqSs3dSsNKNOUplJPq3ysvRLCs47wVVXMz3xCFxsaACMFF0fL4ZajkYTTBwBt4bLObu9xcChCp2WImeI3XXJSyWm0JCcsswwDzw/GDxhPPJ9NmnoQ3+CDy28wuEOuaRDuQobOVf81AwGfB093HpfoWSzV9gwGVc7Def6xJCFY2PmYiAb0OH3gBWydeGyy6cCNR7d5dN3R8SYk3gZWTieN7y4rWEcZJ6ttOGPuzVs2kdkynA/RyNLQH70UgFQFEruPIeAkCSywwMMfEQkK+xBbQsi0YmYd3QxNNUJ1z0JMQ+ssw+DkAKKawvjeW9+oMhuis2/F1OXwHcbslSeNgbSGQxjcmdKsZx2ZgvXQDp093LcCVhc5Tfeqy7lXeEk7DePM9c0iLukgGDMhxLtP3Miykz1XZMgSnCs9eybUN5tgFEUT7pIRBelVPuEynum8NFxn6BD6AbX43t5MMWEhW9RkkDOB4ebfBuxPDpbtriTRsdSouhRLIQrUM+eQDz8FgMO0KLeOBMSGFz8flJw5dFRNUjOr367hsJGYxIoWgPcy0EC896CvJAjLTV1zu5OkxgPB0LOPjZjChsNu4+LuDEmW3d/02pgOjflQ0DiT9A+Lb7qQRehiyE2jR2C0LEerZHB1srnVvLS7d9GO/pd41tUvb2JPtGcMj4c37F1UJxqh/kFhbeCeMTLbxIgKP0TXuPnNgNgx1gUokZns9L+oBeIqUB6X6TGdFwo/B9djJMpdRK2adprdTP3oVRSjQfIiHjLsGvr8b99ziUnk3zoTu+cq9whMHyQD6gcTFlEhsRyYYzwNTvhktXlPvpIVatH+PIEuOJvMpoXKTpsHjBX4WlFnysyj6o1bpJEulmmkfF1XI0p4DJudSJeVq9Wro4uXl6yq5vk2OxVtQqWGqFQ9n9ZFrqhpqa2/PTPUiwWkEb+FFekfDFHZn1uMboixulzCTH8Hx/UJX/onwHMW9AumG7HtYBwg8KeRK0qMiWirsRa6OYaMuCu4ybapISO5m444fxre05Xcw/aMH5qvGc5KTgvp3qRoMT1yoLKfnEmEJEzsnCFptDcycqpirF+2ZpfxvJ3tyB88AosJfQcNWaVQgLBkS+9Wx1/KkRRO3GsLmF5sfJirbdN9TbJY1blmeUJLx+i6Sw4pXMFXTz2tDuASTMZbqyMO6tqAIyYVO/294W7enTNHL9Ppn1kFR8M7iltpQ3z/RiT2HW8yyi9p/uoHC95UsLy4I9Xxytjnu5kxeMVHa7VuYDDvNMdL2pW0LI1FskIztIQq6mcMVWWAD/1pnvuNkJqT11b50NQe5IGN/yl9aH3FNx6/ZMG0ZHg+XjCEnHbg9ZMfTJEi6AhlMgOQSbJhdaN510O4+e0bQRnPpdd1t1SN6ktX5jnyX+AAIuOWlkrkbdGJ9Cg/TA6S8UB1ASmwS56hpcOtSHi/XVOYBiXYR1Sqn7tcmbZcDyhUnDRgZKainsqdxv2gnYqma8BI6HOLBI02JkDAgnOKUdG5vWRpMS7nkJQZgahr0NXbGyp4Tbak+uYP0kcAB89MU/W9jOmmDBUXCxOovr4n+9EXM5O7e5fb2l6OqeOafaAN7nLbbJ9ovhzcNi5kqlkEdY1O0rTggxXilCpeHX2lXO5FWnrpq6w/lT+Pm0WlJ5iMdBFwmn0D7TSNndF/HY6B+l7SJQLXhsB9OkfdtF7kcbU02aI9VAxFDuBg4f8WnmzN/RjmXD9HFasrzK1LUESKxGtX/W8TLx5tXxAEkkbdPFFPQu3yVXF2NvuWN9s93CaDfThjBS2lUWi6SZD7L4BmUhLTYA1K8/quRVMZiGWN4RSl8ztu+ndoJT9HDrMZ5Egt7KXzN5XrlaA6YtmIBX8+SZkUoHFkiwAQUsxaJ+QDZgGCk0lhkm7Rg0wwOpkX7JLwbt5x/zjctuLoSXmvlVfARx6O0hRw6Y1vjw+Z49/4zG8VNSwJR03bxz0SbW50JKvF5r2pgNG6im+JKda7TZA+Y1H95Pmnnl3sclrCMgSo23NXRCGV9pi3mj4K7PG+QpUGHeDUhDFfeQPEIAXQ3i867EsoqrmKXq/eghm39QyfCHR/lGAwpXD7t7wzvIYjFXGzyLPrMNprtDEPYDXt9L81sjJEZ8ddtPjPmPMMCYlcxkxw8ilSXU6DwOgEkF2vFN66vjkuHG+tGHNDydW4wgvH/Sy66pm2gXg+lRPFsuNjP3BpH/qUSDvLm//qdQSiHd+ZP1FW0XXsCkxf27JJ3kZlmCQ8gky6eBWoqreGVXhVbHgFnWE292eEzYPKSV15d7umQidsJTzLatb5EvYR2WWCXfLXFdw1+ohLr5Ee8/9HtNMSZeClGCXP3sg9WEf1n+25JgSwqq5R/Ke53sapxpHa8Rg7tBSk36MVgNsBQFl7aLTDC2srPbvSRvcB5zVUigKjbPQjIYFaGvG8BPsF16vUfpNh/IrU8PjzpKZJWq39/qvRX4TUqrABy17uMxp78xqlNWwOMHw6nDSM+OSXpS9PAN9minVEG6CLKpGLMR49NzxotWZfmyEymrKGEZ4NERmes9Lbt9HxIYNxaWsSbpS+Ah0yZ+R5GRsAZHiwiJUS77qEUzR8n5McCpeA7ab0qljUmgKmilFYkGqsU1l6Jno5ovjPPH8L6GPLwGiL0DZ/rvPEDvnXtB5HpaXZ+fyuTMFHFksT0BRDp9dVKl5fAxILbY/gKMwPZuA5EvLZrJKZVUOHpkZ0BniD008+jQW416DlJtYqlXAQtekxCmHxx884tYaL5JdKJ6w/Wgr8Xghl7VqymfHNwtMnNnHzwxPZ0EqtC5tnqeRIbJ6sPI10cFHjMxdBE3anKYhYlYi1wLtjOUQ/HdoA0fZq2r2I4u4pXOMegvyG6VCkYKaf4Md+a1/WhDGP0VMGveGBLinqRBRNMBaq6YyeyX2p8v4HxWGbTZdVW0KAR4YUypVZBXuYMBW9Mfmy4lQUD6HZTWvJpd0o2plwnNe8x1+f7/cP4f//8AfVjHA2vYF/ILwyMX6AAt4BgArBGAAeDN34s4JYQE+CtKheFni+OA86eSr+ep7pvvm0jHy17qu9DUnA/dja1y5yV1wr9RLzps7eB3rNc3+6LXBzI5cjhR6283ziOK3HqGwtXc+IR9rTCW+4EH38pBOUI/Yp/AAABavseLn6ilQYyREIZXAAAAAA=',
    wolf: 'data:image/webp;base64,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',
    fox: 'data:image/webp;base64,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',
    rabbit: 'data:image/webp;base64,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',
    turtle: 'data:image/webp;base64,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',
    sloth: 'data:image/webp;base64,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'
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

  function animalSvg(id, size) {
    size = size || 34;
    var url = getAnimalPortraitUrl(id);
    return '<img src="' + url + '" width="' + size + '" height="' + size + '" class="tier-crest-img" alt="' + id + '" draggable="false" />';
  }

  // Render full transparent 3D animal rank emblem badge (mode cards, leaderboard, rank table, result hero)
  function animalBadgeHtml(id, size, isHero) {
    size = size || 48;
    var url = getAnimalPortraitUrl(id);
    var ani = ANIMALS.find(function (a) { return a.id === id; });
    var alt = ani ? (state.lang === 'ko' ? ani.ko : ani.en) : id;
    return '<span class="tier-crest tier-' + id + (isHero ? ' is-hero' : '') + '" style="width:' + size + 'px;height:' + size + 'px;">' +
      '<img src="' + url + '" width="' + size + '" height="' + size + '" class="tier-crest-img" alt="' + alt + '" draggable="false" />' +
    '</span>';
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

    // 1) Soft ambient aura behind the transparent emblem
    var glowR = r * 1.55;
    var glow = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, glowR);
    var auraColor =
      id === 'cheetah' ? 'rgba(251,191,36,0.34)' :
      id === 'panther' ? 'rgba(244,63,94,0.32)' :
      id === 'wolf'    ? 'rgba(56,189,248,0.28)' :
      id === 'fox'     ? 'rgba(251,146,60,0.25)' :
      id === 'rabbit'  ? 'rgba(167,139,250,0.24)' :
      id === 'turtle'  ? 'rgba(52,211,153,0.20)' :
                         'rgba(180,130,85,0.18)';
    glow.addColorStop(0, auraColor);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();

    // 2) Draw full transparent 3D animal emblem directly
    var pImg = ANIMAL_PORTRAIT_IMGS[id];
    var drawSize = r * 2.65;
    if (pImg && pImg.complete && pImg.naturalWidth > 0) {
      ctx.drawImage(pImg, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = '#0f172a';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = ani.color;
      ctx.stroke();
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
