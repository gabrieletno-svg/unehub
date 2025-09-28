
import * as React from "react"
import { cn } from "@/lib/utils"

export function UneHubLogo({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="32"
      height="32"
      viewBox="0 0 100 100"
      className={cn("fill-current", className)}
    >
      <g transform="translate(15, 10) scale(1.2)">
        {/* une */}
        <path d="M 0 5 L 0 30 L 5 30 L 5 5 C 5 0 10 0 10 5 L 10 30 L 15 30 L 15 5 C 15 -5 0 -5 0 5 Z" />
        <path d="M 20 5 L 20 30 L 25 30 L 25 5 C 25 0 30 0 30 5 L 30 30 L 35 30 L 35 5 C 35 -5 20 -5 20 5 Z" />
        <path d="M 40 30 L 40 0 C 55 0 55 12.5 40 12.5 L 40 17.5 C 55 17.5 55 30 40 30 Z M 45 5 C 50 5 50 7.5 45 7.5 L 45 5 Z M 45 22.5 C 50 22.5 50 25 45 25 L 45 22.5 Z" />
      </g>
      <g transform="translate(15, 50) scale(1.2)">
        {/* hub */}
        <path d="M 0 0 L 5 0 L 5 35 L 0 35 Z" />
        <path d="M 5 12.5 L 5 17.5 L 17.5 17.5 C 22.5 17.5 22.5 22.5 17.5 22.5 L 5 22.5 L 5 35 L 17.5 35 C 30 35 30 12.5 17.5 12.5 Z" />
        <path d="M 27.5 0 L 32.5 0 L 32.5 35 L 27.5 35 Z" />
        <path d="M 45 0 C 35 0 35 12.5 45 12.5 L 50 12.5 C 60 12.5 60 0 50 0 Z M 45 5 C 50 5 50 7.5 45 7.5 Z" />
        <path d="M 42.5 17.5 L 42.5 35 L 52.5 35 C 62.5 35 62.5 17.5 52.5 17.5 Z" />
      </g>
    </svg>
  )
}
