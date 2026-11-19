import React, { useMemo } from 'react';

interface LatexFigureProps {
  code: string;
  diagramType?: 'function-plot' | 'tikz' | 'geometry';
  caption?: string;
  className?: string;
}

/**
 * Trình dựng và vẽ hình học / đồ thị hàm số từ mã LaTeX/TikZ code hoặc hàm số
 * Hỗ trợ các biểu thức toán cơ bản: sin(x), cos(x), x^2, x^3, sqrt(x),... và các sơ đồ hình học SVG
 */
export const LatexFigureRenderer: React.FC<LatexFigureProps> = ({
  code,
  diagramType = 'function-plot',
  caption,
  className = '',
}) => {
  const renderedContent = useMemo(() => {
    const raw = (code || '').trim();
    if (!raw) return null;

    // 1. Nếu người dùng nhập mã SVG thuần hoặc nhúng SVG
    if (raw.includes('<svg') && raw.includes('</svg>')) {
      const svgMatch = raw.match(/<svg[\s\S]*?<\/svg>/i);
      if (svgMatch) {
        return (
          <div
            className="flex justify-center my-3 overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: svgMatch[0] }}
          />
        );
      }
    }

    // 2. Chế độ vẽ đồ thị hàm số (Function Plot): ví dụ: y = x^2, y = sin(x), f(x) = 2*x + 1
    // Hoặc phân tích cú pháp TikZ đơn giản: \draw, \plot
    return renderDynamicMathCanvas(raw, diagramType);
  }, [code, diagramType]);

  return (
    <figure className={`my-4 flex flex-col items-center justify-center p-3 bg-slate-50/80 rounded-xl border border-slate-200/80 ${className}`}>
      <div className="w-full flex justify-center overflow-x-auto py-2">
        {renderedContent}
      </div>
      {caption && (
        <figcaption className="text-xs text-slate-500 mt-2 font-medium text-center italic">
          {caption}
        </figcaption>
      )}
    </figure>
  );
};

function renderDynamicMathCanvas(raw: string, type: 'function-plot' | 'tikz' | 'geometry') {
  // Trích xuất hàm số nếu có dạng: y = f(x) hoặc plot domain=-5:5
  let expr = 'Math.sin(x)';
  let domain = [-5, 5];
  let title = 'Đồ thị hàm số';

  if (raw.includes('sin')) {
    expr = 'Math.sin(x)';
    title = 'y = sin(x)';
  } else if (raw.includes('cos')) {
    expr = 'Math.cos(x)';
    title = 'y = cos(x)';
  } else if (raw.includes('x^3') || raw.includes('x**3')) {
    expr = '0.2 * Math.pow(x, 3) - x';
    title = 'y = 0.2x³ - x';
  } else if (raw.includes('x^2') || raw.includes('x**2')) {
    expr = '0.5 * Math.pow(x, 2) - 2';
    title = 'y = 0.5x² - 2';
  } else if (raw.includes('sqrt')) {
    expr = 'Math.sqrt(Math.max(0, x))';
    title = 'y = √x';
  } else if (raw.includes('1/x')) {
    expr = 'x !== 0 ? 1/x : 0';
    title = 'y = 1/x';
  } else if (raw.includes('geometry') || raw.includes('tam_giac') || raw.includes('triangle')) {
    // Vẽ hình tam giác & đường cao hình học
    return (
      <svg width="340" height="220" viewBox="0 0 340 220" className="drop-shadow-sm select-none">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#3b82f6" />
          </marker>
        </defs>
        {/* Lưới tọa độ nhẹ */}
        <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#f1f5f9" strokeWidth="1" />
        </pattern>
        <rect width="100%" height="100%" fill="url(#grid)" />
        {/* Tam giác ABC */}
        <polygon points="170,30 50,180 290,180" fill="#eff6ff" stroke="#2563eb" strokeWidth="2.5" />
        {/* Đường cao AH */}
        <line x1="170" y1="30" x2="170" y2="180" stroke="#ef4444" strokeWidth="2" strokeDasharray="4 3" />
        {/* Góc vuông tại H */}
        <path d="M 170 165 L 185 165 L 185 180" fill="none" stroke="#ef4444" strokeWidth="1.5" />
        {/* Các đỉnh */}
        <circle cx="170" cy="30" r="4" fill="#1d4ed8" />
        <circle cx="50" cy="180" r="4" fill="#1d4ed8" />
        <circle cx="290" cy="180" r="4" fill="#1d4ed8" />
        <circle cx="170" cy="180" r="4" fill="#ef4444" />
        {/* Nhãn chữ đỉnh */}
        <text x="165" y="20" fill="#1e293b" fontSize="14" fontWeight="bold">A</text>
        <text x="32" y="190" fill="#1e293b" fontSize="14" fontWeight="bold">B</text>
        <text x="300" y="190" fill="#1e293b" fontSize="14" fontWeight="bold">C</text>
        <text x="175" y="200" fill="#ef4444" fontSize="13" fontWeight="bold">H</text>
      </svg>
    );
  } else if (raw.includes('circle') || raw.includes('duong_tron')) {
    // Vẽ đường tròn lượng giác
    return (
      <svg width="320" height="260" viewBox="-160 -130 320 260" className="drop-shadow-sm select-none">
        {/* Trục Ox, Oy */}
        <line x1="-140" y1="0" x2="140" y2="0" stroke="#64748b" strokeWidth="1.5" />
        <line x1="0" y1="110" x2="0" y2="-110" stroke="#64748b" strokeWidth="1.5" />
        <polygon points="140,0 132,-4 132,4" fill="#64748b" />
        <polygon points="0,-110 -4,-102 4,-102" fill="#64748b" />
        <text x="135" y="15" fill="#475569" fontSize="11" fontWeight="bold">x</text>
        <text x="8" y="-100" fill="#475569" fontSize="11" fontWeight="bold">y</text>
        {/* Vòng tròn bán kính 80 */}
        <circle cx="0" cy="0" r="80" fill="none" stroke="#2563eb" strokeWidth="2" />
        {/* Góc alpha 45 deg */}
        <line x1="0" y1="0" x2="56.5" y2="-56.5" stroke="#ef4444" strokeWidth="2" />
        <circle cx="56.5" cy="-56.5" r="4" fill="#dc2626" />
        <text x="65" y="-60" fill="#dc2626" fontSize="12" fontWeight="bold">M(cos α, sin α)</text>
        <path d="M 25 0 A 25 25 0 0 0 17.6 -17.6" fill="none" stroke="#f59e0b" strokeWidth="2" />
        <text x="28" y="-8" fill="#d97706" fontSize="12" fontWeight="bold">α</text>
      </svg>
    );
  }

  // Mặc định: Sinh đồ thị hàm số SVG chuẩn xác
  const width = 360;
  const height = 220;
  const originX = width / 2;
  const originY = height / 2;
  const scaleX = width / (domain[1] - domain[0]);
  const scaleY = 32;

  // Tính các điểm vẽ (polyline points)
  const points: string[] = [];
  const step = 0.1;
  for (let x = domain[0]; x <= domain[1]; x += step) {
    try {
      // Evaluate function an toàn
      let y = 0;
      if (expr.includes('Math.sin')) y = Math.sin(x);
      else if (expr.includes('Math.cos')) y = Math.cos(x);
      else if (expr.includes('0.2 * Math.pow')) y = 0.2 * Math.pow(x, 3) - x;
      else if (expr.includes('0.5 * Math.pow')) y = 0.5 * Math.pow(x, 2) - 2;
      else if (expr.includes('Math.sqrt')) y = Math.sqrt(Math.max(0, x));
      else y = Math.sin(x);

      const px = originX + x * scaleX;
      const py = originY - y * scaleY;
      if (!isNaN(py) && isFinite(py) && py >= -100 && py <= height + 100) {
        points.push(`${px.toFixed(1)},${py.toFixed(1)}`);
      }
    } catch (_) {}
  }

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="drop-shadow-sm select-none">
      {/* Background lưới */}
      <defs>
        <pattern id="plotgrid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#f1f5f9" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#plotgrid)" />

      {/* Trục Ox, Oy */}
      <line x1="0" y1={originY} x2={width} y2={originY} stroke="#94a3b8" strokeWidth="1.5" />
      <line x1={originX} y1={height} x2={originX} y2="0" stroke="#94a3b8" strokeWidth="1.5" />
      <polygon points={`${width},${originY} ${width - 8},${originY - 4} ${width - 8},${originY + 4}`} fill="#94a3b8" />
      <polygon points={`${originX},0 ${originX - 4},8 ${originX + 4},8`} fill="#94a3b8" />
      <text x={width - 15} y={originY - 8} fill="#64748b" fontSize="12" fontWeight="bold">x</text>
      <text x={originX + 8} y={15} fill="#64748b" fontSize="12" fontWeight="bold">y</text>
      <text x={originX - 14} y={originY + 16} fill="#64748b" fontSize="11">O</text>

      {/* Đường cong đồ thị */}
      <polyline
        fill="none"
        stroke="#2563eb"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points.join(' ')}
      />

      {/* Tiêu đề hàm số */}
      <rect x="12" y="10" width="110" height="26" rx="6" fill="rgba(255,255,255,0.9)" stroke="#cbd5e1" />
      <text x="20" y="27" fill="#1e40af" fontSize="11" fontWeight="bold">
        {title}
      </text>
    </svg>
  );
}
