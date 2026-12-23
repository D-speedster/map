export default function VectorTilePreview({ preview }) {
  const { layers, truncated } = preview;
  const waterOnly = layers.length === 1 && /water/i.test(layers[0].name);
  return (
    <div className="flex flex-wrap gap-4 items-start text-xs text-slate-200" dir="rtl">
      <svg viewBox="0 0 4096 4096" role="img" aria-label="پیش‌نمایش هندسه کاشی برداری"
        className="w-64 max-w-full rounded-lg bg-slate-100">
        {layers.map(layer => layer.polygons && (
          <path key={layer.name} d={layer.polygons} fillRule="evenodd"
            fill={/water/i.test(layer.name) ? '#53bbe5' : '#9ecdb4'} />
        ))}
        {layers.map(layer => layer.lines && (
          <path key={layer.name} d={layer.lines} stroke="#475569" strokeWidth="18" fill="none" />
        ))}
        {layers.map(layer => layer.points && (
          <path key={layer.name} d={layer.points} stroke="#4338ca" strokeWidth="72" strokeLinecap="round" />
        ))}
      </svg>
      <div className="flex-1 min-w-40 space-y-3">
        <h4 className="font-semibold text-white">پیش‌نمایش هندسه با رنگ‌بندی ساده</h4>
        {waterOnly && <p className="text-sky-300">این کاشی فقط لایهٔ آب دارد.</p>}
        {truncated && <p className="text-amber-300">برای حفظ سرعت، بخشی از کاشی رسم شده است.</p>}
        <ul className="space-y-2">
          {layers.map(layer => (
            <li key={layer.name} className="flex justify-between flex-wrap gap-2">
              <bdi dir="ltr" className="font-mono break-all">{layer.name}</bdi>
              <span>{layer.count.toLocaleString('fa-IR')} عارضه</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
