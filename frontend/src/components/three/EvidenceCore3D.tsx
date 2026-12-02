"use client";

import React, { useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Line, Sparkles } from "@react-three/drei";
import * as THREE from "three";

export interface EvidenceNodeInfo {
  id: string;
  label: string;
  category: string;
  status: "VERIFIED" | "CONFLICT" | "INCOMPLETE" | "POLICY";
  color: string;
  position: [number, number, number];
  href: string;
}

const EVIDENCE_NODES: EvidenceNodeInfo[] = [
  {
    id: "identity",
    label: "Identity Verification",
    category: "PROVENANCE · SHA-256",
    status: "VERIFIED",
    color: "#34d399",
    position: [-2.15, 1.15, 0.55],
    href: "/demo",
  },
  {
    id: "income",
    label: "Declared Income (₹80k)",
    category: "EXTRACTED CLAIM · p.1",
    status: "CONFLICT",
    color: "#f87171",
    position: [2.25, 1.05, 0.35],
    href: "/demo",
  },
  {
    id: "bank",
    label: "Bank Avg Credit (₹52k)",
    category: "CONFLICT DETECTED (-35%)",
    status: "CONFLICT",
    color: "#f87171",
    position: [2.0, -1.15, -0.45],
    href: "/demo",
  },
  {
    id: "employment",
    label: "Employment Letter",
    category: "MISSING VERIFICATION",
    status: "INCOMPLETE",
    color: "#f59e0b",
    position: [-2.05, -1.1, -0.35],
    href: "/demo",
  },
  {
    id: "policy",
    label: "Immutable Policy v1",
    category: "DETERMINISTIC RULES",
    status: "POLICY",
    color: "#38bdf8",
    position: [0.0, 2.05, -0.8],
    href: "/architecture",
  },
  {
    id: "trace",
    label: "Hash-Linked Trace",
    category: "AUDIT INTEGRITY",
    status: "VERIFIED",
    color: "#a78bfa",
    position: [0.0, -2.0, 0.65],
    href: "/how-it-works",
  },
];

function DecisionCoreGroup({
  hoveredId,
  onHover,
  onSelect,
}: {
  hoveredId: string | null;
  onHover: (node: EvidenceNodeInfo | null) => void;
  onSelect: (node: EvidenceNodeInfo) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const outerShellRef = useRef<THREE.Mesh>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (groupRef.current) {
      // Subtle mouse-responsive parallax + slow orbital drift
      const targetY = state.pointer.x * 0.32 + t * 0.12;
      const targetX = -state.pointer.y * 0.18;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetY, 0.05);
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetX, 0.05);
    }
    if (outerShellRef.current) {
      outerShellRef.current.rotation.y -= delta * 0.18;
      outerShellRef.current.rotation.z += delta * 0.08;
    }
    if (ringARef.current) {
      ringARef.current.rotation.z += delta * 0.14;
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.x -= delta * 0.11;
    }
  });

  const center = useMemo<[number, number, number]>(() => [0, 0, 0], []);

  return (
    <group ref={groupRef}>
      {/* Central Decision Core — layered translucent geometry */}
      <Float speed={1.5} rotationIntensity={0.25} floatIntensity={0.35}>
        <mesh>
          <icosahedronGeometry args={[0.72, 1]} />
          <meshStandardMaterial
            color="#8b5cf6"
            emissive="#6d28d9"
            emissiveIntensity={0.65}
            roughness={0.25}
            metalness={0.65}
            transparent
            opacity={0.85}
          />
        </mesh>

        <mesh ref={outerShellRef}>
          <octahedronGeometry args={[1.18, 0]} />
          <meshBasicMaterial color="#a78bfa" wireframe transparent opacity={0.35} />
        </mesh>
      </Float>

      {/* Orbital governance rings */}
      <mesh ref={ringARef} rotation={[Math.PI / 2.6, 0.3, 0]}>
        <torusGeometry args={[1.65, 0.012, 12, 72]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.35} />
      </mesh>
      <mesh ref={ringBRef} rotation={[-Math.PI / 3, 0.6, 0.2]}>
        <torusGeometry args={[2.15, 0.008, 12, 84]} />
        <meshBasicMaterial color="#8b5cf6" transparent opacity={0.22} />
      </mesh>

      {/* Evidence Nodes + Animated Connection Lines */}
      {EVIDENCE_NODES.map((node) => {
        const isHovered = hoveredId === node.id;
        return (
          <group key={node.id}>
            <Line
              points={[node.position, center]}
              color={isHovered ? node.color : "#64748b"}
              lineWidth={isHovered ? 2.2 : 1.0}
              transparent
              opacity={isHovered ? 0.95 : 0.38}
              dashed
              dashSize={0.14}
              gapSize={0.08}
            />
            <Float speed={2} rotationIntensity={0.3} floatIntensity={0.25}>
              <mesh
                position={node.position}
                scale={isHovered ? 1.38 : 1.0}
                onPointerOver={(e) => {
                  e.stopPropagation();
                  document.body.style.cursor = "pointer";
                  onHover(node);
                }}
                onPointerOut={() => {
                  document.body.style.cursor = "auto";
                  onHover(null);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(node);
                }}
              >
                <octahedronGeometry args={[0.2, 0]} />
                <meshStandardMaterial
                  color={node.color}
                  emissive={node.color}
                  emissiveIntensity={isHovered ? 1.1 : 0.45}
                  roughness={0.3}
                  metalness={0.5}
                />
              </mesh>
            </Float>
          </group>
        );
      })}

      {/* Lightweight ambient data particles */}
      <Sparkles count={42} scale={5.2} size={1.8} speed={0.28} color="#a78bfa" opacity={0.55} />
    </group>
  );
}

export default function EvidenceCore3D({
  onHoverNode,
  onSelectNode,
}: {
  onHoverNode: (node: EvidenceNodeInfo | null) => void;
  onSelectNode: (node: EvidenceNodeInfo) => void;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0.2, 6.2], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ width: "100%", height: "100%" }}
    >
      <ambientLight intensity={0.75} />
      <directionalLight position={[4, 5, 5]} intensity={1.4} color="#e0e7ff" />
      <pointLight position={[-4, -3, 3]} intensity={1.1} color="#38bdf8" />
      <DecisionCoreGroup
        hoveredId={hoveredId}
        onHover={(n) => {
          setHoveredId(n?.id ?? null);
          onHoverNode(n);
        }}
        onSelect={onSelectNode}
      />
    </Canvas>
  );
}
