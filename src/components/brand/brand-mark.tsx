import React from "react";

interface BrandMarkProps {
  size?: number;
  className?: string;
  decorative?: boolean;
}

export function BrandMark({
  size = 36,
  className = "",
  decorative = false,
}: BrandMarkProps): React.JSX.Element {
  return (
    <img
      src="/memoha.png"
      width={size}
      height={size}
      alt={decorative ? "" : "Memoha"}
      className={`object-contain ${className}`}
      style={{ width: `${size}px`, height: `${size}px` }}
    />
  );
}
