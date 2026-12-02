/**
 * TaskZA Card
 */
import type { HTMLAttributes } from "react"

type CardProps = HTMLAttributes<HTMLDivElement>

export const Card = ({ className = "", children, ...props }: CardProps) => (
  <div
    className={`rounded-lg border border-border bg-white shadow-sm ${className}`}
    {...props}
  >
    {children}
  </div>
)
