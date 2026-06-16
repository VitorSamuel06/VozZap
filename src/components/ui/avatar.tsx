import * as React from "react";
import { cn } from "@/lib/utils";

const Avatar = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("relative flex h-10 w-10 shrink-0 overflow-hidden rounded-full", className)}
      {...props}
    />
  )
);
Avatar.displayName = "Avatar";

const AnonIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 64 64"
    fill="currentColor"
    className={className}
    aria-hidden
  >
    <circle cx="32" cy="20" r="8" />
    <path d="M16 46c0-8.837 7.163-16 16-16s16 7.163 16 16v6H16v-6z" />
  </svg>
);

const AvatarImage = React.forwardRef<HTMLImageElement, React.ImgHTMLAttributes<HTMLImageElement>>(
  ({ className, ...props }, ref) => {
    const src = (props as any).src as string | undefined;
    const isAnon = typeof src === 'string' && src.includes('dicebear');

    if (!src) return null;

    return (
      <>
        <img ref={ref} className={cn('aspect-square h-full w-full object-cover', className)} {...props} />
        {isAnon && (
          <div className="absolute right-0 bottom-0 -mr-1 -mb-1 h-5 w-5 rounded-full bg-white flex items-center justify-center shadow">
            <AnonIcon className="h-3 w-3 text-[#25D366]" />
          </div>
        )}
      </>
    );
  }
);
AvatarImage.displayName = 'AvatarImage';

const AvatarFallback = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, children, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'flex h-full w-full items-center justify-center rounded-full bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100',
        className
      )}
      {...props}
    >
      {children ? (
        <span className="font-semibold">{children}</span>
      ) : (
        <AnonIcon className="h-5 w-5 text-muted-foreground" />
      )}
    </div>
  )
);
AvatarFallback.displayName = "AvatarFallback";

export { Avatar, AvatarImage, AvatarFallback };
