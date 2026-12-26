import { useEffect, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  Compass,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { BriefAnalysisResult } from '../types/brief';
import type { AppView } from './Header';
import type { ResolutionTab } from './ResolveView';

export type AnalysisFilterPreset = 'all' | 'confirmed' | 'unclear' | 'missing';

interface OrbitalHomeProps {
  analysisResult: BriefAnalysisResult | null;
  checklistCompleted: number;
  checklistTotal: number;
  onNavigateView: (
    view: AppView,
    options?: {
      analysisFilter?: AnalysisFilterPreset;
      resolveTab?: ResolutionTab;
    }
  ) => void;
  onNewProject: () => void;
  onOpenHelpChat: () => void;
}

interface MainOrbitConfig {
  id: 1 | 2 | 3;
  label: string;
  targetView: 'workspace' | 'resolution-center' | 'management';
  radius: number;
  tiltXDeg: number; // Elevation tilt creating 3D ellipse perspective
  tiltZDeg: number; // Axial roll tilt
  wobbleAmpDeg: number;
  wobbleSpeed: number;
  speedRadPerSec: number; // + CW, - CCW
  startAngle: number;
  strokeColor: string;
  cometColor: string;
  glow: string;
  shadow: string;
  border: string;
  iconColor: string;
  labelGlow: string;
  orbSize: number;
  Icon: typeof Sparkles;
}

const MAIN_ORBITS: MainOrbitConfig[] = [
  {
    id: 1,
    label: 'PROJECT WORKSPACE',
    targetView: 'workspace',
    radius: 210,
    tiltXDeg: 40,
    tiltZDeg: -12,
    wobbleAmpDeg: 3.2,
    wobbleSpeed: 0.38,
    speedRadPerSec: 0.36, // Clockwise, inner orbit
    startAngle: -0.45,
    strokeColor: 'rgba(167, 139, 250, 0.72)',
    cometColor: '#c4b5fd',
    glow: 'rgba(139, 92, 246, 0.55)',
    shadow: 'rgba(139, 92, 246, 0.8)',
    border: 'border-violet-300/80',
    iconColor: 'text-violet-100',
    labelGlow: '0 0 18px rgba(139, 92, 246, 0.75)',
    orbSize: 48,
    Icon: Sparkles,
  },
  {
    id: 2,
    label: 'RESOLUTION CENTER',
    targetView: 'resolution-center',
    radius: 328,
    tiltXDeg: 34,
    tiltZDeg: 10,
    wobbleAmpDeg: 3.6,
    wobbleSpeed: 0.29,
    speedRadPerSec: -0.24, // Anti-clockwise, middle orbit
    startAngle: 2.05,
    strokeColor: 'rgba(34, 211, 238, 0.72)',
    cometColor: '#67e8f9',
    glow: 'rgba(34, 211, 238, 0.55)',
    shadow: 'rgba(34, 211, 238, 0.82)',
    border: 'border-cyan-200/85',
    iconColor: 'text-cyan-100',
    labelGlow: '0 0 18px rgba(34, 211, 238, 0.75)',
    orbSize: 52,
    Icon: Compass,
  },
  {
    id: 3,
    label: 'PROJECT MANAGEMENT',
    targetView: 'management',
    radius: 446,
    tiltXDeg: 28,
    tiltZDeg: -5,
    wobbleAmpDeg: 2.8,
    wobbleSpeed: 0.22,
    speedRadPerSec: 0.16, // Clockwise, outer orbit (distinct speed & tilt)
    startAngle: 0.55,
    strokeColor: 'rgba(96, 165, 250, 0.68)',
    cometColor: '#93c5fd',
    glow: 'rgba(59, 130, 246, 0.52)',
    shadow: 'rgba(96, 165, 250, 0.78)',
    border: 'border-blue-300/80',
    iconColor: 'text-blue-100',
    labelGlow: '0 0 18px rgba(59, 130, 246, 0.72)',
    orbSize: 54,
    Icon: Layers,
  },
];

// Exact 3D orbital projection with perspective depth
function projectOrbitPoint(
  angle: number,
  radius: number,
  tiltXRad: number,
  tiltZRad: number,
  fov = 1150
): { x: number; y: number; z: number; scale: number } {
  const x0 = Math.cos(angle) * radius;
  const z0 = Math.sin(angle) * radius;

  const y1 = -z0 * Math.sin(tiltXRad);
  const z1 = z0 * Math.cos(tiltXRad);

  const x2 = x0 * Math.cos(tiltZRad) - y1 * Math.sin(tiltZRad);
  const y2 = x0 * Math.sin(tiltZRad) + y1 * Math.cos(tiltZRad);

  const p = fov / Math.max(240, fov - z1);
  return { x: x2 * p, y: y2 * p, z: z1, scale: p };
}

function buildArcPath(
  cx: number,
  cy: number,
  startAngle: number,
  endAngle: number,
  segments: number,
  radius: number,
  tiltXRad: number,
  tiltZRad: number
): string {
  const pts: string[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = startAngle + ((endAngle - startAngle) * i) / segments;
    const { x, y } = projectOrbitPoint(a, radius, tiltXRad, tiltZRad);
    pts.push(`${i === 0 ? 'M' : 'L'} ${(cx + x).toFixed(1)} ${(cy + y).toFixed(1)}`);
  }
  return pts.join(' ');
}

interface FireflyParticle {
  angle: number;
  burstRadius: number;
  swirl: number;
  size: number;
  hue: string;
  alpha: number;
  phase: number;
  ambientX: number; // normalized 0..1
  ambientY: number; // normalized 0..1
  ambientVx: number;
  ambientVy: number;
  delay: number;
}

const FIREFLY_COLORS = [
  '255, 245, 200', // warm firefly gold
  '103, 232, 249', // cyan light sphere
  '196, 181, 253', // soft violet
  '147, 197, 253', // electric blue
  '255, 255, 255', // star white
  '110, 231, 183', // emerald spark
];

function createFireflies(count = 260): FireflyParticle[] {
  const golden = 2.399963229728653;
  return Array.from({ length: count }, (_, i) => {
    const frac = i / count;
    const angle = i * golden + ((i % 7) - 3) * 0.08;
    const radiusSpread = 0.2 + Math.sqrt((i % 97) / 97) * 0.95;
    return {
      angle,
      burstRadius: radiusSpread,
      swirl: (i % 2 === 0 ? 1 : -1) * (0.45 + (i % 5) * 0.2),
      size: i % 11 === 0 ? 3.8 : i % 4 === 0 ? 2.6 : 1.5 + (i % 3) * 0.55,
      hue: FIREFLY_COLORS[i % FIREFLY_COLORS.length],
      alpha: 0.45 + ((i * 19) % 55) / 100,
      phase: frac * Math.PI * 2,
      ambientX: ((i * 37.7) % 100) / 100,
      ambientY: ((i * 61.3) % 100) / 100,
      ambientVx: (((i * 13) % 11) - 5) * 0.004,
      ambientVy: (((i * 17) % 11) - 5) * 0.0032,
      delay: (i % 14) * 0.015,
    };
  });
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function OrbitalHome({
  onNavigateView,
  onNewProject,
}: OrbitalHomeProps) {
  const [burstKey, setBurstKey] = useState(1);
  const [isPaused, setIsPaused] = useState(false);
  const [hoveredOrbitId, setHoveredOrbitId] = useState<1 | 2 | 3 | null>(null);
  const [expandingOrbitId, setExpandingOrbitId] = useState<1 | 2 | 3 | null>(null);
  const [coreReady, setCoreReady] = useState(false);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 1120, h: 660 });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const planetRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const ringBackRefs = useRef<Record<number, SVGPathElement | null>>({});
  const ringFrontRefs = useRef<Record<number, SVGPathElement | null>>({});
  const cometBackRefs = useRef<Record<number, SVGPathElement | null>>({});
  const cometFrontRefs = useRef<Record<number, SVGPathElement | null>>({});
  const dotRefs = useRef<Record<string, SVGCircleElement | null>>({});

  const firefliesRef = useRef<FireflyParticle[]>(createFireflies(260));
  const anglesRef = useRef<number[]>(MAIN_ORBITS.map((o) => o.startAngle));
  const speedFactorsRef = useRef<number[]>([1, 1, 1]);
  const hoveredRef = useRef<1 | 2 | 3 | null>(null);
  const pausedOrbitRef = useRef<1 | 2 | 3 | null>(null);
  const isPausedRef = useRef<boolean>(false);
  const expandingRef = useRef<1 | 2 | 3 | null>(null);
  const stageSizeRef = useRef<{ w: number; h: number }>({ w: 1120, h: 660 });
  const spreadRef = useRef<number>(0);
  const introStartRef = useRef<number>(0);
  const navTimerRef = useRef<number | null>(null);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    hoveredRef.current = hoveredOrbitId;
  }, [hoveredOrbitId]);

  useEffect(() => {
    expandingRef.current = expandingOrbitId;
  }, [expandingOrbitId]);

  useEffect(() => {
    stageSizeRef.current = stageSize;
  }, [stageSize]);

  useEffect(() => {
    return () => {
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
      hoveredRef.current = null;
      pausedOrbitRef.current = null;
      expandingRef.current = null;
    };
  }, []);

  // Track exact container size via ResizeObserver so desktop & mobile BOTH render the true 3-orbit solar system
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    function measure() {
      if (!stageRef.current) return;
      const rect = stageRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize((prev) => {
          const nw = Math.round(rect.width);
          const nh = Math.round(rect.height);
          if (prev.w === nw && prev.h === nh) return prev;
          return { w: nw, h: nh };
        });
      }
    }

    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  // Cinematic 260-particle firefly intro: outward explosion -> graceful spiral convergence -> central core reveal -> drifting fireflies
  useEffect(() => {
    pausedOrbitRef.current = null;
    hoveredRef.current = null;
    expandingRef.current = null;
    setExpandingOrbitId(null);

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    introStartRef.current = performance.now();

    if (reducedMotion) {
      setCoreReady(true);
      spreadRef.current = 1;
      return;
    }

    setCoreReady(false);
    spreadRef.current = 0;

    // Reveal the glowing central sphere just as fireflies converge to center
    const coreTimer = window.setTimeout(() => {
      setCoreReady(true);
    }, 1250);

    let rafId = 0;
    const started = performance.now();

    function animateOrbitSpread(now: number) {
      const elapsed = (now - started) / 1000 - 1.5;
      if (elapsed <= 0) {
        spreadRef.current = 0;
        rafId = window.requestAnimationFrame(animateOrbitSpread);
        return;
      }
      const t = Math.min(1, elapsed / 0.95);
      spreadRef.current = easeOutCubic(t);
      if (t < 1) {
        rafId = window.requestAnimationFrame(animateOrbitSpread);
      }
    }
    rafId = window.requestAnimationFrame(animateOrbitSpread);

    return () => {
      window.clearTimeout(coreTimer);
      window.cancelAnimationFrame(rafId);
    };
  }, [burstKey]);

  // Canvas 60fps firefly particle explosion + convergence + twinkling ambient field
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resizeCanvas() {
      width = window.innerWidth;
      height = window.innerHeight;
      if (!canvas) return;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    let rafId = 0;
    let last = performance.now();

    function render(now: number) {
      if (!ctx) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const t = reducedMotion ? 99 : (now - introStartRef.current) / 1000;
      const cx = width / 2;
      const cy = height / 2 + 12;
      const maxSpread = Math.min(width, height) * 0.54;
      const fireflies = firefliesRef.current;

      ctx.clearRect(0, 0, width, height);

      // Luminous center convergence bloom right before logo reveal (t: 1.0 -> 2.1s)
      if (!reducedMotion && t >= 0.7 && t <= 2.3) {
        const bloomEnv = Math.sin(((t - 0.7) / 1.6) * Math.PI);
        const r = 36 + bloomEnv * 190;
        const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
        grad.addColorStop(0, `rgba(255, 255, 255, ${(bloomEnv * 0.55).toFixed(3)})`);
        grad.addColorStop(0.28, `rgba(103, 232, 249, ${(bloomEnv * 0.36).toFixed(3)})`);
        grad.addColorStop(0.62, `rgba(139, 92, 246, ${(bloomEnv * 0.22).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(5, 10, 22, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = 0; i < fireflies.length; i++) {
        const p = fireflies[i];
        const pt = t - p.delay;

        let x = cx;
        let y = cy;
        let alpha = 0;
        let size = p.size;

        if (pt < 0) {
          continue;
        } else if (pt < 0.92) {
          // Phase 1: Explosive outward burst
          const k = easeOutCubic(pt / 0.92);
          const dist = maxSpread * p.burstRadius * k;
          const ang = p.angle + p.swirl * 0.45 * k;
          x = cx + Math.cos(ang) * dist;
          y = cy + Math.sin(ang) * dist * 0.78;
          alpha = p.alpha * Math.min(1, pt / 0.14);
          size = p.size * (0.7 + k * 0.75);
        } else if (pt < 1.85) {
          // Phase 2: Smooth graceful spiral convergence toward center
          const k = easeInOutCubic((pt - 0.92) / 0.93);
          const dist = maxSpread * p.burstRadius * (1 - k);
          const ang = p.angle + p.swirl * (0.45 + k * 1.45);
          x = cx + Math.cos(ang) * dist;
          y = cy + Math.sin(ang) * dist * 0.78;
          alpha = p.alpha * (1 - k * 0.18);
          size = p.size * (1.45 - k * 0.55);
        } else if (pt < 2.65) {
          // Phase 3: Soft radiant re-dispersion into living ambient fireflies
          const k = easeOutCubic((pt - 1.85) / 0.8);
          const tx = p.ambientX * width;
          const ty = p.ambientY * height;
          x = cx + (tx - cx) * k;
          y = cy + (ty - cy) * k;
          alpha = p.alpha * (0.18 + 0.42 * k);
          size = p.size * (0.7 + 0.25 * k);
        } else {
          // Phase 4: Peaceful drifting firefly starfield around the solar system
          if (!reducedMotion) {
            p.ambientX = (p.ambientX + p.ambientVx * dt + 1) % 1;
            p.ambientY = (p.ambientY + p.ambientVy * dt + 1) % 1;
          }
          x = p.ambientX * width;
          y = p.ambientY * height;
          const twinkle = 0.45 + 0.55 * Math.sin(now * 0.0021 + p.phase * 4);
          alpha = p.alpha * 0.42 * twinkle;
          size = p.size * (0.65 + 0.35 * twinkle);
        }

        if (alpha <= 0.01) continue;

        // Soft outer firefly halo
        const glowRadius = size * 3.4;
        const g = ctx.createRadialGradient(x, y, 0, x, y, glowRadius);
        g.addColorStop(0, `rgba(${p.hue}, ${Math.min(1, alpha * 1.25).toFixed(3)})`);
        g.addColorStop(0.35, `rgba(${p.hue}, ${(alpha * 0.48).toFixed(3)})`);
        g.addColorStop(1, `rgba(${p.hue}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        // Crisp luminous core dot
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, alpha * 1.15).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x, y, size * 0.52, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(render);
    }

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.removeEventListener('resize', resizeCanvas);
      window.cancelAnimationFrame(rafId);
    };
  }, [burstKey]);

  // 60fps True 3D Solar-System Engine driving all 3 elliptical rings, comet trails, dots, and the 3 clickable planets ON their tracks
  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    function tick(now: number) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      const elapsedSec = (now - startTime) / 1000;
      lastTime = now;

      const { w, h } = stageSizeRef.current;
      const cx = w / 2;
      const cy = h / 2;
      const isNarrow = w < 640;
      const padX = isNarrow ? 76 : 190;
      const padY = isNarrow ? 110 : 128;
      const scaleX = Math.max(0.36, (w - padX) / (446 * 2));
      const scaleY = Math.max(0.42, (h - padY) / (446 * 2 * 0.5));
      const orbitScale = Math.max(0.38, Math.min(1.08, Math.min(scaleX, scaleY)));
      const spread = reducedMotion ? 1 : spreadRef.current;

      MAIN_ORBITS.forEach((orbit, idx) => {
        const shouldStop =
          reducedMotion ||
          isPausedRef.current ||
          pausedOrbitRef.current === orbit.id ||
          hoveredRef.current === orbit.id;

        const targetFactor = shouldStop ? 0 : 1;
        const rate = shouldStop ? 18 : 6;
        speedFactorsRef.current[idx] +=
          (targetFactor - speedFactorsRef.current[idx]) * Math.min(1, dt * rate);
        if (shouldStop && Math.abs(speedFactorsRef.current[idx]) < 0.015) {
          speedFactorsRef.current[idx] = 0;
        }

        anglesRef.current[idx] += orbit.speedRadPerSec * dt * speedFactorsRef.current[idx];
        const planetAngle = anglesRef.current[idx];

        const liveTiltXDeg =
          orbit.tiltXDeg +
          (reducedMotion ? 0 : Math.sin(elapsedSec * orbit.wobbleSpeed + idx * 1.4) * orbit.wobbleAmpDeg);
        const liveTiltZDeg =
          orbit.tiltZDeg +
          (reducedMotion
            ? 0
            : Math.cos(elapsedSec * orbit.wobbleSpeed * 0.7 + idx) * (orbit.wobbleAmpDeg * 0.55));

        const tiltXRad = (liveTiltXDeg * Math.PI) / 180;
        const tiltZRad = (liveTiltZDeg * Math.PI) / 180;
        const r = orbit.radius * orbitScale * spread;

        // 1. Back-half & front-half 3D elliptical ring SVG arcs (back behind core, front over core!)
        const backPath = buildArcPath(cx, cy, Math.PI, Math.PI * 2, 48, r, tiltXRad, tiltZRad);
        const frontPath = buildArcPath(cx, cy, 0, Math.PI, 48, r, tiltXRad, tiltZRad);
        ringBackRefs.current[orbit.id]?.setAttribute('d', backPath);
        ringFrontRefs.current[orbit.id]?.setAttribute('d', frontPath);

        // 2. Trailing glowing comet arc locked directly behind the moving planet
        const dir = orbit.speedRadPerSec >= 0 ? 1 : -1;
        const cometStart = planetAngle - dir * 1.15;
        const cometPath = buildArcPath(cx, cy, cometStart, planetAngle, 20, r, tiltXRad, tiltZRad);
        const isFrontComet = Math.sin(planetAngle) >= 0;
        cometFrontRefs.current[orbit.id]?.setAttribute('d', isFrontComet ? cometPath : '');
        cometBackRefs.current[orbit.id]?.setAttribute('d', !isFrontComet ? cometPath : '');

        // 3. Subtle glowing orbital marker dots rotating with the ring
        for (let dIdx = 0; dIdx < 3; dIdx++) {
          const dotEl = dotRefs.current[`dot-${orbit.id}-${dIdx}`];
          if (!dotEl) continue;
          const a = planetAngle + ((dIdx + 1) / 4) * Math.PI * 2;
          const pt = projectOrbitPoint(a, r, tiltXRad, tiltZRad);
          dotEl.setAttribute('cx', (cx + pt.x).toFixed(1));
          dotEl.setAttribute('cy', (cy + pt.y).toFixed(1));
          dotEl.setAttribute('r', (2.3 * pt.scale * Math.max(0.7, orbitScale)).toFixed(2));
          dotEl.setAttribute(
            'opacity',
            spread < 0.25 ? '0' : (pt.z >= 0 ? 0.85 : 0.3).toFixed(2)
          );
        }

        // 4. Position the clickable Orbit Planet + Name ON its rotating elliptical track (always upright!)
        const planetEl = planetRefs.current[orbit.id];
        if (!planetEl) return;

        const pt = projectOrbitPoint(planetAngle, r, tiltXRad, tiltZRad);
        const isExpanding = expandingRef.current === orbit.id;
        const isHovered = hoveredRef.current === orbit.id;
        const depthNorm = (pt.z / Math.max(1, r) + 1) / 2;

        const depthScale = 0.86 + depthNorm * 0.22;
        const finalScale = isExpanding
          ? 1.24
          : isHovered
            ? Math.max(1.16, depthScale * 1.12)
            : depthScale;

        const isVisible = spread >= 0.24;
        const anyExpanding = expandingRef.current !== null;
        const targetOpacity = !isVisible
          ? 0
          : isExpanding || isHovered
            ? 1
            : anyExpanding
              ? 0.25
              : 0.82 + depthNorm * 0.18;

        planetEl.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${finalScale.toFixed(3)})`;
        planetEl.style.opacity = targetOpacity.toFixed(2);
        planetEl.style.pointerEvents = isVisible ? 'auto' : 'none';
        planetEl.style.zIndex = isExpanding
          ? '70'
          : isHovered
            ? '60'
            : pt.z >= 0
              ? String(30 + Math.round(depthNorm * 10))
              : String(8 + Math.round(depthNorm * 8));
      });

      rafId = window.requestAnimationFrame(tick);
    }

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  function activateOrbitPause(orbitId: 1 | 2 | 3) {
    hoveredRef.current = orbitId;
    setHoveredOrbitId(orbitId);
  }

  function releaseOrbitPause(orbitId: 1 | 2 | 3) {
    if (expandingRef.current === orbitId) return;
    if (hoveredRef.current === orbitId) hoveredRef.current = null;
    setHoveredOrbitId((prev) => (prev === orbitId ? null : prev));
  }

  function handleOrbitClick(orbit: MainOrbitConfig) {
    if (expandingRef.current !== null) return;
    pausedOrbitRef.current = orbit.id;
    hoveredRef.current = orbit.id;
    expandingRef.current = orbit.id;
    setExpandingOrbitId(orbit.id);

    if (navTimerRef.current !== null) {
      window.clearTimeout(navTimerRef.current);
    }
    navTimerRef.current = window.setTimeout(() => {
      navTimerRef.current = null;
      expandingRef.current = null;
      setExpandingOrbitId(null);
      onNavigateView(orbit.targetView);
    }, 360);
  }

  function replayIntro() {
    pausedOrbitRef.current = null;
    hoveredRef.current = null;
    expandingRef.current = null;
    setHoveredOrbitId(null);
    setExpandingOrbitId(null);
    setBurstKey((prev) => prev + 1);
  }

  const isMobile = stageSize.w < 640;

  return (
    <div className="relative h-screen w-full overflow-hidden orbital-stage-bg flex flex-col">
      {/* Subtle cosmic grid backdrop */}
      <div className="pointer-events-none fixed inset-0 orbital-grid-overlay" aria-hidden="true" />

      {/* Full-viewport 60fps Firefly Particle Explosion & Convergence Canvas */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-[5]"
        aria-hidden="true"
      />

      {/* Minimal Top Navigation Bar */}
      <header className="relative z-40 flex h-16 shrink-0 items-center justify-between gap-4 px-5 sm:px-8 border-b border-slate-800/45 bg-[#050a16]/60 backdrop-blur-md">
        <button
          type="button"
          onClick={replayIntro}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="BriefReady AI Home — replay particle intro"
        >
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 via-indigo-600 to-cyan-500 text-white shadow-md"
          >
            <svg width="17" height="17" viewBox="0 0 20 20" fill="none">
              <rect x="3.5" y="2.5" width="13" height="15" rx="2.2" stroke="currentColor" strokeWidth="1.6" />
              <path d="M6.75 7.25H13.25" stroke="#CFFAFE" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M6.75 10.5H13.25" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M6.75 13.75H10.5" stroke="#6EE7B7" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </span>
          <span className="font-display text-base font-bold tracking-tight text-white">
            BriefReady
          </span>
        </button>

        <button
          type="button"
          onClick={onNewProject}
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-indigo-950/50 transition-all hover:from-violet-500 hover:via-indigo-500 hover:to-cyan-500 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
        >
          <span>New Project</span>
          <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </button>
      </header>

      {/* Full-Viewport Cinematic 3D Solar System Stage (NO card grid below!) */}
      <main
        ref={stageRef}
        className="relative z-10 flex-1 w-full overflow-hidden select-none"
      >
        {/* Back-Half 3D Orbital Rings SVG Layer (sweeps BEHIND the central sphere) */}
        <svg
          width={stageSize.w}
          height={stageSize.h}
          viewBox={`0 0 ${stageSize.w} ${stageSize.h}`}
          className="pointer-events-none absolute inset-0 z-[4]"
          aria-hidden="true"
        >
          <defs>
            <filter id="solarGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {MAIN_ORBITS.map((orbit) => (
            <g
              key={`back-${orbit.id}`}
              opacity={hoveredOrbitId !== null && hoveredOrbitId !== orbit.id ? 0.22 : 0.55}
            >
              <path
                ref={(el) => {
                  ringBackRefs.current[orbit.id] = el;
                }}
                fill="none"
                stroke={orbit.strokeColor}
                strokeWidth={isMobile ? '1.3' : '1.9'}
              />
              <path
                ref={(el) => {
                  cometBackRefs.current[orbit.id] = el;
                }}
                fill="none"
                stroke={orbit.cometColor}
                strokeWidth={isMobile ? '2.4' : '3.8'}
                strokeLinecap="round"
                filter="url(#solarGlow)"
                opacity="0.72"
              />
            </g>
          ))}
        </svg>

        {/* Central Glowing 3D Sphere with Independent Subtle 3D Rotation */}
        <div
          style={{
            opacity: coreReady ? 1 : 0,
            transform: `translate(-50%, -50%) scale(${coreReady ? 1 : 0.28})`,
            transition:
              'opacity 750ms cubic-bezier(0.16, 1, 0.3, 1), transform 850ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          className="pointer-events-none absolute left-1/2 top-1/2 z-[18]"
        >
          <div
            className="core-halo absolute left-1/2 top-1/2 h-[220px] w-[220px] sm:h-[270px] sm:w-[270px] rounded-full bg-gradient-to-tr from-violet-600/48 via-indigo-500/36 to-cyan-400/48 blur-3xl"
            aria-hidden="true"
          />
          <div className="core-sphere-tilt core-3d-sphere relative flex h-[126px] w-[126px] sm:h-[168px] sm:w-[168px] flex-col items-center justify-center rounded-full px-3 text-center ring-1 ring-white/35">
            <span
              aria-hidden="true"
              className="core-gyro-a pointer-events-none absolute inset-2 rounded-full border border-cyan-200/50"
            />
            <span
              aria-hidden="true"
              className="core-gyro-b pointer-events-none absolute inset-3 rounded-full border border-violet-200/45"
            />
            <span
              aria-hidden="true"
              className="relative z-10 flex h-7 w-7 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-white/14 ring-1 ring-cyan-200/50 text-cyan-100"
            >
              <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                <rect x="3.5" y="2.5" width="13" height="15" rx="2.2" stroke="currentColor" strokeWidth="1.6" />
                <path d="M6.75 7.25H13.25" stroke="#CFFAFE" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M6.75 10.5H13.25" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M6.75 13.75H10.5" stroke="#6EE7B7" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </span>
            <h1 className="relative z-10 font-display mt-1.5 sm:mt-2 text-[11.5px] sm:text-[15.5px] font-bold tracking-[0.07em] text-white leading-tight">
              BRIEFREADY AI
            </h1>
            <p className="relative z-10 mt-0.5 text-[8px] sm:text-[10px] font-medium leading-tight text-cyan-100/95 max-w-[96px] sm:max-w-[126px]">
              Smart Project Brief Assistant
            </p>
          </div>
        </div>

        {/* Front-Half 3D Orbital Rings + Comet Trails + Marker Dots SVG Layer (sweeps IN FRONT of sphere) */}
        <svg
          width={stageSize.w}
          height={stageSize.h}
          viewBox={`0 0 ${stageSize.w} ${stageSize.h}`}
          className="pointer-events-none absolute inset-0 z-[22]"
          aria-hidden="true"
        >
          {MAIN_ORBITS.map((orbit) => (
            <g
              key={`front-${orbit.id}`}
              opacity={hoveredOrbitId !== null && hoveredOrbitId !== orbit.id ? 0.28 : 1}
            >
              <path
                ref={(el) => {
                  ringFrontRefs.current[orbit.id] = el;
                }}
                fill="none"
                stroke={orbit.strokeColor}
                strokeWidth={isMobile ? '1.6' : '2.2'}
                filter="url(#solarGlow)"
              />
              <path
                ref={(el) => {
                  cometFrontRefs.current[orbit.id] = el;
                }}
                fill="none"
                stroke={orbit.cometColor}
                strokeWidth={isMobile ? '2.8' : '4.2'}
                strokeLinecap="round"
                filter="url(#solarGlow)"
              />
              {[0, 1, 2].map((dIdx) => (
                <circle
                  key={`dot-${orbit.id}-${dIdx}`}
                  ref={(el) => {
                    dotRefs.current[`dot-${orbit.id}-${dIdx}`] = el;
                  }}
                  fill={orbit.cometColor}
                  filter="url(#solarGlow)"
                />
              ))}
            </g>
          ))}
        </svg>

        {/* Exactly THREE Clickable Main Orbit Nodes Moving Directly ON Their Rotating 3D Rings */}
        {MAIN_ORBITS.map((orbit) => {
          const Icon = orbit.Icon;
          const isExpanding = expandingOrbitId === orbit.id;
          const effectiveOrbSize = isMobile ? Math.round(orbit.orbSize * 0.78) : orbit.orbSize;
          return (
            <div
              key={orbit.id}
              ref={(node) => {
                planetRefs.current[orbit.id] = node;
              }}
              data-main-orbit={orbit.targetView}
              style={{
                left: '50%',
                top: '50%',
                opacity: 0,
                willChange: 'transform, opacity',
              }}
              className="absolute"
            >
              <button
                type="button"
                onClick={() => handleOrbitClick(orbit)}
                onPointerEnter={() => activateOrbitPause(orbit.id)}
                onPointerLeave={() => releaseOrbitPause(orbit.id)}
                onMouseEnter={() => activateOrbitPause(orbit.id)}
                onMouseLeave={() => releaseOrbitPause(orbit.id)}
                onFocus={() => activateOrbitPause(orbit.id)}
                onBlur={() => releaseOrbitPause(orbit.id)}
                onPointerDown={() => activateOrbitPause(orbit.id)}
                aria-label={`Open ${orbit.label}`}
                className={`group flex flex-col items-center gap-1.5 sm:gap-2 px-2 py-1 cursor-pointer select-none focus:outline-none ${
                  isExpanding ? 'bubble-expanding' : ''
                }`}
              >
                <span
                  style={
                    {
                      width: `${effectiveOrbSize}px`,
                      height: `${effectiveOrbSize}px`,
                      '--bubble-glow': orbit.glow,
                      '--bubble-shadow': orbit.shadow,
                    } as CSSProperties
                  }
                  className={`glass-bubble flex items-center justify-center rounded-full border-2 transition-transform duration-200 group-hover:scale-115 group-focus-visible:scale-115 ${
                    orbit.border
                  } ${isExpanding ? 'border-white scale-125' : ''}`}
                >
                  <Icon
                    className={`h-4 w-4 sm:h-5 sm:w-5 shrink-0 ${orbit.iconColor}`}
                    aria-hidden="true"
                  />
                </span>
                <span
                  style={{ textShadow: `${orbit.labelGlow}, 0 2px 10px rgba(2, 6, 23, 0.98)` }}
                  className="font-display text-[9.5px] sm:text-xs font-bold tracking-[0.12em] uppercase text-white whitespace-nowrap transition-transform duration-200 group-hover:scale-105"
                >
                  {orbit.label}
                </span>
              </button>
            </div>
          );
        })}

        {/* Minimal Floating Bottom Motion Controls (NOT a card grid) */}
        <div
          className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2"
          style={{
            opacity: coreReady ? 1 : 0,
            transition: 'opacity 600ms ease 400ms',
          }}
        >
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? 'Resume orbit motion' : 'Pause orbit motion'}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/70 bg-slate-950/65 px-3.5 py-1.5 text-[11px] font-medium text-slate-300 backdrop-blur-md transition-colors hover:border-cyan-400/60 hover:text-white cursor-pointer"
          >
            {isPaused ? (
              <>
                <Play className="h-3 w-3 text-cyan-300" aria-hidden="true" />
                Resume
              </>
            ) : (
              <>
                <Pause className="h-3 w-3 text-cyan-300" aria-hidden="true" />
                Pause
              </>
            )}
          </button>

          <button
            type="button"
            onClick={replayIntro}
            aria-label="Replay particle explosion intro"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/70 bg-slate-950/65 px-3.5 py-1.5 text-[11px] font-medium text-slate-300 backdrop-blur-md transition-colors hover:border-violet-400/60 hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-3 w-3 text-violet-300" aria-hidden="true" />
            Replay Intro
          </button>
        </div>
      </main>
    </div>
  );
}
