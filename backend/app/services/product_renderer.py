"""SVG-based 3D product renderer for thumbnails and detail pages."""

import hashlib


def _seed_color(product_name: str, base_hue: int = 220) -> tuple[str, str, str]:
    h = int(hashlib.md5(product_name.encode()).hexdigest()[:4], 16) % 60 - 30
    hue = (base_hue + h) % 360
    return (
        f"hsl({hue}, 70%, 55%)",
        f"hsl({hue}, 80%, 40%)",
        f"hsl({hue}, 60%, 70%)",
    )


def render_product_svg(category: str, product_name: str, variant: int = 0, size: int = 280) -> str:
    renderers = {
        "electronics": _render_electronics,
        "fashion": _render_fashion,
        "food": _render_food,
        "beauty": _render_beauty,
        "home": _render_home,
    }
    renderer = renderers.get(category, _render_electronics)
    return renderer(product_name, variant, size)


def _render_electronics(name: str, variant: int, size: int) -> str:
    c1, c2, c3 = _seed_color(name, 220)
    if variant == 0:
        return f'''<svg viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="eg0" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#E8E8ED"/><stop offset="50%" stop-color="#C8C8D0"/><stop offset="100%" stop-color="#A0A0AC"/>
    </linearGradient>
    <linearGradient id="eg1" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#D0D0D8"/><stop offset="100%" stop-color="#8A8A96"/>
    </linearGradient>
    <radialGradient id="eg2" cx="40%" cy="30%"><stop offset="0%" stop-color="#fff" stop-opacity="0.6"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></radialGradient>
    <filter id="es"><feDropShadow dx="0" dy="8" stdDeviation="12" flood-opacity="0.25"/></filter>
  </defs>
  <g filter="url(#es)" transform="translate({size//2},{size//2})">
    <ellipse cx="0" cy="68" rx="55" ry="8" fill="rgba(0,0,0,0.1)"/>
    <path d="M-50,-30 Q-50,-70 -30,-70 L-20,-70 Q-15,-70 -15,-65 L-15,-55 Q-15,-50 -20,-50 L-30,-50 Q-40,-50 -40,-30 L-40,20 Q-40,50 -20,50 L20,50 Q40,50 40,20 L40,-30 Q40,-50 30,-50 L20,-50 Q15,-50 15,-55 L15,-65 Q15,-70 20,-70 L30,-70 Q50,-70 50,-30 L50,30 Q50,70 20,70 L-20,70 Q-50,70 -50,30 Z" fill="url(#eg0)" stroke="#999" stroke-width="1.5"/>
    <ellipse cx="-30" cy="10" rx="22" ry="22" fill="url(#eg1)" stroke="#888" stroke-width="1.5"/>
    <ellipse cx="-30" cy="10" rx="16" ry="16" fill="#2A2A2E"/>
    <ellipse cx="-30" cy="6" rx="8" ry="6" fill="url(#eg2)"/>
    <ellipse cx="30" cy="10" rx="22" ry="22" fill="url(#eg1)" stroke="#888" stroke-width="1.5"/>
    <ellipse cx="30" cy="10" rx="16" ry="16" fill="#2A2A2E"/>
    <ellipse cx="30" cy="6" rx="8" ry="6" fill="url(#eg2)"/>
    <rect x="-8" y="-72" width="16" height="6" rx="3" fill="#B0B0B8"/>
  </g>
</svg>'''
    elif variant == 1:
        return f'''<svg viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="eb0" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F0F0F4"/><stop offset="100%" stop-color="#B8B8C4"/>
    </linearGradient>
    <radialGradient id="eb1" cx="35%" cy="35%"><stop offset="0%" stop-color="{c3}"/><stop offset="100%" stop-color="{c2}"/></radialGradient>
    <filter id="ebs"><feDropShadow dx="0" dy="6" stdDeviation="10" flood-opacity="0.2"/></filter>
  </defs>
  <g filter="url(#ebs)" transform="translate({size//2},{size//2})">
    <ellipse cx="0" cy="55" rx="40" ry="6" fill="rgba(0,0,0,0.08)"/>
    <rect x="-28" y="-50" width="56" height="80" rx="12" fill="url(#eb0)" stroke="#aaa" stroke-width="1"/>
    <rect x="-22" y="-42" width="44" height="52" rx="4" fill="#1A1A1E"/>
    <rect x="-18" y="-38" width="36" height="44" rx="2" fill="{c1}"/>
    <circle cx="0" cy="22" r="8" fill="url(#eb1)" stroke="#fff" stroke-width="1.5"/>
    <rect x="-6" y="36" width="12" height="3" rx="1.5" fill="#C0C0C8"/>
    <circle cx="-10" cy="-52" r="3" fill="#333"/>
  </g>
</svg>'''
    else:
        return f'''<svg viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="ew0" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#E0E0E8"/><stop offset="40%" stop-color="#C0C0CC"/><stop offset="100%" stop-color="#8888A0"/>
    </linearGradient>
    <linearGradient id="ew1" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="{c3}"/><stop offset="100%" stop-color="{c2}"/>
    </linearGradient>
    <filter id="ews"><feDropShadow dx="0" dy="8" stdDeviation="10" flood-opacity="0.2"/></filter>
  </defs>
  <g filter="url(#ews)" transform="translate({size//2},{size//2})">
    <ellipse cx="0" cy="52" rx="50" ry="8" fill="rgba(0,0,0,0.08)"/>
    <rect x="-45" y="-20" width="90" height="55" rx="8" fill="url(#ew0)" stroke="#999" stroke-width="1"/>
    <rect x="-38" y="-14" width="76" height="38" rx="3" fill="#1E1E22"/>
    <circle cx="-38" cy="28" r="16" fill="url(#ew1)" stroke="#aaa" stroke-width="1"/>
    <circle cx="-38" cy="28" r="12" fill="#2A2A30"/>
    <circle cx="0" cy="28" r="10" fill="#333" stroke="#aaa" stroke-width="0.8"/>
    <circle cx="30" cy="28" r="6" fill="#444" stroke="#aaa" stroke-width="0.8"/>
    <rect x="-2" y="40" width="4" height="22" rx="2" fill="#B0B0B8"/>
    <rect x="-12" y="58" width="24" height="4" rx="2" fill="#A0A0AC"/>
  </g>
</svg>'''


def _render_fashion(name: str, variant: int, size: int) -> str:
    c1, c2, c3 = _seed_color(name, 15)
    if variant == 0:
        return f'''<svg viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="fg0" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#2C2C3A"/><stop offset="50%" stop-color="#1A1A28"/><stop offset="100%" stop-color="#0E0E18"/>
    </linearGradient>
    <linearGradient id="fg1" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="rgba(255,255,255,0.15)"/><stop offset="100%" stop-color="rgba(255,255,255,0)"/>
    </linearGradient>
    <filter id="fs"><feDropShadow dx="0" dy="6" stdDeviation="10" flood-opacity="0.25"/></filter>
  </defs>
  <g filter="url(#fs)" transform="translate({size//2},{size//2})">
    <ellipse cx="0" cy="72" rx="45" ry="6" fill="rgba(0,0,0,0.08)"/>
    <path d="M-10,-65 L-30,-50 L-55,-10 L-50,-8 L-30,-40 L-28,65 L-10,70 L-10,-65Z" fill="url(#fg0)"/>
    <path d="M10,-65 L30,-50 L55,-10 L50,-8 L30,-40 L28,65 L10,70 L10,-65Z" fill="url(#fg0)"/>
    <path d="M-10,-65 L-5,-70 L0,-68 L5,-70 L10,-65 L10,70 L-10,70Z" fill="#222230"/>
    <path d="M-10,-65 L-5,-70 L0,-68 L5,-70 L10,-65 L10,-50 L-10,-50Z" fill="url(#fg1)"/>
    <line x1="0" y1="-68" x2="0" y2="70" stroke="#444" stroke-width="0.5" stroke-dasharray="3,3"/>
    <circle cx="-2" cy="-40" r="2.5" fill="#888" stroke="#666" stroke-width="0.5"/>
    <circle cx="-2" cy="-20" r="2.5" fill="#888" stroke="#666" stroke-width="0.5"/>
    <circle cx="-2" cy="0" r="2.5" fill="#888" stroke="#666" stroke-width="0.5"/>
    <rect x="-12" y="-52" width="24" height="4" rx="1" fill="#333"/>
  </g>
</svg>'''
    elif variant == 1:
        return f'''<svg viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="fd0" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="{c1}"/><stop offset="100%" stop-color="{c2}"/>
    </linearGradient>
    <filter id="fds"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-opacity="0.2"/></filter>
  </defs>
  <g filter="url(#fds)" transform="translate({size//2},{size//2})">
    <ellipse cx="0" cy="72" rx="35" ry="5" fill="rgba(0,0,0,0.06)"/>
    <path d="M-5,-65 L-20,-55 L-25,-45 L-18,-45 L-15,-55 L-5,-58Z" fill="url(#fd0)"/>
    <path d="M5,-65 L20,-55 L25,-45 L18,-45 L15,-55 L5,-58Z" fill="url(#fd0)"/>
    <path d="M-18,-45 L-25,10 L-35,70 L35,70 L25,10 L18,-45Z" fill="url(#fd0)" stroke="{c2}" stroke-width="0.5"/>
    <path d="M-5,-65 L5,-65 L5,-58 L-5,-58Z" fill="{c2}"/>
    <path d="M-20,-30 Q0,-20 20,-30" fill="none" stroke="{c2}" stroke-width="0.8"/>
    <rect x="-8" y="-5" width="16" height="1.5" rx="0.5" fill="{c2}" opacity="0.6"/>
    <line x1="0" y1="-58" x2="0" y2="70" stroke="{c2}" stroke-width="0.3" opacity="0.4"/>
  </g>
</svg>'''
    else:
        return f'''<svg viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="fs0" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F5F5F0"/><stop offset="100%" stop-color="#D8D8D0"/>
    </linearGradient>
    <linearGradient id="fs1" x1="0%" y1="100%" x2="0%" y2="0%">
      <stop offset="0%" stop-color="#E8E0D8"/><stop offset="100%" stop-color="#F8F4F0"/>
    </linearGradient>
    <filter id="fss"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-opacity="0.2"/></filter>
  </defs>
  <g filter="url(#fss)" transform="translate({size//2},{size//2})">
    <ellipse cx="0" cy="40" rx="58" ry="8" fill="rgba(0,0,0,0.06)"/>
    <path d="M-50,35 Q-50,10 -35,-5 L-20,-5 Q-18,-20 0,-20 Q18,-20 20,-5 L35,-5 Q50,10 50,35 Z" fill="url(#fs1)" stroke="#C8C0B8" stroke-width="1"/>
    <path d="M-50,35 Q-50,40 -45,40 L45,40 Q50,40 50,35" fill="url(#fs0)" stroke="#C8C0B8" stroke-width="1"/>
    <path d="M-20,-5 Q0,5 20,-5" fill="none" stroke="#B8B0A8" stroke-width="1"/>
    <ellipse cx="-20" cy="20" rx="4" ry="4" fill="#D0C8C0" stroke="#B8B0A8" stroke-width="0.5"/>
    <line x1="-40" y1="38" x2="40" y2="38" stroke="#C0B8B0" stroke-width="0.5"/>
  </g>
</svg>'''


def _render_food(name: str, variant: int, size: int) -> str:
    c1, c2, c3 = _seed_color(name, 35)
    if variant == 0:
        return f'''<svg viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="fp0" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#F5E6D0"/><stop offset="100%" stop-color="#D4A574"/>
    </linearGradient>
    <linearGradient id="fp1" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="{c1}"/><stop offset="100%" stop-color="{c2}"/>
    </linearGradient>
    <filter id="fps"><feDropShadow dx="0" dy="6" stdDeviation="10" flood-opacity="0.2"/></filter>
  </defs>
  <g filter="url(#fps)" transform="translate({size//2},{size//2})">
    <ellipse cx="0" cy="65" rx="35" ry="5" fill="rgba(0,0,0,0.06)"/>
    <rect x="-30" y="-55" width="60" height="115" rx="6" fill="url(#fp0)" stroke="#C4956A" stroke-width="1.5"/>
    <rect x="-24" y="-20" width="48" height="50" rx="3" fill="url(#fp1)"/>
    <rect x="-20" y="-14" width="40" height="8" rx="1" fill="rgba(255,255,255,0.9)"/>
    <rect x="-16" y="0" width="32" height="3" rx="1" fill="rgba(255,255,255,0.6)"/>
    <rect x="-14" y="6" width="28" height="3" rx="1" fill="rgba(255,255,255,0.4)"/>
    <rect x="-24" y="38" width="48" height="16" rx="2" fill="rgba(255,255,255,0.15)"/>
    <rect x="-18" y="42" width="36" height="2" rx="1" fill="rgba(255,255,255,0.4)"/>
    <rect x="-14" y="47" width="28" height="2" rx="1" fill="rgba(255,255,255,0.3)"/>
    <rect x="-24" y="-50" width="48" height="26" rx="3" fill="rgba(255,255,255,0.2)"/>
    <circle cx="0" cy="-37" r="8" fill="rgba(255,255,255,0.3)" stroke="rgba(255,255,255,0.5)" stroke-width="0.5"/>
  </g>
</svg>'''
    elif variant == 1:
        return f'''<svg viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="fb0" cx="45%" cy="40%"><stop offset="0%" stop-color="#FFF8F0"/><stop offset="100%" stop-color="#E8D8C8"/></radialGradient>
    <radialGradient id="fb1" cx="50%" cy="50%"><stop offset="0%" stop-color="{c3}"/><stop offset="80%" stop-color="{c1}"/><stop offset="100%" stop-color="{c2}"/></radialGradient>
    <filter id="fbs"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-opacity="0.15"/></filter>
  </defs>
  <g filter="url(#fbs)" transform="translate({size//2},{size//2})">
    <ellipse cx="0" cy="30" rx="55" ry="8" fill="rgba(0,0,0,0.06)"/>
    <ellipse cx="0" cy="20" rx="55" ry="30" fill="url(#fb0)" stroke="#C8B8A8" stroke-width="1.2"/>
    <ellipse cx="0" cy="10" rx="45" ry="22" fill="url(#fb1)"/>
    <ellipse cx="-10" cy="5" rx="8" ry="6" fill="rgba(255,255,255,0.3)"/>
    <ellipse cx="12" cy="12" rx="6" ry="4" fill="rgba(255,255,255,0.2)"/>
    <ellipse cx="0" cy="20" rx="55" ry="30" fill="none" stroke="#C8B8A8" stroke-width="0.8"/>
    <path d="M-50,-10 Q-55,-15 -50,-20 Q-40,-30 0,-32 Q40,-30 50,-20 Q55,-15 50,-10" fill="none" stroke="#D0C0B0" stroke-width="0.6"/>
  </g>
</svg>'''
    else:
        return f'''<svg viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="fz0" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#8B6914"/><stop offset="100%" stop-color="#6B4E0A"/>
    </linearGradient>
    <linearGradient id="fz1" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="{c3}"/><stop offset="100%" stop-color="{c1}"/>
    </linearGradient>
    <filter id="fzs"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-opacity="0.2"/></filter>
  </defs>
  <g filter="url(#fzs)" transform="translate({size//2},{size//2})">
    <ellipse cx="0" cy="62" rx="35" ry="5" fill="rgba(0,0,0,0.06)"/>
    <path d="M-25,-55 L-30,55 Q-30,60 -25,60 L25,60 Q30,60 30,55 L25,-55 Z" fill="url(#fz1)" stroke="{c2}" stroke-width="1"/>
    <rect x="-22" y="-20" width="44" height="40" rx="2" fill="rgba(255,255,255,0.85)"/>
    <rect x="-16" y="-12" width="32" height="5" rx="1" fill="{c2}"/>
    <rect x="-14" y="-3" width="28" height="3" rx="1" fill="#888"/>
    <rect x="-12" y="3" width="24" height="2" rx="1" fill="#aaa"/>
    <rect x="-12" y="8" width="24" height="2" rx="1" fill="#aaa"/>
    <path d="M-20,-55 Q-10,-62 0,-58 Q10,-62 20,-55" fill="none" stroke="{c2}" stroke-width="1.5"/>
    <rect x="-28" y="-56" width="56" height="4" rx="2" fill="url(#fz0)"/>
  </g>
</svg>'''


def _render_beauty(name: str, variant: int, size: int) -> str:
    c1, c2, c3 = _seed_color(name, 320)
    if variant == 0:
        return f'''<svg viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bb0" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFF5F8"/><stop offset="50%" stop-color="#F8E8F0"/><stop offset="100%" stop-color="#E8D0E0"/>
    </linearGradient>
    <linearGradient id="bb1" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="{c3}"/><stop offset="100%" stop-color="{c2}"/>
    </linearGradient>
    <linearGradient id="bb2" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#F0E0E8"/><stop offset="100%" stop-color="#D8C0D0"/>
    </linearGradient>
    <filter id="bbs"><feDropShadow dx="0" dy="6" stdDeviation="10" flood-opacity="0.15"/></filter>
  </defs>
  <g filter="url(#bbs)" transform="translate({size//2},{size//2})">
    <ellipse cx="0" cy="68" rx="30" ry="4" fill="rgba(0,0,0,0.06)"/>
    <rect x="-22" y="-30" width="44" height="95" rx="10" fill="url(#bb0)" stroke="#D8C0D0" stroke-width="1"/>
    <rect x="-22" y="-30" width="44" height="95" rx="10" fill="url(#bb1)" opacity="0.15"/>
    <rect x="-14" y="-55" width="28" height="28" rx="4" fill="url(#bb2)" stroke="#C8B0C0" stroke-width="1"/>
    <rect x="-10" y="-58" width="20" height="6" rx="3" fill="#E0D0D8" stroke="#C8B0C0" stroke-width="0.5"/>
    <rect x="-16" y="10" width="32" height="30" rx="3" fill="rgba(255,255,255,0.5)"/>
    <rect x="-12" y="16" width="24" height="4" rx="1" fill="{c2}" opacity="0.8"/>
    <rect x="-10" y="24" width="20" height="2" rx="1" fill="#999"/>
    <rect x="-8" y="30" width="16" height="2" rx="1" fill="#bbb"/>
    <ellipse cx="0" cy="-5" rx="8" ry="8" fill="none" stroke="{c2}" stroke-width="0.8" opacity="0.5"/>
  </g>
</svg>'''
    elif variant == 1:
        return f'''<svg viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bt0" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#F8F0F4"/><stop offset="100%" stop-color="#E0D0D8"/>
    </linearGradient>
    <linearGradient id="bt1" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="{c1}"/><stop offset="100%" stop-color="{c2}"/>
    </linearGradient>
    <filter id="bts"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-opacity="0.15"/></filter>
  </defs>
  <g filter="url(#bts)" transform="translate({size//2},{size//2})">
    <ellipse cx="0" cy="62" rx="22" ry="4" fill="rgba(0,0,0,0.06)"/>
    <path d="M-16,-35 Q-18,-35 -18,-33 L-20,55 Q-20,60 -15,60 L15,60 Q20,60 20,55 L18,-33 Q18,-35 16,-35 Z" fill="url(#bt0)" stroke="#D0C0C8" stroke-width="1"/>
    <rect x="-10" y="-50" width="20" height="18" rx="3" fill="url(#bt1)"/>
    <rect x="-6" y="-52" width="12" height="4" rx="2" fill="{c2}"/>
    <rect x="-14" y="0" width="28" height="20" rx="2" fill="rgba(255,255,255,0.6)"/>
    <rect x="-10" y="4" width="20" height="3" rx="1" fill="{c2}" opacity="0.7"/>
    <rect x="-8" y="10" width="16" height="2" rx="1" fill="#999"/>
    <circle cx="0" cy="-15" r="6" fill="none" stroke="{c2}" stroke-width="0.6" opacity="0.4"/>
  </g>
</svg>'''
    else:
        return f'''<svg viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="bc0" cx="40%" cy="40%"><stop offset="0%" stop-color="#FFF8FA"/><stop offset="100%" stop-color="#E8D8E0"/></radialGradient>
    <linearGradient id="bc1" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="{c3}"/><stop offset="100%" stop-color="{c1}"/>
    </linearGradient>
    <filter id="bcs"><feDropShadow dx="0" dy="4" stdDeviation="8" flood-opacity="0.15"/></filter>
  </defs>
  <g filter="url(#bcs)" transform="translate({size//2},{size//2})">
    <ellipse cx="0" cy="30" rx="45" ry="6" fill="rgba(0,0,0,0.05)"/>
    <ellipse cx="0" cy="20" rx="42" ry="12" fill="url(#bc0)" stroke="#D0C0C8" stroke-width="1"/>
    <ellipse cx="0" cy="10" rx="42" ry="12" fill="url(#bc1)" stroke="{c2}" stroke-width="0.8"/>
    <ellipse cx="0" cy="10" rx="42" ry="12" fill="url(#bc0)" opacity="0.3"/>
    <ellipse cx="0" cy="10" rx="30" ry="8" fill="none" stroke="rgba(255,255,255,0.4)" stroke-width="0.5"/>
    <circle cx="0" cy="10" r="4" fill="{c2}" opacity="0.5"/>
    <text x="0" y="14" text-anchor="middle" font-size="4" fill="{c2}" font-weight="600" opacity="0.8">●</text>
  </g>
</svg>'''


def _render_home(name: str, variant: int, size: int) -> str:
    c1, c2, c3 = _seed_color(name, 180)
    if variant == 0:
        return f'''<svg viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="hl0" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FFF8F0"/><stop offset="100%" stop-color="#F0E0D0"/>
    </linearGradient>
    <linearGradient id="hl1" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#FFE4B5"/><stop offset="100%" stop-color="#DEB887"/>
    </linearGradient>
    <filter id="hls"><feDropShadow dx="0" dy="6" stdDeviation="10" flood-opacity="0.15"/></filter>
  </defs>
  <g filter="url(#hls)" transform="translate({size//2},{size//2})">
    <ellipse cx="0" cy="70" rx="30" ry="4" fill="rgba(0,0,0,0.05)"/>
    <path d="M-20,-50 Q-25,-50 -28,-35 L-25,0 Q-25,2 -23,2 L23,2 Q25,2 25,0 L28,-35 Q25,-50 20,-50 Z" fill="url(#hl0)" stroke="#D8C8B8" stroke-width="1"/>
    <ellipse cx="0" cy="-50" rx="22" ry="6" fill="url(#hl0)" stroke="#D8C8B8" stroke-width="1"/>
    <ellipse cx="0" cy="-28" rx="6" ry="4" fill="url(#hl1)" opacity="0.8"/>
    <rect x="-3" y="2" width="6" height="62" rx="3" fill="#8B7355" stroke="#6B5335" stroke-width="0.5"/>
    <ellipse cx="0" cy="66" rx="18" ry="5" fill="#A08060" stroke="#8B7355" stroke-width="0.8"/>
  </g>
</svg>'''
    elif variant == 1:
        return f'''<svg viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="hv0" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="{c3}"/><stop offset="100%" stop-color="{c2}"/>
    </linearGradient>
    <filter id="hvs"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-opacity="0.15"/></filter>
  </defs>
  <g filter="url(#hvs)" transform="translate({size//2},{size//2})">
    <ellipse cx="0" cy="62" rx="28" ry="4" fill="rgba(0,0,0,0.05)"/>
    <path d="M-22,60 Q-30,20 -18,-20 Q-10,-45 0,-48 Q10,-45 18,-20 Q30,20 22,60 Z" fill="url(#hv0)" stroke="{c2}" stroke-width="1"/>
    <path d="M-22,60 Q-30,20 -18,-20 Q-10,-45 0,-48 Q10,-45 18,-20 Q30,20 22,60" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="8"/>
    <ellipse cx="0" cy="60" rx="22" ry="4" fill="{c2}"/>
    <ellipse cx="-6" cy="-30" rx="3" ry="2" fill="rgba(255,255,255,0.3)"/>
  </g>
</svg>'''
    else:
        return f'''<svg viewBox="0 0 {size} {size}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="hc0" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F5EDE5"/><stop offset="100%" stop-color="#D8C8B8"/>
    </linearGradient>
    <linearGradient id="hc1" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#C8B8A0"/><stop offset="100%" stop-color="#A89878"/>
    </linearGradient>
    <filter id="hcs"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-opacity="0.15"/></filter>
  </defs>
  <g filter="url(#hcs)" transform="translate({size//2},{size//2})">
    <ellipse cx="0" cy="45" rx="40" ry="5" fill="rgba(0,0,0,0.05)"/>
    <path d="M-35,40 L-35,-10 Q-35,-20 -25,-20 L25,-20 Q35,-20 35,-10 L35,40 Z" fill="url(#hc0)" stroke="#C0B0A0" stroke-width="1"/>
    <rect x="-30" y="-15" width="60" height="50" rx="2" fill="url(#hc1)" opacity="0.3"/>
    <path d="M-35,-20 L-35,-50 Q0,-65 35,-50 L35,-20" fill="none" stroke="#B0A090" stroke-width="2.5" stroke-linecap="round"/>
    <rect x="-28" y="0" width="56" height="3" rx="1" fill="#B8A898"/>
    <rect x="-25" y="8" width="50" height="25" rx="1" fill="url(#hc1)" opacity="0.2"/>
    <circle cx="-28" cy="42" r="4" fill="#A89878" stroke="#988868" stroke-width="0.5"/>
    <circle cx="28" cy="42" r="4" fill="#A89878" stroke="#988868" stroke-width="0.5"/>
  </g>
</svg>'''
