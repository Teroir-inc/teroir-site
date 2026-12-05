// dusk.tsx: the raea composition behind the wyattworldwide.com hero loop (12-05).
// The scene itself lives in ww/dusk/scene.js, shared with the canvas the page falls back to. Each frame is drawn fresh from
// its frame number, so raea can render any frame in any order, and frame 240 is frame 0 again (a seamless 10 s loop).
// Render (raea 0.1.17-rc4, no GPU needed):
//   raea render dusk.tsx --composition tall -o tall.mp4      1080 x 1350, for phones
//   raea render dusk.tsx --composition wide -o wide.mp4      1920 x 800, for wide screens
import { AbsoluteFill, Composition, registerRoot, useCurrentFrame, useVideoConfig } from "raea";
import { useLayoutEffect, useMemo, useRef } from "react";
import { LOOP, layout, makeScene, paint } from "../../ww/dusk/scene.js";

const FPS = 24;

function Dusk({ cols }: { cols: number }) {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const ref = useRef<any>(null);
  const made = useMemo(() => { const L = layout(width, height, cols); return { L, S: makeScene(L.cols, L.rows) }; }, [width, height, cols]);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    paint(ctx, made.S, made.L, frame / FPS, null);
  }, [frame, made, width, height]);
  return (
    <AbsoluteFill style={{ background: "#0b0a12" }}>
      <canvas ref={ref} width={width} height={height} style={{ width, height }} />
    </AbsoluteFill>
  );
}

registerRoot(() => (
  <>
    <Composition id="tall" width={1080} height={1350} fps={FPS} durationInFrames={LOOP * FPS} component={() => <Dusk cols={90} />} />
    <Composition id="wide" width={1920} height={800} fps={FPS} durationInFrames={LOOP * FPS} component={() => <Dusk cols={192} />} />
  </>
));
