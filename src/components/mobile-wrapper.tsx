"use client"

import { useIsMobile } from "@/hooks/use-mobile"

export const MobileWrapper = ({ children }: { children: React.ReactNode }) => {
    const isMobile = useIsMobile()

    if (isMobile) {
        return <>{children}</>
    }

    return null
}
