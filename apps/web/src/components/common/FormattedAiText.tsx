import React from 'react';

const renderInline = (text: string): React.ReactNode[] => {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-700/80 font-mono text-[11px] sm:text-xs"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
};

export const FormattedAiText: React.FC<{ text: string; className?: string }> = ({ text, className = '' }) => {
  const lines = text.split(/\r?\n/);

  return (
    <div className={`space-y-1.5 ${className}`}>
      {lines.map((rawLine, i) => {
        const line = rawLine.trimEnd();
        if (!line.trim()) {
          return <div key={i} className="h-1" />;
        }
        if (line.startsWith('### ')) {
          return (
            <h4 key={i} className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 pt-1">
              {renderInline(line.slice(4))}
            </h4>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h3 key={i} className="text-base font-bold text-slate-900 dark:text-slate-100 pt-1">
              {renderInline(line.slice(3))}
            </h3>
          );
        }
        if (/^[•*-]\s+/.test(line.trim())) {
          const content = line.trim().replace(/^[•*-]\s+/, '');
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="text-blue-500 font-bold leading-5">•</span>
              <span className="flex-1">{renderInline(content)}</span>
            </div>
          );
        }
        const numMatch = line.trim().match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="text-blue-600 dark:text-blue-400 font-bold min-w-[1.1rem]">{numMatch[1]}.</span>
              <span className="flex-1">{renderInline(numMatch[2])}</span>
            </div>
          );
        }
        return <p key={i}>{renderInline(line)}</p>;
      })}
    </div>
  );
};
