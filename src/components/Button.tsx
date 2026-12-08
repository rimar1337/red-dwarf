import * as React from "react";

type Variant = "primary" | "support" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANT: Record<Variant, string> = {
  primary: "bg-gray-600 text-white hover:bg-gray-700",
  support: "bg-[#258000] text-white hover:bg-[#1E6A00]",
  secondary:
    "bg-gray-200 text-gray-900 hover:bg-gray-300 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700",
  ghost:
    "text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800",
  danger:
    "text-red-500 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950",
};

const SIZE: Record<Size, string> = {
  sm: "px-3 py-1 text-sm font-medium",
  md: "px-4 py-2 text-sm font-medium",
  lg: "px-6 py-2 text-base font-semibold",
};

export function Button({
  variant = "secondary",
  size = "md",
  className,
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
}) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${VARIANT[variant]} ${SIZE[size]} ${className ?? ""}`}
      {...props}
    />
  );
}
