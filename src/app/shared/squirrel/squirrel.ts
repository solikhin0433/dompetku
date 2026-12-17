import { Component, Input } from '@angular/core';

export type SquirrelMood = 'happy' | 'cheer' | 'worry' | 'sad' | 'sleep';

/**
 * Maskot tupai Dompetku (SVG murni, tanpa gambar eksternal).
 * Pakai: <app-squirrel [mood]="'happy'" />
 */
@Component({
  selector: 'app-squirrel',
  standalone: true,
  template: `
    <svg
      viewBox="0 0 200 200"
      xmlns="http://www.w3.org/2000/svg"
      [attr.data-mood]="mood"
      role="img"
      [attr.aria-label]="'Tupai maskot Dompetku dengan ekspresi ' + mood"
    >
      <ellipse cx="100" cy="194" rx="56" ry="6" fill="#000" opacity=".18" />

      <g class="sq">
        <!-- ekor -->
        <g class="tail">
          <g transform="rotate(25 152 118)">
            <ellipse cx="152" cy="118" rx="30" ry="58" fill="#FB923C" stroke="#000" stroke-width="4" />
            <path
              d="M126 92 Q152 100 178 92 M124 118 Q152 126 180 118 M127 144 Q152 152 177 144"
              fill="none" stroke="#C2410C" stroke-width="4" stroke-linecap="round"
            />
          </g>
        </g>

        <!-- badan, perut, kaki -->
        <ellipse cx="100" cy="140" rx="45" ry="48" fill="#FB923C" stroke="#000" stroke-width="4" />
        <ellipse cx="100" cy="152" rx="27" ry="31" fill="#FFEDD5" stroke="#000" stroke-width="3" />
        <ellipse cx="76" cy="186" rx="17" ry="9" fill="#FB923C" stroke="#000" stroke-width="4" />
        <ellipse cx="124" cy="186" rx="17" ry="9" fill="#FB923C" stroke="#000" stroke-width="4" />

        <!-- telinga -->
        <path d="M62 60 L60 24 L94 44 Z" fill="#FB923C" stroke="#000" stroke-width="4" stroke-linejoin="round" />
        <path d="M138 60 L140 24 L106 44 Z" fill="#FB923C" stroke="#000" stroke-width="4" stroke-linejoin="round" />
        <path d="M67 52 L66 34 L83 44 Z" fill="#FDA4AF" />
        <path d="M133 52 L134 34 L117 44 Z" fill="#FDA4AF" />

        <!-- kepala -->
        <circle cx="100" cy="80" r="40" fill="#FB923C" stroke="#000" stroke-width="4" />
        <ellipse cx="100" cy="92" rx="22" ry="15" fill="#FFEDD5" stroke="#000" stroke-width="3" />
        <circle cx="68" cy="88" r="7" fill="#FDA4AF" opacity=".85" />
        <circle cx="132" cy="88" r="7" fill="#FDA4AF" opacity=".85" />

        <!-- mata -->
        @if (mood === 'happy' || mood === 'worry' || mood === 'sad') {
          <g class="eyes">
            <circle cx="82" cy="72" r="5.5" fill="#000" />
            <circle cx="118" cy="72" r="5.5" fill="#000" />
            <circle cx="84" cy="70" r="1.8" fill="#fff" />
            <circle cx="120" cy="70" r="1.8" fill="#fff" />
          </g>
        }
        @if (mood === 'cheer') {
          <path d="M76 74 Q82 65 88 74 M112 74 Q118 65 124 74" fill="none" stroke="#000" stroke-width="4" stroke-linecap="round" />
        }
        @if (mood === 'sleep') {
          <path d="M76 73 Q82 79 88 73 M112 73 Q118 79 124 73" fill="none" stroke="#000" stroke-width="4" stroke-linecap="round" />
        }

        <!-- alis, keringat, air mata -->
        @if (mood === 'worry') {
          <path d="M73 62 L91 58 M127 62 L109 58" stroke="#000" stroke-width="4" stroke-linecap="round" />
          <path class="drop" d="M146 48 Q153 59 146 64 Q139 59 146 48Z" fill="#7DD3FC" stroke="#000" stroke-width="2.5" stroke-linejoin="round" />
        }
        @if (mood === 'sad') {
          <path d="M72 66 L92 56 M128 66 L108 56" stroke="#000" stroke-width="4" stroke-linecap="round" />
          <path class="tear" d="M77 80 Q82 88 77 92 Q72 88 77 80Z" fill="#7DD3FC" stroke="#000" stroke-width="2" stroke-linejoin="round" />
          <path class="tear t2" d="M123 80 Q128 88 123 92 Q118 88 123 80Z" fill="#7DD3FC" stroke="#000" stroke-width="2" stroke-linejoin="round" />
        }

        <!-- hidung & mulut -->
        <ellipse cx="100" cy="85" rx="5" ry="3.5" fill="#000" />
        @if (mood === 'happy') {
          <rect x="96" y="93" width="8" height="8" rx="1.5" fill="#fff" stroke="#000" stroke-width="2" />
          <path d="M91 92 Q100 101 109 92" fill="none" stroke="#000" stroke-width="3" stroke-linecap="round" />
        }
        @if (mood === 'cheer') {
          <path d="M90 91 Q100 113 110 91 Z" fill="#991B1B" stroke="#000" stroke-width="3" stroke-linejoin="round" />
          <path d="M95 101 Q100 107 105 101 Q100 98 95 101Z" fill="#FB7185" />
        }
        @if (mood === 'worry') {
          <path d="M91 98 Q95.500 93 100 98 T109 98" fill="none" stroke="#000" stroke-width="3" stroke-linecap="round" />
        }
        @if (mood === 'sad') {
          <path d="M91 100 Q100 90 109 100" fill="none" stroke="#000" stroke-width="3" stroke-linecap="round" />
        }
        @if (mood === 'sleep') {
          <path d="M94 94 Q100 98 106 94" fill="none" stroke="#000" stroke-width="3" stroke-linecap="round" />
        }

        <!-- biji ek di tangan -->
        <g class="acorn">
          <rect x="98" y="126" width="4" height="9" fill="#000" />
          <path d="M86 146 Q86 168 100 171 Q114 168 114 146 Z" fill="#B45309" stroke="#000" stroke-width="3" stroke-linejoin="round" />
          <path d="M82 148 Q82 133 100 133 Q118 133 118 148 Z" fill="#78350F" stroke="#000" stroke-width="3" stroke-linejoin="round" />
          <path d="M92 141 L96 141 M104 141 L108 141 M98 146 L102 146" stroke="#FDBA74" stroke-width="2" stroke-linecap="round" />
        </g>
        <ellipse cx="83" cy="152" rx="9" ry="8" fill="#FB923C" stroke="#000" stroke-width="3" />
        <ellipse cx="117" cy="152" rx="9" ry="8" fill="#FB923C" stroke="#000" stroke-width="3" />
      </g>

      <!-- efek -->
      @if (mood === 'cheer') {
        <g transform="translate(38 48)"><path class="spark" d="M0 -10 L3 -3 L10 0 L3 3 L0 10 L-3 3 L-10 0 L-3 -3Z" fill="#FACC15" stroke="#000" stroke-width="2.5" stroke-linejoin="round" /></g>
        <g transform="translate(166 40)"><path class="spark s2" d="M0 -10 L3 -3 L10 0 L3 3 L0 10 L-3 3 L-10 0 L-3 -3Z" fill="#F9A8D4" stroke="#000" stroke-width="2.5" stroke-linejoin="round" /></g>
        <g transform="translate(24 118)"><path class="spark s3" d="M0 -8 L2.500 -2.500 L8 0 L2.500 2.500 L0 8 L-2.500 2.500 L-8 0 L-2.500 -2.500Z" fill="#86EFAC" stroke="#000" stroke-width="2.5" stroke-linejoin="round" /></g>
      }
      @if (mood === 'sleep') {
        <text class="zz" x="140" y="44" font-family="inherit" font-weight="800" font-size="22" fill="#000">Z</text>
        <text class="zz z2" x="156" y="26" font-family="inherit" font-weight="800" font-size="16" fill="#000">z</text>
      }
    </svg>
  `,
  styles: [
    `
      :host { display: block; }
      svg { display: block; width: 100%; height: auto; overflow: visible; }
      .sq, .tail, .eyes, .acorn, .spark, .tear, .drop, .zz { transform-box: fill-box; }

      .sq { transform-origin: 50% 100%; animation: breathe 3.2s ease-in-out infinite; }
      .tail { transform-origin: 25% 90%; animation: wag 2.4s ease-in-out infinite; }
      .eyes { transform-origin: 50% 50%; animation: blink 4.5s infinite; }
      .acorn { transform-origin: 50% 80%; animation: wobble 3.2s ease-in-out infinite; }
      .tear { transform-origin: 50% 0; animation: drip 1.8s ease-in infinite; }
      .tear.t2 { animation-delay: .7s; }
      .drop { transform-origin: 50% 0; animation: drip 2.2s ease-in infinite; }
      .spark { transform-origin: 50% 50%; animation: twinkle 0.8s ease-in-out infinite; }
      .spark.s2 { animation-delay: .25s; }
      .spark.s3 { animation-delay: .5s; }
      .zz { animation: floatz 2.4s ease-in-out infinite; }
      .zz.z2 { animation-delay: 1s; }

      svg[data-mood='cheer'] .sq { animation: jump 0.55s ease-in-out infinite; }
      svg[data-mood='cheer'] .tail { animation-duration: 0.35s; }
      svg[data-mood='cheer'] .acorn { animation: wobble 0.55s ease-in-out infinite; }
      svg[data-mood='sleep'] .sq { animation-duration: 5.5s; }
      svg[data-mood='sleep'] .tail,
      svg[data-mood='sad'] .tail { animation: none; }
      svg[data-mood='sad'] .sq { animation-duration: 6s; }

      @keyframes breathe { 0%, 100% { transform: scaleY(1); } 50% { transform: scaleY(1.025); } }
      @keyframes jump { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-16px); } }
      @keyframes wag { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(9deg); } }
      @keyframes blink { 0%, 92%, 100% { transform: scaleY(1); } 96% { transform: scaleY(0.1); } }
      @keyframes wobble { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(3deg); } }
      @keyframes drip { 0% { transform: translateY(0); opacity: 1; } 80% { transform: translateY(16px); opacity: 1; } 100% { transform: translateY(20px); opacity: 0; } }
      @keyframes twinkle { 0%, 100% { transform: scale(0.6) rotate(0); } 50% { transform: scale(1.2) rotate(20deg); } }
      @keyframes floatz { 0% { transform: translate(0, 6px); opacity: 0; } 30% { opacity: 1; } 100% { transform: translate(8px, -14px); opacity: 0; } }

      @media (prefers-reduced-motion: reduce) {
        .sq, .tail, .eyes, .acorn, .spark, .tear, .drop, .zz { animation: none !important; }
      }
    `,
  ],
})
export class Squirrel {
  @Input() mood: SquirrelMood = 'happy';
}
