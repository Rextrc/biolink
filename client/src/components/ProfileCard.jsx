import { useState, useEffect, useRef } from 'react';
import { Github, Linkedin, Twitter, Mail, Instagram, Youtube, Twitch, MessageCircle, Globe, Camera } from 'lucide-react';
import { DEFAULT_SITE_CFG } from '../utils/siteConfig';

const MONO = "'JetBrains Mono', 'Courier New', monospace";
const DISPLAY = "'Space Grotesk', Inter, sans-serif";

/* Film-grain overlay, inlined so it costs no request */
const NOISE = `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

/* Base URL each platform is prefixed with when a bare username is entered
   instead of a full link (e.g. "olik" -> "https://github.com/olik"). A value
   that already looks like a URL (has a scheme) is left untouched. */
export const SOCIAL_BASE = {
  github:      'https://github.com/',
  twitter:     'https://twitter.com/',
  linkedin:    'https://linkedin.com/in/',
  instagram:   'https://instagram.com/',
  photography: 'https://instagram.com/',
  youtube:     'https://youtube.com/@',
  twitch:      'https://twitch.tv/',
  discord:     'https://discord.gg/',
  website:     'https://',
};

export function resolveSocialUrl(platform, raw) {
  if (!raw) return undefined;
  const v = raw.trim().replace(/^@/, '');
  if (!v) return undefined;
  if (/^https?:\/\//i.test(v)) return v;
  const base = SOCIAL_BASE[platform];
  return base ? `${base}${v.replace(/^\/+/, '')}` : `https://${v}`;
}

/* Accent theming — every red in the card derives from cfg.accent, so a page can
   pick its own colour without forking the design. */
const DEFAULT_ACCENT = '#ff3333';

function hexToRgb(hex) {
  const m = /^#?([a-f\d]{3}|[a-f\d]{6})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/** rgba() string for the accent, falling back to the default red if unparseable. */
function accentRgba(hex, alpha) {
  const rgb = hexToRgb(hex) || hexToRgb(DEFAULT_ACCENT);
  return `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha})`;
}

/* Ember particles drifting up behind the card — fixed layout so it never reshuffles */
const EMBERS = [
  { l: 8,  s: 3, d: 0,    t: 13 }, { l: 16, s: 2, d: 4.2, t: 16 },
  { l: 24, s: 2, d: 1.5,  t: 11 }, { l: 33, s: 3, d: 6.1, t: 15 },
  { l: 41, s: 2, d: 2.8,  t: 12 }, { l: 52, s: 3, d: 0.9, t: 17 },
  { l: 60, s: 2, d: 5.3,  t: 10 }, { l: 68, s: 2, d: 3.4, t: 14 },
  { l: 76, s: 3, d: 7.2,  t: 12 }, { l: 84, s: 2, d: 1.1, t: 16 },
  { l: 91, s: 2, d: 4.8,  t: 11 }, { l: 47, s: 2, d: 8.5, t: 18 },
];

/*
 * The olik.app profile card. Purely driven by `cfg` (same shape as
 * DEFAULT_SITE_CFG) so it renders identically for the owner's page and any
 * user page created via /create. Owns only local interaction effects
 * (cursor tilt, live clock, click bursts); data fetching lives in the parent.
 *
 * Props:
 *   cfg        — the profile config object
 *   ready      — gates the card entrance animation
 *   viewCount  — number to show in the watermark, or null to hide
 *   nowPlaying — Spotify now-playing payload, or null (owner page only)
 *   brand      — watermark label, e.g. "olik.app" or "olik.app/jane"
 *   cta        — optional big button { label, href } shown above the socials
 */
export default function ProfileCard({ cfg, ready = true, viewCount = null, nowPlaying = null, brand, cta = null }) {
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [clock, setClock] = useState('');
  const [bursts, setBursts] = useState([]);
  const cardRef = useRef(null);

  const accent = hexToRgb(cfg.accent) ? cfg.accent : DEFAULT_ACCENT;
  const A = (a) => accentRgba(accent, a);

  // First letter for the fallback avatar. Skip leading punctuation so an
  // @-prefixed handle shows "o." rather than "@.".
  const monogram = ((cfg.hero_name || '').match(/[a-z0-9]/i)?.[0] || 'o').toLowerCase();

  // Live clock in the card's own timezone (not the visitor's) — ticks every second.
  useEffect(() => {
    const tz = cfg.timezone || DEFAULT_SITE_CFG.timezone;
    const fmt = () => {
      try {
        setClock(new Intl.DateTimeFormat('en-US', {
          timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
        }).format(new Date()));
      } catch { setClock(''); }
    };
    fmt();
    const t = setInterval(fmt, 1000);
    return () => clearInterval(t);
  }, [cfg.timezone]);

  useEffect(() => {
    const onMove = (e) => {
      const el = cardRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const x = (e.clientX - cx) / (window.innerWidth / 2);
      const y = (e.clientY - cy) / (window.innerHeight / 2);
      const clamp = (v) => Math.max(-1, Math.min(1, v));
      setTilt({ x: clamp(y) * -14, y: clamp(x) * 14 });
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, []);

  const skills = cfg.skills?.length ? cfg.skills : [];
  const links = cfg.links || {};
  const mailHref = links.email ? `mailto:${links.email}` : undefined;

  const socials = [
    { key: 'github',      label: 'GitHub',           href: resolveSocialUrl('github', links.github),           Icon: Github },
    { key: 'twitter',     label: 'Twitter',          href: resolveSocialUrl('twitter', links.twitter),         Icon: Twitter },
    { key: 'linkedin',    label: 'LinkedIn',         href: resolveSocialUrl('linkedin', links.linkedin),       Icon: Linkedin },
    { key: 'instagram',   label: 'Instagram',        href: resolveSocialUrl('instagram', links.instagram),     Icon: Instagram },
    { key: 'photography', label: 'Photography (IG)', href: resolveSocialUrl('photography', links.photography), Icon: Camera },
    { key: 'youtube',     label: 'YouTube',          href: resolveSocialUrl('youtube', links.youtube),         Icon: Youtube },
    { key: 'twitch',      label: 'Twitch',           href: resolveSocialUrl('twitch', links.twitch),           Icon: Twitch },
    { key: 'discord',     label: 'Discord',          href: resolveSocialUrl('discord', links.discord),         Icon: MessageCircle },
    { key: 'website',     label: 'Website',          href: resolveSocialUrl('website', links.website),         Icon: Globe },
    { key: 'email',       label: 'Email',            href: mailHref,                                           Icon: Mail },
  ].filter(s => s.href);

  // Small ember burst radiating from wherever a social icon was clicked.
  function triggerBurst(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const id = `${Date.now()}-${Math.random()}`;
    const particles = Array.from({ length: 10 }, (_, i) => {
      const angle = (360 / 10) * i + (Math.random() * 24 - 12);
      const dist = 30 + Math.random() * 22;
      const rad = (angle * Math.PI) / 180;
      return { dx: Math.cos(rad) * dist, dy: Math.sin(rad) * dist, warm: i % 2 === 0 };
    });
    setBursts(b => [...b, { id, x: r.left + r.width / 2, y: r.top + r.height / 2, particles }]);
    setTimeout(() => setBursts(b => b.filter(burst => burst.id !== id)), 650);
  }

  return (
    <div style={{
      minHeight: '100dvh', background: '#050505', color: '#fff', fontFamily: 'Inter, sans-serif',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      position: 'relative', overflow: 'hidden', padding: '32px 18px',
    }}>
      <style>{`
        @keyframes cardIn { from { opacity: 0; transform: translateY(16px) scale(0.97); } to { opacity: 1; transform: none; } }
        @keyframes breathe { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
        @keyframes haloPulse { 0%, 100% { opacity: 0.5; transform: translate(-50%,-50%) scale(1); } 50% { opacity: 0.85; transform: translate(-50%,-50%) scale(1.12); } }
        @keyframes ember {
          0%   { transform: translateY(0) translateX(0); opacity: 0; }
          8%   { opacity: 0.65; }
          60%  { opacity: 0.35; }
          100% { transform: translateY(-108vh) translateX(14px); opacity: 0; }
        }
        ::selection { background: ${A(0.85)}; color: #fff; }

        .icon-btn {
          display: inline-flex; align-items: center; justify-content: center;
          width: 44px; height: 44px; border-radius: 50%;
          background: rgba(255,255,255,0.035); border: 1px solid rgba(255,255,255,0.1);
          color: rgba(255,255,255,0.6); text-decoration: none;
          transition: transform 0.22s cubic-bezier(.22,1,.36,1), border-color 0.22s ease, color 0.22s ease, box-shadow 0.22s ease, background 0.22s ease;
        }
        .icon-btn:hover {
          transform: translateY(-4px); color: #fff;
          border-color: ${A(0.65)}; background: ${A(0.08)};
          box-shadow: 0 8px 24px -8px ${A(0.45)};
        }
        a:focus-visible { outline: 2px solid ${accent}; outline-offset: 3px; border-radius: 50%; }

        @keyframes eqBounce { 0%, 100% { height: 3px; } 50% { height: 13px; } }
        .eq-bar { width: 3px; border-radius: 2px; background: #1DB954; animation: eqBounce 0.9s ease-in-out infinite; }
        .now-playing { transition: border-color 0.2s ease, background 0.2s ease, transform 0.2s ease; }
        .now-playing:hover { border-color: rgba(29,185,84,0.5); background: rgba(29,185,84,0.1); transform: translateY(-2px); }

        @keyframes burstFly {
          0%   { transform: translate(0, 0) scale(1); opacity: 1; }
          65%  { transform: translate(calc(var(--dx) * 0.8), calc(var(--dy) * 0.8)) scale(1); opacity: 1; }
          100% { transform: translate(var(--dx), var(--dy)) scale(0.3); opacity: 0; }
        }
        .burst-particle {
          position: absolute; top: -3px; left: -3px; width: 6px; height: 6px; border-radius: 50%;
          animation: burstFly 0.6s ease-out forwards;
        }
      `}</style>

      {/* Halo behind the card */}
      <div style={{
        position: 'fixed', top: '50%', left: '50%', width: 640, height: 640, zIndex: 0,
        transform: 'translate(-50%,-50%)', pointerEvents: 'none',
        background: `radial-gradient(circle, ${A(0.1)} 0%, transparent 62%)`,
        animation: 'haloPulse 9s ease-in-out infinite',
      }} />

      {/* Embers */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }}>
        {EMBERS.map((p, i) => (
          <span key={i} style={{
            position: 'absolute', bottom: -12, left: `${p.l}%`, width: p.s, height: p.s,
            borderRadius: '50%', background: A(0.55),
            boxShadow: `0 0 ${p.s * 3}px ${A(0.5)}`,
            animation: `ember ${p.t}s linear ${p.d}s infinite`,
            opacity: 0,
          }} />
        ))}
      </div>

      {/* Grain — behind the card so backdrop-blur softens it (see CLAUDE.md note) */}
      <div style={{ position: 'fixed', inset: 0, zIndex: 1, pointerEvents: 'none', backgroundImage: NOISE, opacity: 0.025 }} />

      {/* Ember bursts fired from clicked social icons */}
      {bursts.map(burst => (
        <div key={burst.id} style={{ position: 'fixed', left: burst.x, top: burst.y, zIndex: 50, pointerEvents: 'none' }}>
          {burst.particles.map((p, i) => (
            <span key={i} className="burst-particle" style={{
              '--dx': `${p.dx}px`, '--dy': `${p.dy}px`,
              background: p.warm ? accent : A(0.55),
              boxShadow: `0 0 6px ${p.warm ? A(0.7) : A(0.45)}`,
            }} />
          ))}
        </div>
      ))}

      {/* Profile card */}
      <div
        ref={cardRef}
        style={{
          position: 'relative', zIndex: 2,
          width: 'min(100%, 400px)',
          background: 'rgba(13,13,15,0.6)',
          backdropFilter: 'blur(24px) saturate(1.3)',
          WebkitBackdropFilter: 'blur(24px) saturate(1.3)',
          border: '1px solid rgba(255,255,255,0.09)',
          borderRadius: 24,
          padding: '44px 34px 38px',
          textAlign: 'center',
          boxShadow: `0 30px 90px -20px rgba(0,0,0,0.85), 0 0 70px -28px ${A(0.4)}, inset 0 1px 0 rgba(255,255,255,0.06), ${tilt.y * 1.4}px ${-tilt.x * 1.4}px 40px -18px ${A(0.35)}`,
          transform: `perspective(700px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          transition: 'transform 0.15s ease-out, box-shadow 0.15s ease-out',
          animation: ready ? 'cardIn 0.8s cubic-bezier(.22,1,.36,1) both' : 'none',
          opacity: ready ? undefined : 0,
        }}>

        {/* Sheen — a light source that moves opposite the tilt, like glare on glass */}
        <div style={{
          position: 'absolute', inset: 0, borderRadius: 24, pointerEvents: 'none', zIndex: 1,
          background: `radial-gradient(600px circle at ${50 - tilt.y * 3.2}% ${50 + tilt.x * 3.2}%, rgba(255,255,255,0.06), transparent 60%)`,
          transition: 'background 0.15s ease-out',
        }} />

        {/* Avatar */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 22 }}>
          <div style={{
            width: 96, height: 96, borderRadius: '50%', overflow: 'hidden',
            border: `2px solid ${A(0.75)}`,
            boxShadow: `0 0 28px -4px ${A(0.55)}`,
            background: '#0b0b0d',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            {cfg.avatar_url ? (
              <img src={cfg.avatar_url} alt={cfg.hero_name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            ) : (
              <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: 40, lineHeight: 1, color: '#fff', letterSpacing: '-0.03em' }}>
                {monogram}<span style={{ color: accent }}>.</span>
              </span>
            )}
          </div>
        </div>

        {/* Name */}
        <h1 style={{
          fontFamily: DISPLAY, fontWeight: 700, fontSize: 32, letterSpacing: '-0.03em',
          margin: 0, lineHeight: 1.1, textShadow: '0 0 26px rgba(255,255,255,0.22)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
        }}>
          <span>{cfg.hero_name}<span style={{ color: accent }}>.</span></span>
          {cfg.verified && (
            <svg width="22" height="22" viewBox="0 0 40 40" fill="none" title="Verified" style={{ flexShrink: 0 }}>
              <path d="M20 2.5L24.33 7.13L30.5 5.77L31.87 11.94L37.5 16.27L34.9 22L37.5 27.73L31.87 32.06L30.5 38.23L24.33 36.87L20 41.5L15.67 36.87L9.5 38.23L8.13 32.06L2.5 27.73L5.1 22L2.5 16.27L8.13 11.94L9.5 5.77L15.67 7.13L20 2.5Z" fill="#0095F6"/>
              <path d="M13 21.5L17.5 26L27 16" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          )}
        </h1>

        {/* Role */}
        <div style={{ fontFamily: MONO, fontSize: 11.5, letterSpacing: '0.3em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.4)', marginTop: 10 }}>
          {cfg.hero_role}
        </div>

        {/* Status */}
        {(cfg.hero_badge || clock) && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 16, flexWrap: 'wrap' }}>
            {cfg.hero_badge && <>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#2fd575', boxShadow: '0 0 9px rgba(47,213,117,0.6)', animation: 'breathe 2.6s ease-in-out infinite' }} />
              <span style={{ fontFamily: MONO, fontSize: 11.5, letterSpacing: '0.08em', color: 'rgba(255,255,255,0.42)' }}>{cfg.hero_badge}</span>
            </>}
            {cfg.hero_badge && clock && <span style={{ color: 'rgba(255,255,255,0.2)' }}>·</span>}
            {clock && (
              <span style={{ fontFamily: MONO, fontSize: 11.5, letterSpacing: '0.06em', color: 'rgba(255,255,255,0.3)' }}>{clock}</span>
            )}
          </div>
        )}

        {/* Bio */}
        {cfg.hero_sub && (
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.55)', lineHeight: 1.75, margin: '20px auto 0', maxWidth: '30ch' }}>
            {cfg.hero_sub}
          </p>
        )}

        {/* Divider */}
        <div style={{ height: 1, margin: '26px 10px', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent)' }} />

        {/* Skills */}
        {skills.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 8, rowGap: 6, fontFamily: MONO, fontSize: 11, color: 'rgba(255,255,255,0.34)', letterSpacing: '0.03em', padding: '0 4px' }}>
            {skills.map((s, i) => (
              <span key={s} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                {s}
                {i < skills.length - 1 && <span style={{ color: A(0.55) }}>·</span>}
              </span>
            ))}
          </div>
        )}

        {/* Optional call-to-action button (main landing only) */}
        {cta && (
          <a href={cta.href} style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            marginTop: 22, padding: '10px 16px', borderRadius: 12, textDecoration: 'none',
            background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.14)',
            color: 'rgba(255,255,255,0.92)', fontWeight: 500, fontSize: 14,
          }}>
            {cta.label} <span aria-hidden style={{ opacity: 0.6 }}>→</span>
          </a>
        )}

        {/* Socials */}
        {socials.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginTop: 26 }}>
            {socials.map(({ key, label, href, Icon }) => (
              <a key={key} href={href} className="icon-btn" aria-label={label} title={label}
                target={key === 'email' ? undefined : '_blank'} rel="noreferrer" onClick={triggerBurst}>
                <Icon size={18} strokeWidth={1.8} />
              </a>
            ))}
          </div>
        )}

        {/* Now playing — only rendered while music is actually playing */}
        {nowPlaying?.isPlaying && (
          <div style={{ marginTop: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, marginBottom: 9 }}>
              <span style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 13 }}>
                <span className="eq-bar" style={{ animationDelay: '0s' }} />
                <span className="eq-bar" style={{ animationDelay: '0.2s' }} />
                <span className="eq-bar" style={{ animationDelay: '0.4s' }} />
              </span>
              <span style={{ fontFamily: MONO, fontSize: 10.5, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'rgba(29,185,84,0.85)' }}>
                Now playing
              </span>
            </div>
            <a href={nowPlaying.trackUrl} target="_blank" rel="noreferrer" className="now-playing" style={{
              display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left', textDecoration: 'none',
              background: 'rgba(29,185,84,0.05)', border: '1px solid rgba(29,185,84,0.22)',
              borderRadius: 13, padding: '9px 12px',
            }}>
              {nowPlaying.albumArt && (
                <img src={nowPlaying.albumArt} alt="" style={{ width: 34, height: 34, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
                  onError={e => { e.currentTarget.style.display = 'none'; }} />
              )}
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 12.5, color: '#fff', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {nowPlaying.track}
                </div>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {nowPlaying.artist}
                </div>
              </div>
            </a>
          </div>
        )}
      </div>

      {/* Watermark */}
      <div style={{
        position: 'fixed', bottom: 16, left: 0, right: 0, zIndex: 2, textAlign: 'center',
        fontFamily: MONO, fontSize: 10, letterSpacing: '0.22em', color: 'rgba(255,255,255,0.18)',
        pointerEvents: 'none',
      }}>
        © {new Date().getFullYear()} {brand || `${(cfg.hero_name || 'olik').toLowerCase()}.app`}
        {viewCount != null && <> · {viewCount.toLocaleString()} visits</>}
      </div>
    </div>
  );
}
