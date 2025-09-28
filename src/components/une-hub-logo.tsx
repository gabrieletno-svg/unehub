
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
      <g transform="translate(0, 5)">
        <path d="M12,15 C12,5 23,5 23,15 L23,40 L18,40 L18,15 C18,10 17,10 17,15 L17,40 L12,40 Z" />
        <path d="M28,15 C28,5 39,5 39,15 L39,40 L34,40 L34,15 C34,10 33,10 33,15 L33,40 L28,40 Z" />
        
        <path d="M44,40 L44,35 C52,35 52,35 52,27.5 C52,20 44,20 44,20 L44,15 C57,15 57,20 57,27.5 C57,35 57,40 44,40 Z" />
        <path d="M44,15 L44,10 C52,10 52,10 52,2.5 C52,-5 44,-5 44,-5 L44,0 C57,0 57,-5 57,2.5 C57,10 57,15 44,15 Z" />
        <path d="M49,12.5 L57,12.5 L57,17.5 L49,17.5Z" />
      </g>
      
      <g transform="translate(0, 55)">
        <path d="M5,0 L10,0 L10,35 L5,35 Z" />
        <path d="M10,0 L20,0 C30,0 30,15 20,15 L15,15 L15,35 L10,35 L10,0 Z M15,5 L20,5 C25,5 25,10 20,10 L15,10 Z" />

        <path d="M35,15 C35,5 46,5 46,15 L46,35 L41,35 L41,15 C41,10 40,10 40,15 L40,35 L35,35 Z" />
        
        <path d="M51,15 C51,5 62,5 62,15 C62,25 51,25 51,15 Z M56,10 C56,10 57,10 57,15 C57,20 56,20 56,20 L56,10 Z" />
        <path d="M51,20 L62,20 L62,35 L51,35 L51,20 Z" />
      </g>
    </svg>
  )
}
