import { useEffect, useMemo, useRef, useState } from "react";

// react-three-fiber renders to a WebGL canvas, so it must only ever run on
// the client — same "mount, then dynamic-import" pattern RiskMap uses for
// react-leaflet to avoid SSR "window is not defined" crashes.
export function Satellite3D({ className = "" }: { className?: string }) {
  const [mounted, setMounted] = useState(false);
  const [Fiber, setFiber] = useState<any>(null);

  useEffect(() => {
    setMounted(true);
    import("@react-three/fiber").then(setFiber);
  }, []);

  const SatelliteModel = useMemo(() => {
    if (!Fiber) return null;
    const { useFrame } = Fiber;
    return function SatelliteModelInner() {
      const group = useRef<any>(null);
      useFrame((_: unknown, delta: number) => {
        if (group.current) group.current.rotation.y += delta * 0.35;
      });
      return (
        <group ref={group} rotation={[0.3, 0, 0.15]}>
          {/* body */}
          <mesh>
            <boxGeometry args={[0.6, 0.6, 1]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.35} />
          </mesh>
          {/* dish */}
          <mesh position={[0, 0.55, -0.35]} rotation={[Math.PI / 2.6, 0, 0]}>
            <cylinderGeometry args={[0.05, 0.38, 0.22, 24]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.4} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.9, -0.35]}>
            <cylinderGeometry args={[0.012, 0.012, 0.32]} />
            <meshStandardMaterial color="#94a3b8" />
          </mesh>
          {/* solar panel arms + wings */}
          {[-1, 1].map((side) => (
            <group key={side}>
              <mesh position={[side * 0.35, 0, 0]}>
                <cylinderGeometry args={[0.02, 0.02, 0.1, 8]} rotation-z={Math.PI / 2} />
                <meshStandardMaterial color="#64748b" />
              </mesh>
              <mesh position={[side * 0.95, 0, 0]}>
                <boxGeometry args={[1.1, 0.03, 0.45]} />
                <meshStandardMaterial color="#1d4ed8" metalness={0.3} roughness={0.6} />
              </mesh>
            </group>
          ))}
        </group>
      );
    };
  }, [Fiber]);

  if (!mounted || !Fiber || !SatelliteModel) {
    return (
      <div className={`flex items-center justify-center text-xs text-muted-foreground ${className}`}>
        กำลังโหลดโมเดลดาวเทียม...
      </div>
    );
  }

  const { Canvas } = Fiber;

  return (
    <div className={className}>
      <Canvas camera={{ position: [1.8, 1.2, 2.4], fov: 42 }}>
        <ambientLight intensity={0.7} />
        <directionalLight position={[3, 4, 2]} intensity={1.4} />
        <directionalLight position={[-3, -2, -2]} intensity={0.3} />
        <SatelliteModel />
      </Canvas>
    </div>
  );
}
