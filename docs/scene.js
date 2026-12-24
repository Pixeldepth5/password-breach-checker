// Lock, Raccoon and the bush. Drawn once here and used by both pages.
document.getElementById("scene").innerHTML = `
    <div class="raccoon-clip">
      <svg class="raccoon" viewBox="0 0 260 330">
        <g stroke="#16213A" stroke-width="8" stroke-linejoin="round" stroke-linecap="round">
          <path d="M52 480 V262 Q52 196 130 196 Q208 196 208 262 V480 Z" fill="#8492A6"/>
          <path d="M92 480 V280 Q92 240 130 240 Q168 240 168 280 V480" fill="#DCE3EC" stroke="none"/>
          <path d="M44 88 Q26 22 60 24 Q92 28 100 62 Z" fill="#8492A6"/>
          <path d="M216 88 Q234 22 200 24 Q168 28 160 62 Z" fill="#8492A6"/>
          <ellipse cx="130" cy="132" rx="106" ry="84" fill="#8492A6"/>
        </g>
        <clipPath id="rc-head"><ellipse cx="130" cy="132" rx="102" ry="80"/></clipPath>
        <ellipse cx="118" cy="120" rx="102" ry="80" fill="#A9B6C7" clip-path="url(#rc-head)"/>
        <path d="M30 128 Q48 92 92 100 Q124 108 118 142 Q108 176 68 170 Q38 162 30 128 Z" fill="#2B3854"/>
        <path d="M230 128 Q212 92 168 100 Q136 108 142 142 Q152 176 192 170 Q222 162 230 128 Z" fill="#2B3854"/>
        <ellipse cx="130" cy="176" rx="46" ry="32" fill="#F3F6FA"/>
        <g class="eyes">
          <circle cx="84" cy="134" r="19" fill="#fff"/><circle cx="176" cy="134" r="19" fill="#fff"/>
          <circle class="pupil" cx="84" cy="136" r="10" fill="#16213A"/><circle class="pupil" cx="176" cy="136" r="10" fill="#16213A"/>
        </g>
        <ellipse cx="130" cy="160" rx="13" ry="9" fill="#16213A"/>
        <path d="M106 178 Q130 202 154 178" fill="none" stroke="#16213A" stroke-width="6" stroke-linecap="round"/>
        <g class="loot">
          <rect x="34" y="232" width="192" height="66" rx="16" fill="#fff" stroke="#16213A" stroke-width="8"/>
          <g fill="#16213A"><circle cx="70" cy="265" r="8"/><circle cx="100" cy="265" r="8"/><circle cx="130" cy="265" r="8"/><circle cx="160" cy="265" r="8"/><circle cx="190" cy="265" r="8"/></g>
          <g fill="#8492A6" stroke="#16213A" stroke-width="8"><ellipse cx="36" cy="268" rx="20" ry="24"/><ellipse cx="224" cy="268" rx="20" ry="24"/></g>
        </g>
      </svg>
    </div>

    <svg class="bush" viewBox="0 0 320 150">
      <ellipse cx="164" cy="151" rx="166" ry="12" fill="#16213A" opacity=".2"/>
      <clipPath id="bush-shape"><path d="M14 150 Q-4 92 50 86 Q58 34 114 44 Q150 -4 200 34 Q256 26 264 82 Q324 92 306 150 Z"/></clipPath>
      <path d="M14 150 Q-4 92 50 86 Q58 34 114 44 Q150 -4 200 34 Q256 26 264 82 Q324 92 306 150 Z" fill="#237D4D"/>
      <g clip-path="url(#bush-shape)"><path d="M14 150 Q-4 92 50 86 Q58 34 114 44 Q150 -4 200 34 Q256 26 264 82 Q324 92 306 150 Z" fill="#35A96B" transform="translate(-12 -12)"/></g>
      <path d="M14 150 Q-4 92 50 86 Q58 34 114 44 Q150 -4 200 34 Q256 26 264 82 Q324 92 306 150 Z" fill="none" stroke="#16213A" stroke-width="8" stroke-linejoin="round"/>
      <path d="M88 96 Q104 80 122 94 M186 82 Q204 68 220 84 M140 120 Q154 108 170 120" fill="none" stroke="#16213A" stroke-width="6" stroke-linecap="round" opacity=".35"/>
    </svg>

    <svg class="lock" data-mascot viewBox="0 0 320 380">
      <ellipse class="shadow" cx="164" cy="366" rx="138" ry="13" fill="#16213A" opacity=".22"/>
      <g class="lean"><g id="lock-rig">
      <g class="shackle" fill="none" stroke-linecap="butt">
        <path d="M92 190 V104 a68 68 0 0 1 136 0 V190" stroke="#16213A" stroke-width="50"/>
        <path d="M92 190 V104 a68 68 0 0 1 136 0 V190" stroke="#C3CEDC" stroke-width="32"/>
        <path d="M86 190 V104 a74 74 0 0 1 128 -48" stroke="#F1F5F9" stroke-width="16" stroke-linecap="round"/>
      </g>
      <clipPath id="lock-shape"><rect x="30" y="152" width="260" height="212" rx="56"/></clipPath>
      <rect x="30" y="152" width="260" height="212" rx="56" fill="#E59A1C"/>
      <rect x="12" y="134" width="260" height="212" rx="56" fill="#FFC42E" clip-path="url(#lock-shape)"/>
      <rect x="30" y="152" width="260" height="212" rx="56" fill="none" stroke="#16213A" stroke-width="10"/>
      <path d="M60 212 Q62 186 90 183" fill="none" stroke="#FFF0C2" stroke-width="13" stroke-linecap="round"/>
      <g fill="#FF8E7A"><ellipse cx="82" cy="290" rx="20" ry="13"/><ellipse cx="238" cy="290" rx="20" ry="13"/></g>
      <g class="eyes open">
        <circle cx="116" cy="246" r="29" fill="#fff" stroke="#16213A" stroke-width="8"/><circle cx="204" cy="246" r="29" fill="#fff" stroke="#16213A" stroke-width="8"/>
        <circle class="pupil" cx="116" cy="248" r="13" fill="#16213A"/><circle class="pupil" cx="204" cy="248" r="13" fill="#16213A"/>
      </g>
      <g class="eyes shut" fill="none" stroke="#16213A" stroke-width="10" stroke-linecap="round">
        <path d="M90 246 Q116 268 142 246"/><path d="M178 246 Q204 268 230 246"/>
      </g>
      <g class="mouths" fill="none" stroke="#16213A" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">
        <path class="mouth smile" d="M132 300 Q160 326 188 300"/>
        <path class="mouth grin" d="M122 294 H198 Q194 336 160 336 Q126 336 122 294 Z" fill="#8C2335"/>
        <path class="mouth flat" d="M136 312 Q160 302 184 312"/>
        <path class="mouth oh" d="M160 294 a18 20 0 1 0 .1 0 Z" fill="#8C2335"/>
      </g>
      </g></g>
    </svg>
`;
