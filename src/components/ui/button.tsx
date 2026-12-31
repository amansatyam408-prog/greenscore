import type { ComponentProps } from "react";

const variants = {
  primary: "bg-leaf text-white hover:bg-leaf-deep",
  accent: "bg-marigold text-ink hover:bg-[#ffba3d]",
  outline: "border border-line bg-surface text-ink hover:border-leaf hover:text-leaf",
  danger: "bg-clay text-white hover:bg-[#8a2d14]",
};

export function buttonClass(variant: keyof typeof variants = "primary", className = "") {
  return `inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 py-2 font-semibold whitespace-nowrap transition-colors disabled:opacity-60 ${variants[variant]} ${className}`;
}

export function Button({
  variant,
  className,
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof variants }) {
  return <button className={buttonClass(variant, className)} {...props} />;
}
