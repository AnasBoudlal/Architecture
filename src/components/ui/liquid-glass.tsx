import * as React from 'react';
import { Vaso, VasoGroup } from 'vaso';
import { cn } from '@/lib/utils';

export type LiquidGlassVariant = 'panel' | 'bar' | 'card' | 'pill' | 'frosted';

interface VariantConfig {
  /** Use Vaso SVG displacement lens only on compact bars/pills where Chromium
   * never triggers the large-surface dark-compositor flash on page refresh. */
  useVasoLens: boolean;
  depth: number;
  blur: number;
  dispersion: number;
  specular: number;
  radius: number;
  pressable?: boolean;
  ripple?: boolean;
  surfaceClass: string;
}

const VARIANT_CONFIG: Record<LiquidGlassVariant, VariantConfig> = {
  panel: {
    useVasoLens: false,
    depth: 0,
    blur: 24,
    dispersion: 0,
    specular: 0.9,
    radius: 28,
    surfaceClass: 'liquid-glass-panel',
  },
  bar: {
    useVasoLens: true,
    depth: 1.35,
    blur: 2.6,
    dispersion: 0.85,
    specular: 0.92,
    radius: 22,
    surfaceClass: 'bg-white/44 dark:bg-slate-900/54',
  },
  card: {
    useVasoLens: false,
    depth: 0,
    blur: 22,
    dispersion: 0,
    specular: 0.88,
    radius: 24,
    surfaceClass: 'liquid-glass-card',
  },
  pill: {
    useVasoLens: true,
    depth: 1.4,
    blur: 1.6,
    dispersion: 0.9,
    specular: 0.94,
    radius: 999,
    pressable: true,
    ripple: true,
    surfaceClass: 'bg-white/42 dark:bg-slate-900/48',
  },
  frosted: {
    useVasoLens: false,
    depth: 0,
    blur: 28,
    dispersion: 0,
    specular: 0.88,
    radius: 24,
    surfaceClass: 'liquid-glass-frosted',
  },
};

export interface LiquidGlassProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: LiquidGlassVariant;
  depth?: number;
  blur?: number;
  dispersion?: number | false;
  specular?: number | false;
  radius?: number;
  outset?: number | { x?: number; y?: number; top?: number; right?: number; bottom?: number; left?: number };
  light?: number | 'pointer';
  pressable?: boolean;
  ripple?: boolean;
  /** Render inside a LiquidGlassGroup (omits group-owned props automatically). */
  grouped?: boolean;
}

const canUseVaso =
  typeof window !== 'undefined' && typeof window.ResizeObserver !== 'undefined';

export const LiquidGlass = React.forwardRef<HTMLDivElement, LiquidGlassProps>(
  function LiquidGlass(
    {
      variant = 'panel',
      depth,
      blur,
      dispersion,
      specular,
      radius,
      outset,
      light = 'pointer',
      pressable,
      ripple,
      grouped = false,
      className,
      children,
      ...rest
    },
    ref
  ) {
    const preset = VARIANT_CONFIG[variant];

    if (!canUseVaso || !preset.useVasoLens) {
      return (
        <div
          ref={ref}
          className={cn(preset.surfaceClass, className)}
          {...rest}
        >
          {children}
        </div>
      );
    }

    if (grouped) {
      return (
        <Vaso
          ref={ref}
          radius={radius ?? preset.radius}
          outset={outset}
          className={cn(preset.surfaceClass, className)}
          {...rest}
        >
          {children}
        </Vaso>
      );
    }

    return (
      <Vaso
        ref={ref}
        depth={depth ?? preset.depth}
        blur={blur ?? preset.blur}
        dispersion={dispersion ?? preset.dispersion}
        specular={specular ?? preset.specular}
        radius={radius ?? preset.radius}
        outset={outset}
        light={light}
        pressable={pressable ?? preset.pressable}
        ripple={ripple ?? preset.ripple}
        className={cn('vaso-surface', preset.surfaceClass, className)}
        {...rest}
      >
        {children}
      </Vaso>
    );
  }
);

export { Vaso, VasoGroup as LiquidGlassGroup };
