import { NodeResizer } from '@xyflow/react';

export type ImageElementNodeData = {
  url: string;
  /** x/y はリサイズ後の左上座標（上端/左端ハンドルで広げると左上も動くため一緒に渡す）。 */
  onResizeEnd?: (id: string, size: { width: number; height: number; x?: number; y?: number }) => void;
};

export function ImageElementNode({ id, data, selected }: { id: string; data: ImageElementNodeData; selected?: boolean }) {
  return (
    <div className={`h-full w-full overflow-hidden rounded ${selected ? 'ring-2 ring-blue-500' : ''}`}>
      {data.onResizeEnd && (
        <NodeResizer
          minWidth={40} minHeight={40} isVisible={!!selected} keepAspectRatio={false}
          onResizeEnd={(_, p) =>
            data.onResizeEnd?.(id, {
              width: Math.round(p.width),
              height: Math.round(p.height),
              x: Math.round(p.x),
              y: Math.round(p.y),
            })
          }
        />
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={data.url} alt="" className="h-full w-full object-contain" draggable={false} />
    </div>
  );
}
