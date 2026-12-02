/**
 * TaskZA Input
 */
import type { InputHTMLAttributes } from "react"

type InputProps = InputHTMLAttributes<HTMLInputElement>

export const Input = ({ className = "", ...props }: InputProps) => (
  <input
    className={`block w-full rounded border border-border bg-white px-4 py-2 text-text placeholder:text-text-secondary focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 ${className}`}
    {...props}
  />
)
