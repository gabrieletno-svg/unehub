
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

const spinnerVariants = cva("animate-spin text-primary", {
  variants: {
    size: {
      default: "h-4 w-4",
      small: "h-3 w-3",
      large: "h-8 w-8",
    },
  },
  defaultVariants: {
    size: "default",
  },
});

interface SpinnerProps extends VariantProps<typeof spinnerVariants> {
    className?: string;
}

export const Spinner = ({ size, className }: SpinnerProps) => {
  return (
    <Loader2 className={cn(spinnerVariants({ size, className }))} />
  );
};
