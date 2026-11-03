"use client"

import { Toaster as Sonner } from "sonner"

type ToasterProps = React.ComponentProps<typeof Sonner>

/** Toasts take the app's own tokens, so they follow the light/dark toggle. */
const Toaster = ({ ...props }: ToasterProps) => (
  <Sonner
    className="toaster group"
    style={
      {
        "--normal-bg": "hsl(var(--card))",
        "--normal-text": "hsl(var(--foreground))",
        "--normal-border": "hsl(var(--foreground) / 0.8)",
        "--border-radius": "var(--radius)",
        "--success-bg": "hsl(var(--card))",
        "--success-text": "hsl(var(--foreground))",
        "--success-border": "hsl(var(--good))",
        "--info-bg": "hsl(var(--card))",
        "--info-text": "hsl(var(--foreground))",
        "--info-border": "hsl(var(--foreground) / 0.8)",
        "--warning-bg": "hsl(var(--card))",
        "--warning-text": "hsl(var(--foreground))",
        "--warning-border": "hsl(var(--warn))",
        "--error-bg": "hsl(var(--card))",
        "--error-text": "hsl(var(--foreground))",
        "--error-border": "hsl(var(--bad))",
      } as React.CSSProperties
    }
    {...props}
  />
)

export { Toaster }
