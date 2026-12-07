import React, { useRef, useState } from "react";

/**
 * Interactive 3D tilt + specular metallic sheen card inspired by Andrew Cards.
 */
export default function InteractiveCard({
  as: Component = "div",
  className = "",
  children,
  maxTilt = 4,
  disabled = false,
  ...props
}) {
  const cardRef = useRef(null);
  const [transform, setTransform] = useState("");
  const [sheen, setSheen] = useState({ x: 50, y: 50, opacity: 0 });

  const handleMouseMove = (e) => {
    if (disabled || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    const rotateY = (px - 0.5) * (maxTilt * 2);
    const rotateX = (0.5 - py) * (maxTilt * 2);

    setTransform(
      `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale(1.02) translateY(-2px)`
    );
    setSheen({ x: px * 100, y: py * 100, opacity: 1 });
  };

  const handleMouseLeave = () => {
    setTransform("");
    setSheen((prev) => ({ ...prev, opacity: 0 }));
  };

  return (
    <Component
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      disabled={disabled}
      style={{
        transform: transform || undefined,
        transition: transform
          ? "transform 120ms ease-out"
          : "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      className={`relative overflow-hidden active:scale-[0.985] ${className}`}
      {...props}
    >
      {/* Dynamic specular metallic glint following cursor */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: sheen.opacity,
          background: `radial-gradient(280px circle at ${sheen.x}% ${sheen.y}%, rgb(var(--card-sheen) / 0.14), transparent 65%)`,
        }}
      />
      <div className="relative z-10 flex h-full w-full flex-col justify-between">
        {children}
      </div>
    </Component>
  );
}
