/** @type {import('tailwindcss').Config} */
module.exports = {
  // game.js 안의 문자열에서 쓰는 클래스도 함께 스캔합니다.
  content: ['./index.html', './game.js'],
  theme: { extend: {} },
  plugins: []
};
