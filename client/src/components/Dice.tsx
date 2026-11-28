import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** Total roll time. Both the animation and onRollComplete use this. */
const ROLL_MS = 500;
const SIZE = 48; // px
const HALF = SIZE / 2;

/** Dice colours. Slightly grey ivory dice with darker edges. Tweak to taste. */
const DICE_COLORS = {
  faceTop: "#dcdce0", // lighter corner of each face
  faceBottom: "#bdbdc4", // darker corner of each face
  edge: "rgba(35, 35, 45, 0.75)", // dark outline so the cube shape stays clear
  pip: "#17171f",
  shadow: "#000",
};

const PIP_LAYOUTS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
  6: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]],
};

/** Where each face sits on the cube (opposite faces add up to 7). */
const FACE_PLACEMENT: Record<number, string> = {
  1: "rotateY(0deg)",
  6: "rotateY(180deg)",
  2: "rotateY(90deg)",
  5: "rotateY(-90deg)",
  3: "rotateX(90deg)",
  4: "rotateX(-90deg)",
};

/** Cube rotation (degrees) that brings a given face to the front. */
const FACE_TO_FRONT: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: 0, y: -90 },
  5: { x: 0, y: 90 },
  6: { x: 0, y: 180 },
  3: { x: -90, y: 0 },
  4: { x: 90, y: 0 },
};

const cubeTransform = (x: number, y: number) => `rotateX(${x}deg) rotateY(${y}deg)`;

/** Next angle that is equivalent to `base`, ahead of `current`, plus extra full turns. */
const spinTo = (current: number, base: number, extraTurns: number) =>
  base + 360 * (Math.ceil((current - base) / 360) + extraTurns);

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function Face({ n }: { n: number }) {
  const pips = PIP_LAYOUTS[n];
  return (
    <div
      className="absolute inset-0 grid grid-cols-3 grid-rows-3 p-1.5"
      style={{
        borderRadius: 8,
        transform: `${FACE_PLACEMENT[n]} translateZ(${HALF}px)`,
        backfaceVisibility: "hidden",
        border: `1px solid ${DICE_COLORS.edge}`,
        boxShadow: "inset 0 0 6px rgba(0, 0, 0, 0.18)",
        backgroundImage: `linear-gradient(145deg, ${DICE_COLORS.faceTop}, ${DICE_COLORS.faceBottom})`,
      }}
    >
      {Array.from({ length: 9 }).map((_, i) => {
        const r = Math.floor(i / 3);
        const c = i % 3;
        const active = pips.some(([pr, pc]) => pr === r && pc === c);
        return (
          <div key={i} className="flex items-center justify-center">
            {active && (
              <span
                className="w-2 h-2 rounded-full"
                style={{
                  background: DICE_COLORS.pip,
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function Die({
  value,
  rollKey,
  tilt,
  hopHeight,
}: {
  value: number | null;
  rollKey?: number;
  tilt: { x: number; y: number };
  hopHeight: number;
}) {
  const shown = value ?? 1;

  const hopRef = useRef<HTMLDivElement>(null);
  const cubeRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);

  const angles = useRef({ ...FACE_TO_FRONT[shown] });
  const valueRef = useRef(shown);
  const prevRollKey = useRef(rollKey);
  valueRef.current = shown;

  const setCube = (x: number, y: number) => {
    angles.current = { x, y };
    if (cubeRef.current) cubeRef.current.style.transform = cubeTransform(x, y);
  };

  // Static sync: show the right face whenever the value changes without a roll.
  useLayoutEffect(() => {
    if (rollKey !== undefined && rollKey !== prevRollKey.current) return;
    const { x, y } = FACE_TO_FRONT[shown];
    setCube(x, y);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  // Roll: tumble the cube to the final face while hopping.
  useEffect(() => {
    if (rollKey === undefined || rollKey === prevRollKey.current) return;
    prevRollKey.current = rollKey;

    const target = FACE_TO_FRONT[valueRef.current];
    const from = angles.current;
    const toX = spinTo(from.x, target.x, 1 + Math.floor(Math.random() * 2));
    const toY = spinTo(from.y, target.y, 1 + Math.floor(Math.random() * 2));

    if (prefersReducedMotion() || !cubeRef.current || !hopRef.current) {
      setCube(toX, toY);
      return;
    }

    const wobble = (Math.random() * 2 - 1) * 10;
    const anims: Animation[] = [];

    // 1. Spin: fast start, long settle.
    anims.push(
      cubeRef.current.animate(
        [
          { transform: cubeTransform(from.x, from.y) },
          { transform: cubeTransform(toX, toY) },
        ],
        { duration: ROLL_MS, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)", fill: "forwards" }
      )
    );

    // 2. Hop: toss up, land, tiny bounce.
    anims.push(
      hopRef.current.animate(
        [
          { offset: 0, transform: "translateY(0) rotate(0deg) scale(1)", easing: "ease-out" },
          { offset: 0.38, transform: `translateY(${-hopHeight}px) rotate(${wobble}deg) scale(1.08)`, easing: "ease-in" },
          { offset: 0.78, transform: "translateY(0) rotate(0deg) scale(1)", easing: "ease-out" },
          { offset: 0.9, transform: "translateY(-4px) rotate(0deg) scale(1)", easing: "ease-in" },
          { offset: 1, transform: "translateY(0) rotate(0deg) scale(1)" },
        ],
        { duration: ROLL_MS }
      )
    );

    // 3. Shadow shrinks and fades while the die is in the air.
    if (shadowRef.current) {
      anims.push(
        shadowRef.current.animate(
          [
            { offset: 0, transform: "scale(1)", opacity: 0.85 },
            { offset: 0.38, transform: "scale(0.6)", opacity: 0.4 },
            { offset: 0.78, transform: "scale(1)", opacity: 0.85 },
            { offset: 0.9, transform: "scale(0.9)", opacity: 0.7 },
            { offset: 1, transform: "scale(1)", opacity: 0.85 },
          ],
          { duration: ROLL_MS }
        )
      );
    }

    // Commit the end pose so the cube stays put after the animation is removed.
    angles.current = { x: toX, y: toY };
    cubeRef.current.style.transform = cubeTransform(toX, toY);

    return () => {
      anims.forEach((a) => a.cancel());
    };
  }, [rollKey, hopHeight]);

  return (
    <div className="relative shrink-0 select-none" style={{ width: SIZE, height: SIZE }}>
      <div
        ref={shadowRef}
        className="absolute rounded-full"
        style={{
          background: DICE_COLORS.shadow,
          left: "10%",
          width: "80%",
          top: SIZE + 4,
          height: 8,
          filter: "blur(2px)",
          opacity: 0.85,
        }}
      />
      <div
        ref={hopRef}
        style={{ width: SIZE, height: SIZE, perspective: 350 }}
      >
        {/* fixed resting tilt so the top and one side are always visible */}
        <div
          style={{
            width: "100%",
            height: "100%",
            transformStyle: "preserve-3d",
            transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
          }}
        >
          <div
            ref={cubeRef}
            style={{ width: "100%", height: "100%", transformStyle: "preserve-3d" }}
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <Face key={n} n={n} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Dice({
  die1,
  die2,
  rolling = false,
  rollKey,
  volume = 0.65,
  onRollComplete,
}: {
  die1: number | null;
  die2: number | null;
  rolling?: boolean;
  rollKey?: number;
  volume?: number;
  onRollComplete?: () => void;
}) {
  const [animating, setAnimating] = useState(false);
  const prevRollKeyRef = useRef<number | undefined>(rollKey);
  const onRollCompleteRef = useRef(onRollComplete);
  const volumeRef = useRef(volume);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const stopAudioTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    onRollCompleteRef.current = onRollComplete;
  }, [onRollComplete]);

  useEffect(() => {
    volumeRef.current = Math.min(1, Math.max(0, volume));
    if (audioRef.current) {
      audioRef.current.volume = volumeRef.current;
    }
  }, [volume]);

  useEffect(() => {
    return () => {
      if (stopAudioTimerRef.current) clearTimeout(stopAudioTimerRef.current);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (rollKey === undefined || rollKey === prevRollKeyRef.current) return;
    prevRollKeyRef.current = rollKey;
    setAnimating(true);

    if (volumeRef.current > 0 && typeof Audio !== "undefined") {
      if (!audioRef.current) {
        const audio = new Audio("/sounds/dice-roll.mp3");
        audio.preload = "auto";
        audioRef.current = audio;
      }

      const audio = audioRef.current;
      if (stopAudioTimerRef.current) {
        clearTimeout(stopAudioTimerRef.current);
        stopAudioTimerRef.current = null;
      }

      audio.volume = volumeRef.current;
      audio.currentTime = 0;
      void audio.play().catch(() => {
        // Ignore playback rejection if browser audio policy blocks it
      });

      stopAudioTimerRef.current = setTimeout(() => {
        audio.pause();
        audio.currentTime = 0;
      }, ROLL_MS);
    }

    const timeout = setTimeout(() => {
      setAnimating(false);
      onRollCompleteRef.current?.();
    }, ROLL_MS);

    return () => clearTimeout(timeout);
  }, [rollKey]);

  return (
    <div
      className="flex items-center gap-5 py-1.5"
      aria-busy={animating || rolling}
    >
      <Die value={die1} rollKey={rollKey} tilt={{ x: -18, y: -22 }} hopHeight={22} />
      <Die value={die2} rollKey={rollKey} tilt={{ x: -14, y: -30 }} hopHeight={18} />
    </div>
  );
}