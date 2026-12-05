import { useId, type ReactNode } from 'react';

interface ResponsiveTableProps {
  caption: string;
  stackOnMobile?: boolean;
  children: ReactNode;
}

export function ResponsiveTable({
  caption,
  stackOnMobile = true,
  children,
}: ResponsiveTableProps) {
  const captionId = useId();

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className={`table-wrapper studio-scroll ${stackOnMobile ? 'stack-mobile' : ''}`}
    >
      <table className="text-left text-xs font-mono">
        <caption id={captionId} className="sr-only">
          {caption}
        </caption>
        {children}
      </table>
    </div>
  );
}
