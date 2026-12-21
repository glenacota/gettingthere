const PORTRAITS = [
  {
    name: 'Original',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#ed8b78"/>
      <path d="M13 21c-1-11 5-18 15-18 11 0 16 8 13 19l-5 4H17z" fill="#544251"/>
      <ellipse cx="27" cy="24" rx="14" ry="16" fill="#eebc98"/>
      <path d="M13 20c0-11 6-16 14-16 8 0 13 5 14 12-10 0-17-3-21-6 0 5-3 8-7 10z" fill="#544251"/>
      <circle cx="22" cy="24" r="1.2" fill="#3c3540"/>
      <circle cx="32" cy="24" r="1.2" fill="#3c3540"/>
      <path d="M23 31q4 4 8 0" fill="none" stroke="#a3564b" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M21 39l6 7 6-7" fill="#fff5df"/>
    `,
  },
  {
    name: 'Amara',
    markup: `
      <path d="M6 61c1-15 8-23 21-23s20 8 21 23" fill="#e9b949"/>
      <path d="M8 28C4 13 14 3 27 3s23 10 19 25c-2 7-5 10-8 10H16c-3 0-6-3-8-10z" fill="#211b18"/>
      <ellipse cx="27" cy="25" rx="13" ry="15" fill="#7a4a2b"/>
      <path d="M15 22c-1-9 4-14 12-14s13 5 12 13c-5 0-9-2-12-5-3 3-7 5-12 6z" fill="#211b18"/>
      <path d="M19.5 21.5q2.5-1.2 5 0M29.5 21.5q2.5-1.2 5 0" fill="none" stroke="#211b18" stroke-width="1" stroke-linecap="round"/>
      <circle cx="22" cy="25" r="1.3" fill="#1d1410"/>
      <circle cx="32" cy="25" r="1.3" fill="#1d1410"/>
      <path d="M23 32q4 4 8 0" fill="none" stroke="#8a3a2e" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="14" cy="30" r="2.2" fill="none" stroke="#e9b949" stroke-width="1.2"/>
      <circle cx="40" cy="30" r="2.2" fill="none" stroke="#e9b949" stroke-width="1.2"/>
      <path d="M21 41l6 6 6-6" fill="#fff5df"/>
    `,
  },
  {
    name: 'Jonas',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#3f7a5e"/>
      <path d="M13 22c-1-12 6-19 15-19 10 0 16 8 13 20l-4 4H17z" fill="#b5562b"/>
      <ellipse cx="27" cy="24" rx="14" ry="16" fill="#f2c6a0"/>
      <path d="M13 20c0-11 6-16 14-16 8 0 13 5 14 12-9 0-16-3-20-6 0 5-4 8-8 10z" fill="#b5562b"/>
      <path d="M14 27c0 9 5 14 13 14s13-5 13-14c-3 5-7 7-13 7s-10-2-13-7z" fill="#b5562b"/>
      <circle cx="22" cy="24" r="3.8" fill="none" stroke="#3c3540" stroke-width="1.1"/>
      <circle cx="32" cy="24" r="3.8" fill="none" stroke="#3c3540" stroke-width="1.1"/>
      <path d="M25.8 24h2.4" stroke="#3c3540" stroke-width="1.1"/>
      <circle cx="22" cy="24" r="1.2" fill="#3c3540"/>
      <circle cx="32" cy="24" r="1.2" fill="#3c3540"/>
      <path d="M23.5 32q3.5 3 7 0" fill="none" stroke="#7a3b2a" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M21 40v7M33 40v7" stroke="#fff5df" stroke-width="1.2" stroke-linecap="round"/>
    `,
  },
  {
    name: 'Mei',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#2b2b33"/>
      <path d="M12 28C10 14 17 4 27 4s17 10 15 24l-2 8h-5l1-20H18l1 20h-5z" fill="#1c1a1f"/>
      <ellipse cx="27" cy="25" rx="14" ry="16" fill="#f0c8a0"/>
      <path d="M13 22c0-11 6-17 14-17s14 6 14 16c0 3-1 5-1 7-3-4-6-9-9-11-3 5-9 8-17 9z" fill="#1c1a1f"/>
      <path d="M19.5 22.8q2.5-1.4 5 0" fill="none" stroke="#1c1a1f" stroke-width="1" stroke-linecap="round"/>
      <path d="M29.5 22.8q2.5-1.4 5 0" fill="none" stroke="#1c1a1f" stroke-width="1" stroke-linecap="round"/>
      <circle cx="22" cy="24.5" r="1.2" fill="#1c1a1f"/>
      <circle cx="32" cy="24.5" r="1.2" fill="#1c1a1f"/>
      <path d="M24 32q3-1.5 6 0-3 4-6 0z" fill="#c94a4a"/>
      <path d="M20 40c2 3 5 4 7 4s5-1 7-4v4c-2 2-4 3-7 3s-5-1-7-3z" fill="#1c1a1f"/>
    `,
  },
  {
    name: 'Harjit',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#5b7fb5"/>
      <path d="M20 39l7 5 7-5 3 5-10 6-10-6z" fill="#f4efe6"/>
      <ellipse cx="27" cy="26" rx="13" ry="15" fill="#b57a4d"/>
      <path d="M10 22c-1-14 8-21 17-21s18 7 17 21c-1 5-4 7-7 7 2-4 2-8 0-11-5 3-15 3-20 0-2 3-2 7 0 11-3 0-6-2-7-7z" fill="#2d4a8a"/>
      <path d="M13 13q14 7 28 0" fill="none" stroke="#22407a" stroke-width="1.6"/>
      <path d="M15 28c0 9 4 14 12 14s12-5 12-14c-2 5-6 7-12 7s-10-2-12-7z" fill="#2a211c"/>
      <circle cx="22" cy="25" r="1.2" fill="#241a15"/>
      <circle cx="32" cy="25" r="1.2" fill="#241a15"/>
      <path d="M24 33q3 2 6 0" fill="none" stroke="#5e2e24" stroke-width="1.4" stroke-linecap="round"/>
    `,
  },
  {
    name: 'Yaa',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#e07a3f"/>
      <path d="M11 26c-2-14 5-23 16-23s18 9 16 23l-3 6H14z" fill="#3b2a20"/>
      <ellipse cx="27" cy="25" rx="14" ry="16" fill="#6b3f24"/>
      <path d="M10 20c0-11 7-17 17-17s17 6 17 17c0 4-2 6-4 7 1-5 0-9-2-11-4 4-9 6-11 6s-7-2-11-6c-2 2-3 6-2 11-2-1-4-3-4-7z" fill="#7a3f8f"/>
      <path d="M13 14q14-8 28 0" fill="none" stroke="#5e2f70" stroke-width="1.4"/>
      <path d="M32 8l8-5 2 5-8 4z" fill="#7a3f8f"/>
      <path d="M19.5 21.5q2.5-1.2 5 0M29.5 21.5q2.5-1.2 5 0" fill="none" stroke="#3b2a20" stroke-width="1" stroke-linecap="round"/>
      <circle cx="22" cy="25" r="1.2" fill="#241a15"/>
      <circle cx="32" cy="25" r="1.2" fill="#241a15"/>
      <path d="M23 32q4 4 8 0" fill="none" stroke="#8a3a2e" stroke-width="1.5" stroke-linecap="round"/>
      <g fill="#c98d5f">
        <circle cx="19" cy="27" r=".6"/><circle cx="21.5" cy="29" r=".6"/><circle cx="18.5" cy="30" r=".6"/>
        <circle cx="35" cy="27" r=".6"/><circle cx="33" cy="29" r=".6"/><circle cx="35.5" cy="30" r=".6"/>
      </g>
      <path d="M21 41l6 6 6-6" fill="#fff5df"/>
    `,
  },
  {
    name: 'Lina',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#4a6fa5"/>
      <path d="M20 39l7 5 7-5 2 4-9 6-9-6z" fill="#fff5df"/>
      <path d="M8 30C6 13 15 3 27 3s21 10 19 27c-1 8-5 12-8 13l-4-2 3-12c0-8-4-14-10-16-6 2-10 8-10 16l3 12-4 2c-3-1-7-5-8-13z" fill="#2f8f8a"/>
      <ellipse cx="27" cy="25" rx="12.5" ry="14.5" fill="#c98d5f"/>
      <path d="M14.5 21.5c.5-8 5.5-13 12.5-13s12 5 12.5 13c-.5 3-1.5 5-2.5 6l-.5-7c-2-4-5-6-9.5-6s-7.5 2-9.5 6l-.5 7c-1-1-2-3-2.5-6z" fill="#2f8f8a"/>
      <path d="M19.5 21.5q2.5-1.2 5 0M29.5 21.5q2.5-1.2 5 0" fill="none" stroke="#3b2a20" stroke-width="1" stroke-linecap="round"/>
      <circle cx="22" cy="25" r="1.2" fill="#241a15"/>
      <circle cx="32" cy="25" r="1.2" fill="#241a15"/>
      <path d="M23 32q4 4 8 0" fill="none" stroke="#8a3a2e" stroke-width="1.5" stroke-linecap="round"/>
    `,
  },
  {
    name: 'Harold',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#8a6f4d"/>
      <path d="M12 22c-2-13 6-19 15-19s17 7 14 19l-4 5H16z" fill="#b8b2ad"/>
      <ellipse cx="27" cy="24" rx="14" ry="16" fill="#e5b48e"/>
      <path d="M13 20c0-11 6-16 14-16s14 6 14 14c-4-2-8-4-11-7-3 3-10 6-17 7z" fill="#b8b2ad"/>
      <path d="M16 27q3 1 5 0M34 27q3 1 5 0" fill="none" stroke="#c98d5f" stroke-width=".8" stroke-linecap="round"/>
      <circle cx="22" cy="24" r="3.6" fill="none" stroke="#4a4136" stroke-width="1.1"/>
      <circle cx="32" cy="24" r="3.6" fill="none" stroke="#4a4136" stroke-width="1.1"/>
      <path d="M25.6 24h2.8" stroke="#4a4136" stroke-width="1.1"/>
      <circle cx="22" cy="24" r="1.1" fill="#3c3540"/>
      <circle cx="32" cy="24" r="1.1" fill="#3c3540"/>
      <path d="M21 30q3-2 6 0 3-2 6 0-4 3-6 2-2 1-6-2z" fill="#b8b2ad"/>
      <path d="M24 33q3 2 6 0" fill="none" stroke="#a3564b" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M21 40l6 6 6-6 2 4-8 7-8-7z" fill="#d9c9a8"/>
    `,
  },
  {
    name: 'Priya',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#2f8f8a"/>
      <ellipse cx="27" cy="24" rx="14" ry="16" fill="#a8683c"/>
      <path d="M13 21c-1-11 5-17 14-17s15 6 14 17c-2 2-4 3-6 3 1-4-1-7-3-9-4 2-9 3-13 3-2 2-3 4-3 6-2 0-3-1-3-3z" fill="#201a17"/>
      <path d="M38 25v3" stroke="#e6b54a" stroke-width="1.4"/>
      <circle cx="38" cy="24" r="1.6" fill="#e6b54a"/>
      <path d="M19.5 20.8q2.5-1.2 5 0M29.5 20.8q2.5-1.2 5 0" fill="none" stroke="#201a17" stroke-width="1" stroke-linecap="round"/>
      <circle cx="22" cy="24" r="1.2" fill="#241a15"/>
      <circle cx="32" cy="24" r="1.2" fill="#241a15"/>
      <path d="M23 31q4 4 8 0" fill="none" stroke="#8a3a2e" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M21 41l6 6 6-6" fill="#fff5df"/>
    `,
  },
  {
    name: 'Kwame',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#f4efe6"/>
      <path d="M13 22c-1-12 5-19 14-19 10 0 16 8 14 20l-4 4H17z" fill="#1d1613"/>
      <path d="M14 16l-2-6M19 12l-1-6M27 10V3M35 12l1-6M40 16l2-6" stroke="#1d1613" stroke-width="2.4" stroke-linecap="round"/>
      <ellipse cx="27" cy="24" rx="14" ry="16" fill="#5e3720"/>
      <path d="M13 20c0-10 6-16 14-16s14 6 14 14c-5-2-9-5-12-8-3 4-9 7-16 8z" fill="#1d1613"/>
      <path d="M19.5 20.8q2.5-1.2 5 0M29.5 20.8q2.5-1.2 5 0" fill="none" stroke="#1d1613" stroke-width="1" stroke-linecap="round"/>
      <circle cx="22" cy="24" r="1.2" fill="#1d1410"/>
      <circle cx="32" cy="24" r="1.2" fill="#1d1410"/>
      <path d="M23 32q4 3 8 0" fill="none" stroke="#8a3a2e" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M20 41q7 8 14 0" fill="none" stroke="#e6b54a" stroke-width="1.4"/>
      <path d="M18 41l-2 5M36 41l2 5" stroke="#fff" stroke-width="2"/>
    `,
  },
  {
    name: 'Rosa',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#c94a4a"/>
      <path d="M10 30C6 14 15 4 27 4s21 10 17 26c-2 6-5 9-8 9h-3c2-5 3-11 1-16-4-2-7-6-7-11-2 5-4 8-8 10-2 4-1 12 1 17h-3c-3 0-6-3-7-9z" fill="#3b2a20"/>
      <ellipse cx="27" cy="25" rx="13" ry="15" fill="#d99a6c"/>
      <path d="M14 22c0-9 5-14 13-14s13 5 13 14c-4-2-7-5-8-8-3 3-9 6-18 8z" fill="#3b2a20"/>
      <path d="M19.5 21.8q2.5-1.2 5 0M29.5 21.8q2.5-1.2 5 0" fill="none" stroke="#3b2a20" stroke-width="1" stroke-linecap="round"/>
      <circle cx="22" cy="25" r="1.2" fill="#241a15"/>
      <circle cx="32" cy="25" r="1.2" fill="#241a15"/>
      <path d="M23 32q4 4 8 0" fill="none" stroke="#8a3a2e" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="14" cy="31" r="2.6" fill="none" stroke="#e9b949" stroke-width="1.4"/>
      <circle cx="40" cy="31" r="2.6" fill="none" stroke="#e9b949" stroke-width="1.4"/>
    `,
  },
  {
    name: 'Kenji',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#6b6f78"/>
      <ellipse cx="27" cy="25" rx="14" ry="16" fill="#eec39a"/>
      <path d="M13 21c0-10 6-15 14-15s14 5 14 14c-5 1-10 0-14-2-4 2-9 3-14 3z" fill="#1f1a17"/>
      <path d="M11 17c0-9 7-14 16-14s16 5 16 14H11z" fill="#355ca5"/>
      <path d="M11 17h32l5 3H9z" fill="#2b4a86"/>
      <circle cx="27" cy="5" r="1.2" fill="#2b4a86"/>
      <circle cx="22" cy="25" r="3.4" fill="none" stroke="#3c3540" stroke-width="1.1"/>
      <circle cx="32" cy="25" r="3.4" fill="none" stroke="#3c3540" stroke-width="1.1"/>
      <path d="M25.4 25h3.2" stroke="#3c3540" stroke-width="1.1"/>
      <circle cx="22" cy="25" r="1.1" fill="#3c3540"/>
      <circle cx="32" cy="25" r="1.1" fill="#3c3540"/>
      <path d="M23 32q4 3 8 0" fill="none" stroke="#a3564b" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M21 40v7M33 40v7" stroke="#d8d4cc" stroke-width="1.2" stroke-linecap="round"/>
    `,
  },
  {
    name: 'Fiona',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#d9c9a8"/>
      <path d="M38 14c5 2 7 7 6 12-1 6-4 9-7 9 3-4 4-7 3-11-1-4-3-7-2-10z" fill="#c4562b"/>
      <ellipse cx="27" cy="24" rx="14" ry="16" fill="#f6d3b3"/>
      <path d="M13 20c0-11 6-16 14-16s14 5 14 14c-4-1-8-3-11-6-3 3-9 6-17 8z" fill="#c4562b"/>
      <path d="M19.5 20.8q2.5-1.2 5 0M29.5 20.8q2.5-1.2 5 0" fill="none" stroke="#8a3a1e" stroke-width="1" stroke-linecap="round"/>
      <circle cx="22" cy="24" r="1.2" fill="#3c3540"/>
      <circle cx="32" cy="24" r="1.2" fill="#3c3540"/>
      <path d="M23 31q4 4 8 0" fill="none" stroke="#a3564b" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M18 40c4 5 14 5 18 0l2 6c-6 6-16 6-22 0z" fill="#3f7a5e"/>
      <path d="M21 46l3 8h4l-2-8z" fill="#3f7a5e"/>
      <g fill="#d98c6a">
        <circle cx="19" cy="26" r=".6"/><circle cx="21" cy="28" r=".6"/><circle cx="18.5" cy="29" r=".6"/>
        <circle cx="35" cy="26" r=".6"/><circle cx="33" cy="28" r=".6"/><circle cx="35.5" cy="29" r=".6"/>
      </g>
    `,
  },
  {
    name: 'Tariq',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#7a5fa0"/>
      <ellipse cx="27" cy="24" rx="14" ry="16" fill="#6f4227"/>
      <path d="M14 12V6c0-4 6-6 13-6s13 2 13 6v6z" fill="#1d1613"/>
      <path d="M13 20c0-8 5-12 14-12s14 4 14 12c-5 0-9-1-14-4-5 3-9 4-14 4z" fill="#1d1613"/>
      <path d="M19.5 21q2.5-1 5 0M29.5 21q2.5-1 5 0" fill="none" stroke="#1d1613" stroke-width="1" stroke-linecap="round"/>
      <circle cx="22" cy="24" r="1.2" fill="#1d1410"/>
      <circle cx="32" cy="24" r="1.2" fill="#1d1410"/>
      <path d="M23 33q4 2 8 0v3q-4 4-8 0z" fill="#1d1613"/>
      <path d="M24 32q3 1 6 0" fill="none" stroke="#8a3a2e" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M19 40l8 7 8-7 2 5-10 8-10-8z" fill="#e9b949"/>
      <circle cx="24" cy="45" r="1" fill="#7a5fa0"/>
      <circle cx="30" cy="45" r="1" fill="#7a5fa0"/>
      <circle cx="27" cy="48" r="1" fill="#7a5fa0"/>
    `,
  },
  {
    name: 'Ingrid',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#7a5fa0"/>
      <circle cx="27" cy="5" r="6" fill="#d8d2cc"/>
      <path d="M12 22c-2-13 6-20 15-20s17 7 14 20l-4 5H16z" fill="#d8d2cc"/>
      <ellipse cx="27" cy="24" rx="14" ry="16" fill="#f0c8a6"/>
      <path d="M13 20c0-11 6-16 14-16s14 6 14 14c-4-2-8-5-11-8-3 4-10 7-17 10z" fill="#d8d2cc"/>
      <path d="M16 28q3 1 5 0M33 28q3 1 5 0" fill="none" stroke="#d99a6c" stroke-width=".8" stroke-linecap="round"/>
      <circle cx="22" cy="24" r="3.4" fill="none" stroke="#4a4136" stroke-width="1.1"/>
      <circle cx="32" cy="24" r="3.4" fill="none" stroke="#4a4136" stroke-width="1.1"/>
      <path d="M25.4 24h3.2" stroke="#4a4136" stroke-width="1.1"/>
      <circle cx="22" cy="24" r="1.1" fill="#3c3540"/>
      <circle cx="32" cy="24" r="1.1" fill="#3c3540"/>
      <path d="M23 32q4 3 8 0" fill="none" stroke="#a3564b" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M21 40l6 6 6-6 2 4-8 7-8-7z" fill="#e8e3ef"/>
    `,
  },
  {
    name: 'Zoe',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#2b2b33"/>
      <path d="M11 29C8 14 16 4 27 4s19 10 16 25c-1 6-3 9-5 10l1-10c0-6-2-10-5-13-4 2-7 2-11 0-4 3-7 7-7 13l1 10c-2-1-5-4-6-10z" fill="#d9a94a"/>
      <ellipse cx="27" cy="25" rx="13" ry="15" fill="#f6d3b3"/>
      <path d="M14 22c0-10 5-15 13-15s13 5 13 14c-3 0-6-1-8-3-3 2-8 4-18 4z" fill="#d9a94a"/>
      <path d="M12 24q-3 6 0 10M42 24q3 6 0 10" fill="none" stroke="#d9a94a" stroke-width="2" stroke-linecap="round"/>
      <path d="M19.5 22q2.5-1 5 0M29.5 22q2.5-1 5 0" fill="none" stroke="#b5822e" stroke-width="1" stroke-linecap="round"/>
      <circle cx="22" cy="25" r="1.2" fill="#3c3540"/>
      <circle cx="32" cy="25" r="1.2" fill="#3c3540"/>
      <path d="M24 32q3 2 6 0" fill="#c94a4a"/>
      <path d="M21 41h12v3H21z" fill="#1c1a1f"/>
      <circle cx="27" cy="42.5" r="1.2" fill="#c9c4bd"/>
    `,
  },
  {
    name: 'Marek',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#8a4a3a"/>
      <ellipse cx="27" cy="24" rx="14" ry="16" fill="#e5b48e"/>
      <path d="M14 27c0 9 5 14 13 14s13-5 13-14c-3 5-7 7-13 7s-10-2-13-7z" fill="#6b4a2e"/>
      <path d="M12 16c0-9 6-14 15-14s15 5 15 14z" fill="#3f7a5e"/>
      <path d="M11 16h32v4H11z" fill="#35654e"/>
      <circle cx="27" cy="3" r="2" fill="#35654e"/>
      <circle cx="22" cy="24" r="1.2" fill="#3c3540"/>
      <circle cx="32" cy="24" r="1.2" fill="#3c3540"/>
      <path d="M23 32q4 3 8 0" fill="none" stroke="#7a3b2a" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M12 50h30M12 55h30M20 44v17M34 44v17" stroke="#e9b949" stroke-width="1.2" opacity=".7"/>
    `,
  },
  {
    name: 'Iris',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#d97a9a"/>
      <path d="M12 22c-2-13 6-20 15-20s17 7 15 20l-5 5H17z" fill="#ece6f2"/>
      <ellipse cx="27" cy="24" rx="14" ry="16" fill="#f8e6dc"/>
      <path d="M13 20c0-10 6-16 14-16s14 6 14 15c-5 0-10-2-14-5-4 3-9 5-14 6z" fill="#ece6f2"/>
      <circle cx="22" cy="24" r="3.4" fill="none" stroke="#8a6f8f" stroke-width="1.1"/>
      <circle cx="32" cy="24" r="3.4" fill="none" stroke="#8a6f8f" stroke-width="1.1"/>
      <path d="M25.4 24h3.2" stroke="#8a6f8f" stroke-width="1.1"/>
      <circle cx="22" cy="24" r="1.1" fill="#a98fb3"/>
      <circle cx="32" cy="24" r="1.1" fill="#a98fb3"/>
      <path d="M23 31q4 4 8 0" fill="none" stroke="#c98d9a" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M21 40l6 6 6-6" fill="#fff5df"/>
    `,
  },
  {
    name: 'Leilani',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#2f8f8a"/>
      <path d="M11 28C9 13 16 3 27 3s19 10 16 25c-1 6-3 9-6 9l1-10c0-7-4-12-10-14-6 2-10 7-10 14l1 10c-3 0-6-3-8-9z" fill="#1d1613"/>
      <ellipse cx="27" cy="25" rx="13" ry="15" fill="#c98d5f"/>
      <path d="M14 22c0-9 5-14 13-14s13 5 13 13c-4-1-7-3-9-6-3 3-8 6-17 7z" fill="#1d1613"/>
      <g transform="translate(37 12)">
        <circle cx="3" r="2" fill="#f4a6b8"/>
        <circle cx="-3" r="2" fill="#f4a6b8"/>
        <circle cy="3" r="2" fill="#f4a6b8"/>
        <circle cy="-3" r="2" fill="#f4a6b8"/>
        <circle r="1.4" fill="#fff0a8"/>
      </g>
      <path d="M19.5 22q2.5-1 5 0M29.5 22q2.5-1 5 0" fill="none" stroke="#1d1613" stroke-width="1" stroke-linecap="round"/>
      <circle cx="22" cy="25" r="1.2" fill="#241a15"/>
      <circle cx="32" cy="25" r="1.2" fill="#241a15"/>
      <path d="M23 32q4 4 8 0" fill="none" stroke="#8a3a2e" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="14" cy="31" r="2.4" fill="none" stroke="#e9b949" stroke-width="1.3"/>
    `,
  },
  {
    name: 'Xyl',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#7a5fa0"/>
      <path d="M18 11C14 6 14 3 16 2" fill="none" stroke="#5f9e5b" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="16" cy="2.5" r="2" fill="#c9e86a"/>
      <path d="M36 11c4-5 4-8 2-9" fill="none" stroke="#5f9e5b" stroke-width="1.6" stroke-linecap="round"/>
      <circle cx="38" cy="2.5" r="2" fill="#c9e86a"/>
      <ellipse cx="27" cy="24" rx="15" ry="17" fill="#8fd18b"/>
      <path d="M13 18c4-4 9-6 14-6s10 2 14 6" fill="none" stroke="#5f9e5b" stroke-width="1.4"/>
      <ellipse cx="20" cy="23" rx="3.2" ry="4" fill="#1d3a1c"/>
      <ellipse cx="34" cy="23" rx="3.2" ry="4" fill="#1d3a1c"/>
      <ellipse cx="27" cy="15.5" rx="2.2" ry="2.8" fill="#1d3a1c"/>
      <circle cx="21" cy="22" r="1" fill="#fff"/>
      <circle cx="35" cy="22" r="1" fill="#fff"/>
      <circle cx="27.5" cy="14.8" r=".8" fill="#fff"/>
      <path d="M22 33q5 4 10 0" fill="none" stroke="#3f6e3c" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M20 40l7 7 7-7 2 4-9 9-9-9z" fill="#c9e86a"/>
    `,
  },
  {
    name: 'Nova',
    markup: `
      <path d="M5 61c1-16 8-24 21-24s20 8 21 24" fill="#c9c4d8"/>
      <path d="M20 40l7 5 7-5 3 5-10 7-10-7z" fill="#8a7fb5"/>
      <ellipse cx="27" cy="24" rx="14" ry="17" fill="#b7a6e8"/>
      <path d="M13 16C10 8 16 2 27 2s17 6 14 14c-3-5-8-8-14-8s-11 3-14 8z" fill="#8a7fb5"/>
      <ellipse cx="19" cy="23" rx="5" ry="3.2" transform="rotate(-15 19 23)" fill="#101018"/>
      <ellipse cx="35" cy="23" rx="5" ry="3.2" transform="rotate(15 35 23)" fill="#101018"/>
      <circle cx="18" cy="22" r="1.1" fill="#e8e4ff"/>
      <circle cx="36" cy="22" r="1.1" fill="#e8e4ff"/>
      <path d="M26 33q1 .8 2 0" fill="none" stroke="#6a5f95" stroke-width="1.2" stroke-linecap="round"/>
      <circle cx="27" cy="47" r="2" fill="#c9e86a"/>
    `,
  },
];

export const TRAVELER_PORTRAITS = Object.freeze(PORTRAITS);

/** Pick a portrait deterministically from the supplied random function. */
export function pickTravelerPortrait(random) {
  return TRAVELER_PORTRAITS[Math.floor(random() * TRAVELER_PORTRAITS.length)];
}

// Used when a portrait's face has no readable skin tone.
const FALLBACK_SKIN = '#eebc98';
// Every portrait's face is an ellipse centred on x=27, filled with its skin tone.
const FACE_FILL = /<ellipse cx="27" cy="[\d.]+" rx="[\d.]+" ry="[\d.]+" fill="(#[0-9a-fA-F]{3,6})"/;
const MOUTH_INK = '#4a2b22';
const BROW_INK = '#3b2d26';

/** Skin tone of a portrait, read from its face so patches blend in. */
export function skinToneOf(markup) {
  return markup.match(FACE_FILL)?.[1] ?? FALLBACK_SKIN;
}

// Portraits differ in mouth and brow placement, so each expression first paints a patch
// in the skin tone over the portrait's own mouth and brows, then draws its own. The brow
// patch also trims the top of large eyes and glasses: that reads as a half-lidded look,
// which is why it is one shared band rather than per-portrait anchors.
const EXPRESSION_LAYERS = Object.freeze({
  smile: (skin) => [
    `<ellipse cx="27" cy="31" rx="6.5" ry="4" fill="${skin}"/>`,
    `<path d="M22.5 30q4.5 4.5 9 0" fill="none" stroke="${MOUTH_INK}" stroke-width="1.5" stroke-linecap="round"/>`,
  ],
  skeptical: (skin) => [
    `<ellipse cx="27" cy="31" rx="6.5" ry="4" fill="${skin}"/>`,
    `<path d="M23.5 32.5h7" fill="none" stroke="${MOUTH_INK}" stroke-width="1.5" stroke-linecap="round"/>`,
    `<ellipse cx="27" cy="20.4" rx="9" ry="2.4" fill="${skin}"/>`,
    `<path d="M18.5 18.6q3-2.4 6-.9" fill="none" stroke="${BROW_INK}" stroke-width="1.3" stroke-linecap="round"/>`,
    `<path d="M29.5 21.4q2.5-.9 5 .1" fill="none" stroke="${BROW_INK}" stroke-width="1.3" stroke-linecap="round"/>`,
  ],
});

/** Expressions the traveler can show after an answer, derived from the drawn layers. */
export const EXPRESSIONS = Object.freeze(Object.keys(EXPRESSION_LAYERS));

/**
 * Markup for an expression, drawn over a portrait's base markup.
 * @param {string} expression one of EXPRESSIONS
 * @param {string} baseMarkup the portrait's own markup, used for its skin tone
 */
export function expressionMarkup(expression, baseMarkup) {
  if (!Object.hasOwn(EXPRESSION_LAYERS, expression)) {
    throw new RangeError(`Unknown traveler expression: ${expression}`);
  }
  const layers = EXPRESSION_LAYERS[expression](skinToneOf(baseMarkup));
  return `<g class="expression" data-expression="${expression}">${layers.join('')}</g>`;
}
