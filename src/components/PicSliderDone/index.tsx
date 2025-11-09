// [MODIFICATION][1/7] 扩充导入
import { useState, useRef, useEffect } from 'react';
import './index.scss';

const Index: React.FC = (props: any) => {
  const { back, forge, scale, win_scale, imgLoad } = props;
  const [sliderValue, setSliderValue] = useState(500); // 初始值为50，范围0-100
  const [img_width, set_img_width] = useState(10);
  const [img_height, set_img_height] = useState(10);

  // [MODIFICATION][2/7] 新增 Pointer/拖拽相关引用与状态
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);
  const activePointerTypeRef = useRef<'mouse' | 'touch' | 'pen' | null>(null);

  function handleSliderChange(event) {
    setSliderValue(event.target.value);
  }

  // [MODIFICATION][3/7] 将 clientX → 组件刻度(1..1000)
  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rel = clientX - rect.left;
    const clamped = Math.max(0, Math.min(rel, rect.width));
    const pct01 = rect.width === 0 ? 0 : clamped / rect.width;
    const val = Math.round(pct01 * 1000);
    const safe = Math.min(1000, Math.max(1, val)); // 对齐你的 min/max
    setSliderValue(safe);
  };

  // [MODIFICATION][4/7] 掌压忽略 / 多指屏蔽
  const shouldIgnorePointer = (e: React.PointerEvent) => {
    if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) {
      return true; // 只跟踪首个活动指针
    }
    if (e.pointerType === 'touch' && (e.width ?? 0) * (e.height ?? 0) > 900) {
      return true; // 大面积触点视为掌压，忽略
    }
    return false;
  };

  // [MODIFICATION][5/7] 统一 Pointer 事件（支持 mouse/touch/pen）
  const onPointerDown = (e: React.PointerEvent) => {
    if (activePointerIdRef.current !== null) return;
    if (e.pointerType === 'mouse' && e.buttons !== 1) { e.preventDefault(); return; } // 主键限制
    // containerRef.current?.setPointerCapture?.(e.pointerId);
    // 某些旧版 iOS 对 touch 的 pointer capture 存在 bug：仅对 touch 关闭
    if (e.pointerType !== 'touch') {
      containerRef.current?.setPointerCapture?.(e.pointerId);
    }
    activePointerIdRef.current = e.pointerId;
    activePointerTypeRef.current = e.pointerType as any;
    if (!shouldIgnorePointer(e)) {
      isDraggingRef.current = true;
      updateFromClientX(e.clientX);
    }
    e.preventDefault();
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    if (shouldIgnorePointer(e)) return;
    updateFromClientX(e.clientX);
    e.preventDefault();
  };

  const clearActivePointer = (e: React.PointerEvent) => {
    isDraggingRef.current = false;
    try { containerRef.current?.releasePointerCapture?.(e.pointerId); } catch {}
    activePointerIdRef.current = null;
    activePointerTypeRef.current = null;
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (e.pointerId !== activePointerIdRef.current) return;
    clearActivePointer(e);
    e.preventDefault();
  };

  // [MODIFICATION][PicSliderDone-A] —— Touch 兜底：start/move/end
  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 0) return;
    // 仅追踪第一根手指
    const t = e.touches[0];
    isDraggingRef.current = true;
    activePointerIdRef.current = -1; // 标记来自 touch
    updateFromClientX(t.clientX);
    e.preventDefault();
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (!isDraggingRef.current) return;
    if (e.touches.length === 0) return;
    const t = e.touches[0];
    updateFromClientX(t.clientX);
    e.preventDefault();
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    isDraggingRef.current = false;
    activePointerIdRef.current = null;
    e.preventDefault();
  };

  // [MODIFICATION][6/7] 取消清理 + 禁止长按菜单
  useEffect(() => {
    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId === activePointerIdRef.current) {
        isDraggingRef.current = false;
        activePointerIdRef.current = null;
        activePointerTypeRef.current = null;
      }
    };
    window.addEventListener('pointercancel', onCancel, { passive: true });
    return () => window.removeEventListener('pointercancel', onCancel);
  }, []);
  const onContextMenu = (e: React.MouseEvent) => e.preventDefault();

  return (
    <div
      style={{ display:'flex', alignItems:'center', justifyContent:'center', width:'100%', height:'100%' }}
    >
      {/* [MODIFICATION][7/7] 给容器/把手挂接 Pointer 事件 & ref */}
      <div
        className="container"
        style={{ width: img_width, height: img_height }}
        ref={containerRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onContextMenu={onContextMenu}
        // [MODIFICATION][PicSliderDone-B] —— Touch 兜底
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        {scale[0] == 0 ? null : (
          <img
            src={forge}
            style={{ display: 'none' }}
            onLoad={(e: any) => {
              if (scale[0] / scale[1] > win_scale[0] / win_scale[1]) {
                let height = (e.target.height * win_scale[0]) / e.target.width;
                set_img_width(win_scale[0]);
                set_img_height(height);
              } else {
                let width = (win_scale[1] / e.target.height) * e.target.width;
                set_img_width(width);
                set_img_height(win_scale[1]);
              }
              imgLoad(1);
            }}
          />
        )}
        <div className="img background-img" style={{ backgroundImage:`url('${back}')`, backgroundSize:`auto 100%` }} />
        <div
          className="img foreground-img"
          style={{
            width: `${sliderValue / 10}%`,
            backgroundColor:'#000000',
            backgroundImage:`url('${forge}')`,
            backgroundSize:`auto 100%`,
            borderRight:'2px solid #FF0000',
          }}
        />
        {/* [MODIFICATION][PicSliderDone-C] —— 捕捉层：覆盖图片区域接收手势 */}
        <div
          className="psd-hit"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        />

        <input
          type="range"
          min="1"
          max="1000"
          value={sliderValue}
          className="slider2"
          name="slider"
          onChange={handleSliderChange}
        />
        <div
          className="slider-button"
          style={{ left: `calc(${sliderValue / 10}% - 16px)` }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onContextMenu={onContextMenu}
          // 可选：加上 touch 兜底（通常 pointer 已覆盖）
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
        />
      </div>
    </div>
  );
};

export default Index;