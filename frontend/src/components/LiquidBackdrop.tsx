import { useEffect, useRef, useState } from "react";

interface LiquidBackdropProps {
  theme: "light" | "dark";
}

const VERTEX_SHADER = `#version 300 es
in vec2 a_position;
out vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 v_uv;
uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_mouse;
uniform float u_dark;
out vec4 outColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
  vec2 m = vec2((u_mouse.x - 0.5) * aspect, (1.0 - u_mouse.y) - 0.5);

  float t = u_time * 0.18;

  // Large architectural fluid light fields positioned to frame the center glass
  vec2 c1 = vec2(sin(t * 0.8) * 0.36 - 0.28, cos(t * 0.65) * 0.22 + 0.16);
  vec2 c2 = vec2(cos(t * 0.6 + 1.8) * 0.38 + 0.28, sin(t * 0.75 + 1.1) * 0.24 - 0.12);
  vec2 c3 = vec2(sin(t * 0.45 + 3.6) * 0.28, cos(t * 0.55 + 2.8) * 0.26 - 0.22);

  c1 = mix(c1, m, 0.14);

  float d1 = exp(-2.4 * length(p - c1));
  float d2 = exp(-2.3 * length(p - c2));
  float d3 = exp(-2.8 * length(p - c3));

  float wave = noise(p * 2.2 + vec2(t * 0.3, -t * 0.2));
  float ribbon = sin((p.x * 3.8 - p.y * 2.6) + wave * 2.8 + t * 1.1) * 0.5 + 0.5;
  ribbon = pow(ribbon, 3.0) * 0.22;

  // Light Mode: Architectural porcelain + deep sapphire/aqua/indigo refractive glow
  vec3 lightBase = vec3(0.925, 0.945, 0.985);
  vec3 lightA = vec3(0.32, 0.54, 0.96);   // cobalt
  vec3 lightB = vec3(0.24, 0.78, 0.92);   // aqua prism
  vec3 lightC = vec3(0.58, 0.48, 0.94);   // soft iris

  vec3 lightCol = lightBase;
  lightCol = mix(lightCol, lightA, clamp(d1 * 0.55, 0.0, 1.0));
  lightCol = mix(lightCol, lightB, clamp(d2 * 0.48, 0.0, 1.0));
  lightCol = mix(lightCol, lightC, clamp(d3 * 0.42, 0.0, 1.0));
  lightCol += vec3(0.9, 0.96, 1.0) * ribbon * 0.45;

  // Dark Mode: Obsidian velvet + refined midnight sapphire/teal/plum aurora
  vec3 darkBase = vec3(0.022, 0.030, 0.055);
  vec3 darkA = vec3(0.10, 0.28, 0.68);
  vec3 darkB = vec3(0.06, 0.44, 0.64);
  vec3 darkC = vec3(0.28, 0.16, 0.58);

  vec3 darkCol = darkBase;
  darkCol += darkA * d1 * 0.78;
  darkCol += darkB * d2 * 0.65;
  darkCol += darkC * d3 * 0.55;
  darkCol += vec3(0.38, 0.68, 1.0) * ribbon * 0.35;

  vec3 col = mix(lightCol, darkCol, u_dark);
  outColor = vec4(col, 1.0);
}`;

export function LiquidBackdrop({ theme }: LiquidBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      powerPreference: "low-power",
    });
    if (!gl) {
      setWebglReady(false);
      return;
    }

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      setWebglReady(false);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      setWebglReady(false);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setWebglReady(false);
      return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, "a_position");
    const timeLoc = gl.getUniformLocation(program, "u_time");
    const resLoc = gl.getUniformLocation(program, "u_resolution");
    const mouseLoc = gl.getUniformLocation(program, "u_mouse");
    const darkLoc = gl.getUniformLocation(program, "u_dark");

    const mouse = { x: 0.5, y: 0.4, tx: 0.5, ty: 0.4 };
    const onPointerMove = (e: PointerEvent) => {
      mouse.tx = e.clientX / Math.max(window.innerWidth, 1);
      mouse.ty = e.clientY / Math.max(window.innerHeight, 1);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let rafId = 0;
    let darkValue = themeRef.current === "dark" ? 1 : 0;
    const start = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    resize();
    window.addEventListener("resize", resize);

    const render = (now: number) => {
      const targetDark = themeRef.current === "dark" ? 1 : 0;
      darkValue += (targetDark - darkValue) * 0.08;
      mouse.x += (mouse.tx - mouse.x) * 0.06;
      mouse.y += (mouse.ty - mouse.y) * 0.06;

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      const elapsed = reducedMotion ? 2.2 : (now - start) / 1000;
      gl.uniform1f(timeLoc, elapsed);
      gl.uniform2f(resLoc, canvas.width, canvas.height);
      gl.uniform2f(mouseLoc, mouse.x, mouse.y);
      gl.uniform1f(darkLoc, darkValue);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (!reducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reducedMotion) return;
    window.dispatchEvent(new Event("resize"));
  }, [theme]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none"
    >
      {webglReady ? (
        <canvas ref={canvasRef} className="w-full h-full block" />
      ) : (
        <div
          className="w-full h-full transition-colors duration-500"
          style={{
            background:
              theme === "dark"
                ? "radial-gradient(circle at 22% 22%, rgba(37,99,235,0.4), transparent 48%), radial-gradient(circle at 78% 72%, rgba(14,165,233,0.3), transparent 46%), #05070d"
                : "radial-gradient(circle at 22% 22%, rgba(59,130,246,0.34), transparent 48%), radial-gradient(circle at 78% 72%, rgba(56,189,248,0.28), transparent 46%), #eef2f9",
          }}
        />
      )}

      {/* Subtle architectural hairline grid for optical glass refraction */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            theme === "dark"
              ? "linear-gradient(to right, rgba(255,255,255,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.035) 1px, transparent 1px)"
              : "linear-gradient(to right, rgba(15,23,42,0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,0.035) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
    </div>
  );
}
