import { useEffect, useRef } from 'react';
import { fingerScale, handOrder, renderNail } from '../design/render';
import type { DesignData, LengthId, NailDesign, ShapeId } from '../design/types';
import { NAIL_NAMES } from '../design/types';

/** Re-render when uploaded images finish loading. */
function useImageTick(draw: () => void) {
  useEffect(() => {
    window.addEventListener('nc:img', draw);
    return () => window.removeEventListener('nc:img', draw);
  }, [draw]);
}

export function NailView({ nail, shape, length, width }: { nail: NailDesign; shape: ShapeId; length: LengthId; width: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const draw = () => {
    if (ref.current) renderNail(ref.current, nail, shape, length, { width });
  };
  useEffect(draw);
  useImageTick(draw);
  return <canvas ref={ref} aria-hidden />;
}

/** Two hands of nails. Clickable when onSelect is given. */
export function HandView({
  design,
  width = 30,
  selected,
  multi,
  onSelect,
  className = 'hand',
}: {
  design: DesignData;
  width?: number;
  selected?: number;
  multi?: number[];
  onSelect?: (i: number) => void;
  className?: string;
}) {
  // keep all ten nails on screen on narrow phones
  const fit = Math.floor((Math.min(window.innerWidth, 560) - 36 - 90) / 10);
  const base = className === 'hand' ? Math.min(width, fit) : width;
  return (
    <div className={className}>
      {handOrder.map((idx, pos) => {
        const w = Math.round(base * fingerScale[idx % 5]);
        const view = <NailView nail={design.nails[idx]} shape={design.shape} length={design.length} width={w} />;
        return (
          <span key={idx} style={{ display: 'contents' }}>
            {pos === 5 && <span className="gap" />}
            {onSelect ? (
              <button
                className={`nailbtn ${selected === idx ? 'sel' : ''} ${multi?.includes(idx) && selected !== idx ? 'sel multi' : ''}`}
                onClick={() => onSelect(idx)}
                aria-label={`Select ${NAIL_NAMES[idx]}`}
                aria-pressed={selected === idx}
              >
                {view}
              </button>
            ) : (
              <span className="nailbtn">{view}</span>
            )}
          </span>
        );
      })}
    </div>
  );
}

export function MiniHand({ design, width = 17 }: { design: DesignData; width?: number }) {
  return <HandView design={design} width={width} className="mini-hand" />;
}
