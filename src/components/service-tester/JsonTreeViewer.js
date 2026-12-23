'use client';

import { useEffect, useState } from 'react';

function JsonPrimitive({ value }) {
  if (value === null) {
    return <span className="text-rose-400">null</span>;
  }
  if (typeof value === 'boolean') {
    return <span className="text-purple-400">{String(value)}</span>;
  }
  if (typeof value === 'number') {
    return <span className="text-amber-300">{value}</span>;
  }
  if (typeof value === 'string') {
    return <span className="text-emerald-300">&quot;{value}&quot;</span>;
  }
  return <span className="text-slate-300">{String(value)}</span>;
}

function JsonNode({ name, value, depth = 0, expandAllState }) {
  const isArray = Array.isArray(value);
  const isObject = value !== null && typeof value === 'object';
  const [expanded, setExpanded] = useState(depth < 2);

  useEffect(() => {
    if (expandAllState !== null) {
      setExpanded(expandAllState);
    }
  }, [expandAllState]);

  if (!isObject) {
    return (
      <div className="leading-6 font-mono text-xs break-all" style={{ paddingLeft: `${depth * 14}px` }}>
        {name !== undefined && (
          <>
            <span className="text-sky-300">&quot;{name}&quot;</span>
            <span className="text-slate-400">: </span>
          </>
        )}
        <JsonPrimitive value={value} />
      </div>
    );
  }

  const entries = isArray ? value : Object.entries(value);
  const count = entries.length;
  const openChar = isArray ? '[' : '{';
  const closeChar = isArray ? ']' : '}';

  if (count === 0) {
    return (
      <div className="leading-6 font-mono text-xs" style={{ paddingLeft: `${depth * 14}px` }}>
        {name !== undefined && (
          <>
            <span className="text-sky-300">&quot;{name}&quot;</span>
            <span className="text-slate-400">: </span>
          </>
        )}
        <span className="text-slate-300">{openChar}{closeChar}</span>
      </div>
    );
  }

  return (
    <div className="font-mono text-xs">
      <div
        className="leading-6 flex items-center gap-1 cursor-pointer hover:bg-white/5 rounded px-1 -mx-1"
        style={{ paddingLeft: `${depth * 14}px` }}
        onClick={() => setExpanded((prev) => !prev)}
      >
        <span className="text-slate-400 select-none w-3 inline-block text-center">
          {expanded ? '▾' : '▸'}
        </span>
        {name !== undefined && (
          <>
            <span className="text-sky-300">&quot;{name}&quot;</span>
            <span className="text-slate-400">: </span>
          </>
        )}
        <span className="text-slate-300">{openChar}</span>
        {!expanded && (
          <span className="text-slate-500 text-xs">
            {isArray ? `${count} items` : `${count} keys`} {closeChar}
          </span>
        )}
      </div>

      {expanded && (
        <div>
          {isArray
            ? value.map((item, idx) => (
                <JsonNode
                  key={idx}
                  value={item}
                  depth={depth + 1}
                  expandAllState={expandAllState}
                />
              ))
            : entries.map(([key, val]) => (
                <JsonNode
                  key={key}
                  name={key}
                  value={val}
                  depth={depth + 1}
                  expandAllState={expandAllState}
                />
              ))}
          <div className="leading-6 text-slate-300" style={{ paddingLeft: `${depth * 14 + 16}px` }}>
            {closeChar}
          </div>
        </div>
      )}
    </div>
  );
}

export default function JsonTreeViewer({ data, expandAllState = null }) {
  return (
    <div dir="ltr" className="text-left select-text">
      <JsonNode value={data} depth={0} expandAllState={expandAllState} />
    </div>
  );
}
