"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

const AWAKE_MS = 2000;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

type Phase = "idle" | "charge" | "fire" | "nap";
type Mode = Phase | "awake";

/** The loop: wait, gather Purple, let it fly, sleep it off. */
const PHASES: Record<Phase, { ms: number; next: Phase }> = {
  idle: { ms: 3000, next: "charge" },
  charge: { ms: 1800, next: "fire" },
  fire: { ms: 2500, next: "nap" },
  nap: { ms: 6000, next: "idle" },
};

// The character keeps its own colors in both themes; only the outer outline follows the theme.
const INK = "#1c1c1f";
const SKIN = "#ffe0c7";
const HAIR = "#f7f9ff";
const HAIR_LINE = "#8b96b3";
const HAIR_SHADE = "#c5cee6";
const BLINDFOLD = "#17171d";
const UNIFORM = "#23264a";
const EYE = "#38bdf8";
const BLUE = "#3b82f6";
const RED = "#ef4444";
const PURPLE = "#9333ea";

function subscribeToMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useReducedMotion() {
  return useSyncExternalStore(
    subscribeToMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

function useRoutine() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [awake, setAwake] = useState(false);
  // A resting mouse holds it awake; a tap or key press only lasts AWAKE_MS.
  const [hovered, setHovered] = useState(false);
  // `wakes` keys the drawing, so each new activation restarts its CSS animations.
  const [wakes, setWakes] = useState(0);
  const reducedMotion = useReducedMotion();

  const settle = useCallback(() => {
    setAwake(false);
    setPhase("idle");
  }, []);

  useEffect(() => {
    if (awake) {
      if (hovered) return;
      const timer = setTimeout(settle, AWAKE_MS);
      return () => clearTimeout(timer);
    }
    if (reducedMotion) return;
    const timer = setTimeout(() => setPhase(PHASES[phase].next), PHASES[phase].ms);
    return () => clearTimeout(timer);
  }, [awake, hovered, phase, wakes, reducedMotion, settle]);

  const mode: Mode = awake ? "awake" : reducedMotion ? "nap" : phase;

  function wake() {
    // The move plays out uninterrupted.
    if (mode === "charge" || mode === "fire") return;
    setWakes((count) => count + 1);
    setAwake(true);
  }

  function enter() {
    setHovered(true);
    wake();
  }

  function leave() {
    setHovered(false);
    if (awake) settle();
  }

  return { mode, wakes, wake, enter, leave };
}

/** Fan art of Satoru Gojo (Jujutsu Kaisen, by Gege Akutami). */
export function FooterMascot() {
  const { mode, wakes, wake, enter, leave } = useRoutine();

  return (
    <div className="footer-mascot relative">
      <button
        type="button"
        aria-label="Wake Gojo"
        data-mode={mode}
        className="block w-max cursor-pointer rounded-md"
        onClick={wake}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") enter();
        }}
        onPointerLeave={(event) => {
          if (event.pointerType === "mouse") leave();
        }}
      >
        <Drawing key={wakes} mode={mode} />
      </button>
      {mode === "fire" && (
        <span
          aria-hidden="true"
          className="purple-orb"
          style={{ animationDuration: `${PHASES.fire.ms}ms` }}
        />
      )}
    </div>
  );
}

function Drawing({ mode }: { mode: Mode }) {
  const sitting = mode === "nap";
  const casting = mode === "charge" || mode === "fire";

  return (
    <svg
      aria-hidden="true"
      viewBox="0 -8 120 112"
      className="h-22 w-auto overflow-visible"
      stroke="var(--fg)"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <g className="mascot-body">
        {sitting ? (
          <>
            {/* Crossed legs and shoes */}
            <path d="M28 102c-10-10 2-17 15-14h14c13-3 25 4 15 14Z" fill={UNIFORM} />
            <path d="M43 102l14-8" fill="none" />
            <g fill={INK}>
              <ellipse cx="24" cy="98" rx="8" ry="5" />
              <ellipse cx="76" cy="98" rx="8" ry="5" />
            </g>
          </>
        ) : (
          <>
            <Leg x={41} />
            <Leg x={59} />
          </>
        )}

        {/* Standing lifts everything above the hips. */}
        <g transform={sitting ? undefined : "translate(0 -9)"}>
          {/* Jacket */}
          <path d="M35 68q15-5 30 0l5 23H30Z" fill={UNIFORM} />
          <path d="M50 74v16" fill="none" />

          {sitting && <Arm d="M35 72q-12 8-2 17M65 72q12 8 2 17" />}
          {!sitting && <Arm d="M35 72q-10 5-11 17" />}
          {!sitting && !casting && <Arm d="M65 72q10 5 11 17" />}

          {/* Ears, then a face that tapers to a pointed chin */}
          <g fill={SKIN}>
            <ellipse cx="26.500" cy="55" rx="4" ry="5.500" />
            <ellipse cx="73.500" cy="55" rx="4" ry="5.500" />
          </g>
          <path d="M26 42c0-13 48-13 48 0l-1 13c-2 9-14 17-23 18-9-1-21-9-23-18Z" fill={SKIN} />
          <Face mode={mode} />
          <Hair down={mode === "awake"} />

          {/* The tall, zipped collar */}
          <path d="M37 65q7 6 13 6t13-6l4 14q-17 6-34 0Z" fill={UNIFORM} />
          <path d="M50 71v11" fill="none" stroke={INK} />
          <circle cx="56" cy="76" r="1.6" fill="#d9b45a" stroke="none" />

          {/* Drawn after the collar, which would otherwise hide it. */}
          {sitting && (
            <circle
              className="mascot-bubble"
              cx="43"
              cy="62"
              r="5"
              fill="#bfe6ff"
              stroke={INK}
              strokeWidth="0.8"
              opacity="0.85"
            />
          )}

          {/* The casting arm points along the footer, two fingers raised. */}
          {casting && (
            <>
              <Arm d="M63 73q12 4 24-3" />
              <path d="M87 69v-10M90 70l3-9" fill="none" strokeWidth="5" />
              <path d="M87 69v-10M90 70l3-9" fill="none" stroke={SKIN} strokeWidth="2.500" />
            </>
          )}
        </g>
      </g>

      {mode === "charge" && (
        // Blue and Red meet to make Purple.
        <g stroke="none">
          <circle className="mascot-blue" cx="106" cy="56" r="7" fill={BLUE} />
          <circle className="mascot-red" cx="106" cy="56" r="7" fill={RED} />
          <circle className="mascot-purple" cx="106" cy="56" r="14" fill={PURPLE} />
        </g>
      )}
      {sitting && (
        <g transform="translate(7 -2)" fill="none" stroke="var(--muted)" strokeWidth="2">
          <path className="mascot-z" d="M86 22h6l-6 7h6" />
          <path className="mascot-z" d="M96 10h8l-8 9h8" />
          <path className="mascot-z" d="M108-4h10l-10 11h10" />
        </g>
      )}
    </svg>
  );
}

function Leg({ x }: { x: number }) {
  return (
    <g>
      <path d={`M${x - 8} 79h16l-2 20h-12Z`} fill={UNIFORM} />
      <ellipse cx={x} cy="100" rx="7" ry="3.500" fill={INK} />
    </g>
  );
}

/** A sleeve over a wider outline stroke. */
function Arm({ d }: { d: string }) {
  return (
    <g fill="none">
      <path d={d} strokeWidth="10" />
      <path d={d} stroke={UNIFORM} strokeWidth="7" />
    </g>
  );
}

/** Swept up by the blindfold; without it, it falls into a fringe. */
function Hair({ down }: { down: boolean }) {
  return (
    <g stroke={HAIR_LINE} strokeWidth="1.4">
      <path
        d={
          down
            ? "M24 63Q16 53 18 40L12 38Q18 35 20 30L15 23Q23 23 28 19L27 10Q35 14 41 13L48 5Q52 12 59 13L70 8Q70 15 74 18L85 19Q80 25 82 31L89 37L82 40Q84 52 76 63Q76 55 72 50Q72 52 69 54Q69 47 64 42Q62 47 56 49Q56 45 53 40Q53 48 50 53Q48 46 43 42Q39 47 32 49Q33 46 32 43Q29 47 28 52Q28 57 24 63Z"
            : "M25 50q-5-7-13-10 6-1 9-4-7-7-8-18 8 6 15 6-4-10 0-19 5 9 12 12 0-11 10-19-1 10 5 15 6-10 16-10-5 8-2 16 8-6 18-5-9 7-9 15 7 1 12 8-8-1-11 3 5 4 5 11l-9 1q-1-5-4-8-2 3-5 5-1-5-5-8-3 4-8 7 1-5-2-8-5 5-11 9 1-5 0-8-5 3-9 8 0-4-2-5-2 4-3 9Z"
        }
        fill={HAIR}
      />
      <path
        d={
          down
            ? "M31 40q3-14 17-24M48 38q1-12 10-20M64 42q-1-13 5-20M24 48q-1-9 3-16"
            : "M34 34q-6-9-4-20M46 31q-3-13 3-26M58 31q0-14 10-22M68 35q6-10 15-15M27 40q-4-6-10-8"
        }
        fill="none"
        stroke={HAIR_SHADE}
        strokeWidth="2"
      />
    </g>
  );
}

/** Blindfolded, except when woken: then the blindfold is off and the Six Eyes show. */
function Face({ mode }: { mode: Mode }) {
  return (
    <g stroke={INK} fill="none">
      {mode === "awake" ? (
        <>
          {[39, 61].map((x) => (
            <g key={x}>
              <path d={`M${x - 7} 56q7-9 14 0-7 7-14 0Z`} fill="#fff" stroke="none" />
              <circle cx={x} cy="55.500" r="4.200" fill={EYE} stroke="#1d4ed8" strokeWidth="0.8" />
              <circle cx={x} cy="55.500" r="1.5" fill="#0c4a6e" stroke="none" />
              <circle cx={x + 1.6} cy="53.800" r="1.3" fill="#fff" stroke="none" />
              <path d={`M${x - 8} 55q8-10 16 0`} strokeWidth="2" />
            </g>
          ))}
          <path d="M44 64q7 6 13-1Z" fill="#fff" />
        </>
      ) : (
        <>
          <path
            d="M24.500 43q25.500-5 51 0l-0.500 14q-12 3-21-1l-4-1-4 1q-9 4-21 1Z"
            fill={BLINDFOLD}
          />
          <path d="M29 48q10-3 18-1M55 52q8 2 16 0" stroke="#3b3b48" strokeWidth="1.2" />
          <path d={mode === "nap" ? "M46 63q4 3 8 0" : "M44 64q7 3 13-3"} />
        </>
      )}
    </g>
  );
}
