// [MODIFICATION][1/5] 扩充导入
import { useState, useRef, useEffect } from 'react';
import './index.scss';

const Index: React.FC = (props: any) => {
  const { back, forge, width, height } = props;
  const [sliderValue, setSliderValue] = useState(5000); // 初始值为50，范围0-100

  // [MODIFICATION][2/5] 新增 Pointer 状态
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);
  const activePointerIdRef = useRef<number | null>(null);

  function handleSliderChange(event) {
    setSliderValue(event.target.value);
  }

  // [MODIFICATION][3/5] clientX → 1..10000
  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rel = clientX - rect.left;
    const clamped = Math.max(0, Math.min(rel, rect.width));
    const pct01 = rect.width === 0 ? 0 : clamped / rect.width;
    const val = Math.round(pct01 * 10000);
    const safe = Math.min(10000, Math.max(1, val));
    setSliderValue(safe);
  };

  // [MODIFICATION][4/5] 统一 Pointer 事件
  const onPointerDown = (e: React.PointerEvent) => {
    if (activePointerIdRef.current !== null) return;
    if (e.pointerType === 'mouse' && e.buttons !== 1) { e.preventDefault(); return; }
    // containerRef.current?.setPointerCapture?.(e.pointerId);
    // 某些旧版 iOS 对 touch 的 pointer capture 存在 bug：仅对 touch 关闭
    if (e.pointerType !== 'touch') {
      containerRef.current?.setPointerCapture?.(e.pointerId);
    }
    activePointerIdRef.current = e.pointerId;
    isDraggingRef.current = true;
    updateFromClientX(e.clientX);
    e.preventDefault();
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    updateFromClientX(e.clientX);
    e.preventDefault();
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (e.pointerId !== activePointerIdRef.current) return;
    isDraggingRef.current = false;
    try { containerRef.current?.releasePointerCapture?.(e.pointerId); } catch {}
    activePointerIdRef.current = null;
    e.preventDefault();
  };
  // [MODIFICATION][PicSlider-E] —— Touch 兜底
  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 0) return;
    const t = e.touches[0];
    isDraggingRef.current = true;
    activePointerIdRef.current = -1;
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

  // [MODIFICATION][5/5] 禁止长按菜单 + 取消清理
  useEffect(() => {
    const onCancel = () => { isDraggingRef.current = false; activePointerIdRef.current = null; };
    window.addEventListener('pointercancel', onCancel, { passive: true });
    return () => window.removeEventListener('pointercancel', onCancel);
  }, []);
  const onContextMenu = (e: React.MouseEvent) => e.preventDefault();

  return (
    <div
      className="container"
      style={{ width, height }}
      ref={containerRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onContextMenu={onContextMenu}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}

    >
      <div className="img background-img" style={{ backgroundImage:`url('${back}')`, backgroundSize:`${width}px 100%` }} />
      <div
        className="img foreground-img"
        style={{
          width: `${sliderValue / 100}%`,
          backgroundImage:`url('${forge}')`,
          backgroundSize:`${width}px 100%`,
          borderRight:'1px solid #FF0000',
        }}
      />

      {/* [MODIFICATION][PicSlider-F] 捕捉层 */}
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
        max="10000"
        value={sliderValue}
        className="slider2"
        name="slider"
        onChange={handleSliderChange}
      />
      <div
        className="slider-button"
        style={{ left: `calc(${sliderValue / 100}% - 15px)` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onContextMenu={onContextMenu}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      />
    </div>
  );
};

export default Index;
